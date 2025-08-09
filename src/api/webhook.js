import express from 'express';
import multer from 'multer';
import { processIncomingEmail } from '../services/emailProcessor.js';
import { verifyWebhookSignature } from '../middleware/webhookAuth.js';
import { processAgentMailMessage } from '../services/agentmailService.js';

const router = express.Router();
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }
});

router.post('/agentmail', 
  // Skip signature verification for AgentMail (they don't provide signatures)
  upload.any(),
  async (req, res) => {
    try {
      console.log('📧 AgentMail webhook received');
      
      // Handle AgentMail webhook format
      const event = req.body.event;
      const data = req.body.data;
      
      if (event !== 'message.received') {
        return res.json({ success: true, message: 'Event ignored' });
      }
      
      // Extract inbox from the message
      const toEmail = data.to?.[0]?.email || data.inbox_id || 'siftmail@agentmail.to';
      const agentmailInbox = toEmail?.includes('@agentmail.to') 
        ? toEmail.split('@')[0] 
        : toEmail;
      
      // Process the message with attachment fetching
      const emailData = await processAgentMailMessage(data, agentmailInbox);
      
      console.log(`Processing email for inbox: ${agentmailInbox}`);
      
      const result = await processIncomingEmail(emailData, agentmailInbox);
      
      res.json({ 
        success: true, 
        processedId: result.id,
        message: 'Email received and queued for processing'
      });
    } catch (error) {
      console.error('Webhook processing error:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to process email' 
      });
    }
  }
);

// Test endpoint for simulating emails (no signature verification)
router.post('/test-email',
  upload.any(),
  async (req, res) => {
    try {
      console.log('📧 Test email received');
      
      // Handle both webhook format and direct format
      const emailData = req.body.data ? {
        from: req.body.data.from?.[0]?.email || req.body.data.from,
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
    } catch (error) {
      console.error('Test email processing error:', error);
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
  async (req, res) => {
    try {
      console.log('📧 AgentMail test webhook received');
      
      // Handle AgentMail webhook format
      const event = req.body.event;
      const data = req.body.data;
      
      if (event !== 'message.received') {
        return res.json({ success: true, message: 'Event ignored' });
      }
      
      // Extract the message from the data
      const message = data.message || data;
      
      // Extract email data from AgentMail format
      const emailData = {
        from: message.from || 'unknown@email.com',
        to: message.to || 'siftmail@agentmail.to',
        subject: message.subject || 'No subject',
        body: message.text || message.body || '',
        html: message.html || '',
        attachments: message.attachments || [],
        headers: message.headers || {},
        messageId: message.id
      };

      // Extract inbox from email address
      const toEmail = emailData.to;
      const agentmailInbox = toEmail?.includes('@agentmail.to') 
        ? toEmail.split('@')[0] 
        : 'siftmail';
      
      console.log(`Processing test email for inbox: ${agentmailInbox}`);
      console.log(`Subject: ${emailData.subject}`);
      console.log(`Attachments: ${emailData.attachments.length}`);
      
      const result = await processIncomingEmail(emailData, agentmailInbox);
      
      res.json({ 
        success: true, 
        processedId: result.id,
        message: 'Test email processed successfully'
      });
    } catch (error) {
      console.error('Test webhook processing error:', error);
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  }
);

export default router;