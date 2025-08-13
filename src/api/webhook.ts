import express, { Request, Response, Router } from 'express';
import multer from 'multer';
import { processIncomingEmail } from '../services/emailProcessor.js';
import { verifyWebhookSignature } from '../middleware/webhookAuth.js';
import { processAgentMailMessage } from '../services/agentmailService.js';
import { supabase } from '../utils/supabaseServer.js';
import { logProcessingEvent, EventTypes } from '../services/loggingService.js';
import { logger } from '../services/logger.js';

interface AgentMailData {
  event?: string;
  data?: any;
  from?: any;
  to?: any;
  subject?: string;
  text?: string;
  body?: string;
  html?: string;
  attachments?: any[];
  headers?: Record<string, any>;
  message_id?: string;
  id?: string;
  thread_id?: string;
  inbox_id?: string;
  message?: any;
}

interface EmailData {
  from: string;
  to: string;
  subject: string;
  body: string;
  html: string;
  attachments: any[];
  headers: Record<string, any>;
  messageId?: string;
  threadId?: string;
}

interface ReprocessBody {
  emailId?: string;
  messageId?: string;
}

const router: Router = express.Router();
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }
});

router.post('/agentmail', 
  // Skip signature verification for AgentMail (they don't provide signatures)
  upload.any(),
  async (req: Request, res: Response) => {
    try {
      logger.info('📧 AgentMail webhook received');
      logger.debug('Body:', { body: JSON.stringify(req.body).substring(0, 200) });
      
      // Handle AgentMail webhook format
      const event = req.body.event;
      const data = req.body.data;
      
      if (event !== 'message.received') {
        return res.json({ success: true, message: 'Event ignored' });
      }
      
      // Check if sender is allowed
      let senderEmail = data.from?.[0]?.email || data.from || '';
      
      // Extract email from format like "Name <email@domain.com>"
      if (typeof senderEmail === 'string' && senderEmail.includes('<')) {
        const match = senderEmail.match(/<([^>]+)>/);
        if (match) {
          senderEmail = match[1];
        }
      }
      
      const allowedSenders = process.env.ALLOWED_SENDERS 
        ? process.env.ALLOWED_SENDERS.split(',').map(s => s.trim().toLowerCase())
        : [];
      
      if (allowedSenders.length > 0) {
        const senderNormalized = senderEmail.toLowerCase();
        if (!allowedSenders.includes(senderNormalized)) {
          logger.info(`🚫 Rejected email from unauthorized sender: ${data.from?.[0]?.email || data.from}`);
          logger.info(`   Allowed senders: ${allowedSenders.join(', ')}`);
          return res.json({ 
            success: true, 
            message: 'Email rejected - sender not authorized',
            rejected: true,
            reason: 'sender_not_allowed'
          });
        }
        logger.info(`✅ Email from authorized sender: ${senderEmail}`);
      }
      
      // Extract inbox from the message - keep the full email address
      const toEmail = data.to?.[0]?.email || data.inbox_id || 'siftmail@agentmail.to';
      // Don't split the email - use the full address as the inbox identifier
      const agentmailInbox = toEmail;
      
      // Check for duplicate processing using message ID
      const messageId = data.message_id || data.id;
      
      if (messageId) {
        // Check if this specific message ID was already processed
        const { data: existingEmail, error: dupCheckError } = await supabase
          .from('processed_emails')
          .select('id')
          .eq('email_message_id', messageId)
          .limit(1);
        
        if (dupCheckError) {
          console.error('Error checking for duplicates:', dupCheckError);
        }
        
        if (existingEmail && existingEmail.length > 0) {
          logger.info(`⚠️ Duplicate webhook detected for message ID: ${messageId}`);
          logger.info(`   Subject: ${data.subject}`);
          logger.info(`   Already processed with ID: ${existingEmail[0].id}`);
          return res.json({ 
            success: true, 
            message: 'Email already processed',
            duplicate: true,
            existingId: existingEmail[0].id
          });
        }
      }
      
      // Get client info first
      const { data: client, error: clientError } = await supabase
        .from('clients')
        .select('*')
        .eq('agentmail_inbox', agentmailInbox)
        .single();
      
      if (clientError || !client) {
        logger.error(`❌ Client not found for inbox: ${agentmailInbox}`);
        return res.status(400).json({ 
          success: false, 
          message: 'Client not found for this inbox',
          inbox: agentmailInbox
        });
      }
      
      // Create the initial processing record IMMEDIATELY
      // Default to invoice type for now, will auto-detect in future
      const { data: emailRecord, error: emailError } = await supabase
        .from('processed_emails')
        .insert({
          client_id: client.id,
          email_subject: data.subject || 'No subject',
          email_from: senderEmail,
          email_message_id: messageId,
          processing_status: 'processing',
          document_types: ['invoice'], // Default, will detect later
          document_count: 0
        })
        .select()
        .single();
      
      if (emailError) {
        console.error('❌ Failed to create email record:', emailError);
        return res.status(500).json({ 
          success: false, 
          message: 'Failed to create email record',
          error: emailError.message
        });
      }
      
      // Log that we received the email
      await logProcessingEvent(
        emailRecord.id,
        EventTypes.EMAIL_RECEIVED,
        `Email received from ${senderEmail}`,
        { 
          subject: data.subject,
          attachments: data.attachments?.length || 0,
          inbox: agentmailInbox
        }
      );
      
      logger.info(`✅ Email record created with ID: ${emailRecord.id}`);
      
      // Process the message with attachment fetching
      logger.info(`📎 Fetching attachments for thread: ${data.thread_id || data.id}`);
      console.log(`   Attachments in webhook:`, data.attachments?.length || 0);
      
      let emailData: EmailData;
      try {
        emailData = await processAgentMailMessage(data, agentmailInbox);
      } catch (attachmentError: any) {
        console.error('❌ Failed to process attachments:', attachmentError.message);
        console.error('   Full error:', attachmentError);
        
        // Still try to process the email without attachments
        logger.info('⚠️ Attempting to process email without attachments...');
        emailData = {
          from: data.from?.[0]?.email || data.from || 'unknown@email.com',
          to: data.to?.[0]?.email || data.to || agentmailInbox,
          subject: data.subject || 'No subject',
          body: data.text || data.body || '',
          html: data.html || '',
          attachments: [], // Empty attachments due to fetch failure
          headers: data.headers || {},
          messageId: data.message_id || data.id,
          threadId: data.thread_id
        };
        
        // Add error to email body so we can track it
        emailData.body = `[ATTACHMENT FETCH ERROR: ${attachmentError.message}]\n\n${emailData.body}`;
      }
      
      logger.info(`📊 Email data prepared:`);
      logger.info(`   Subject: ${emailData.subject}`);
      logger.info(`   Attachments fetched: ${emailData.attachments?.length || 0}`);
      logger.info(`   PDF count: ${emailData.attachments?.filter(a => a.mimetype === 'application/pdf').length || 0}`);
      
      if (emailData.attachments?.length > 0) {
        emailData.attachments.forEach((att, i) => {
          logger.info(`   ${i+1}. ${att.filename} (${att.mimetype}, ${att.buffer?.length || 0} bytes)`);
        });
      }
      
      logger.info(`Processing email for inbox: ${agentmailInbox}`);
      
      // Pass the existing email record ID to avoid duplicate creation
      const result = await processIncomingEmail(emailData, agentmailInbox, emailRecord.id);
      
      // Verify the email was actually saved
      if (!result || !result.id) {
        logger.error('⚠️ Email processing returned no ID - likely failed silently');
        // Update the record to failed status
        await supabase
          .from('processed_emails')
          .update({ 
            processing_status: 'failed',
            error_message: 'Processing failed silently - no ID returned'
          })
          .eq('id', emailRecord.id);
          
        return res.status(500).json({ 
          success: false, 
          error: 'Email processing failed - no ID returned',
          message: 'Processing failed silently'
        });
      }
      
      res.json({ 
        success: true, 
        processedId: result.id,
        message: 'Email received and queued for processing'
      });
    } catch (error: any) {
      logger.error('Webhook processing error:', error);
      console.error('Full error stack:', error.stack);
      
      // Return 500 status so the monitor knows it failed
      res.status(500).json({ 
        success: false, 
        error: error.message || 'Failed to process email',
        details: error.toString()
      });
    }
  }
);

// Test endpoint for simulating emails (no signature verification)
router.post('/test-email',
  upload.any(),
  async (req: Request, res: Response) => {
    try {
      logger.info('📧 Test email received');
      
      // Handle both webhook format and direct format
      const emailData: EmailData = req.body.data ? {
        from: req.body.data.from?.[0]?.email || req.body.data.from || 'unknown@email.com',
        to: req.body.data.to?.[0]?.email || req.body.data.inbox_id || req.body.data.to,
        subject: req.body.data.subject,
        body: req.body.data.text || req.body.data.body,
        html: req.body.data.html || '',
        attachments: req.body.data.attachments || [],
        headers: req.body.data.headers || {},
        messageId: req.body.data.id || req.body.data.email_id
      } : {
        from: req.body.from,
        to: req.body.to,
        subject: req.body.subject,
        body: req.body.body,
        html: req.body.html,
        attachments: req.body.attachments || [],
        headers: req.body.headers,
        messageId: req.body.messageId
      };

      // Extract inbox from the to address (handle both string and object)
      const toEmail = typeof emailData.to === 'string' ? emailData.to : 'siftmail@agentmail.to';
      const inbox = toEmail.includes('@') ? toEmail.split('@')[0] : toEmail;
      
      const result = await processIncomingEmail(emailData, inbox);
      
      res.json({ 
        success: true, 
        processedId: result.id,
        message: 'Test email processed successfully'
      });
    } catch (error: any) {
      logger.error('Test email processing error:', error);
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  }
);

// Test endpoint for AgentMail format (no signature verification)
router.post('/agentmail/test',
  upload.any(),
  async (req: Request, res: Response) => {
    try {
      logger.info('📧 AgentMail test webhook received');
      
      // Handle AgentMail webhook format
      const event = req.body.event;
      const data = req.body.data;
      
      if (event !== 'message.received') {
        return res.json({ success: true, message: 'Event ignored' });
      }
      
      // Extract the message from the data
      const message = data.message || data;
      
      // Extract email data from AgentMail format
      const emailData: EmailData = {
        from: message.from || 'unknown@email.com',
        to: message.to || 'siftmail@agentmail.to',
        subject: message.subject || 'No subject',
        body: message.text || message.body || '',
        html: message.html || '',
        attachments: message.attachments || [],
        headers: message.headers || {},
        messageId: message.id
      };

      // Extract inbox from email address - keep full email
      const toEmail = emailData.to;
      const agentmailInbox = toEmail?.includes('@agentmail.to') 
        ? toEmail 
        : 'siftmail@agentmail.to';
      
      logger.info(`Processing test email for inbox: ${agentmailInbox}`);
      logger.info(`Subject: ${emailData.subject}`);
      logger.info(`Attachments: ${emailData.attachments.length}`);
      
      const result = await processIncomingEmail(emailData, agentmailInbox);
      
      res.json({ 
        success: true, 
        processedId: result.id,
        message: 'Test email processed successfully'
      });
    } catch (error: any) {
      logger.error('Test webhook processing error:', error);
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  }
);

// Manual reprocess endpoint
router.post('/reprocess', async (req: Request<{}, {}, ReprocessBody>, res: Response) => {
  try {
    const { emailId, messageId } = req.body;
    
    if (!emailId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email ID is required' 
      });
    }
    
    logger.info(`🔄 Manual reprocess requested for email: ${emailId}`);
    
    // Get the email from database
    const { data: email, error } = await supabase
      .from('processed_emails')
      .select('*')
      .eq('id', emailId)
      .single();
      
    if (error || !email) {
      return res.status(404).json({ 
        success: false, 
        message: 'Email not found' 
      });
    }
    
    // Get client info
    const { data: client } = await supabase
      .from('clients')
      .select('*')
      .eq('id', email.client_id)
      .single();
      
    if (!client) {
      return res.status(404).json({ 
        success: false, 
        message: 'Client not found' 
      });
    }
    
    // Update status to processing
    await supabase
      .from('processed_emails')
      .update({ 
        processing_status: 'processing',
        error_message: null 
      })
      .eq('id', emailId);
    
    // Process asynchronously
    // Note: processEmailAsync function would need to be imported/defined
    setTimeout(async () => {
      try {
        // TODO: Implement processEmailAsync or use appropriate function
        logger.info(`✅ Reprocessing initiated for: ${emailId}`);
      } catch (err) {
        logger.error(`❌ Reprocessing failed for ${emailId}:`, err);
      }
    }, 100);
    
    res.json({ 
      success: true, 
      message: 'Reprocessing initiated',
      emailId 
    });
    
  } catch (error: any) {
    logger.error('Error in reprocess endpoint:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

export default router;