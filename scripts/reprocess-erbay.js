import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import fetch from 'node-fetch';
import FormData from 'form-data';
import { extractInvoiceData } from '../src/services/anthropicService.js';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function fetchAttachmentFromAgentMail(threadId, attachmentId) {
  const apiKey = process.env.AGENTMAIL_API_KEY;
  // Extract just the inbox ID from the email address
  const inboxEmail = process.env.AGENTMAIL_INBOX || 'siftmail';
  const inbox = inboxEmail.includes('@') ? inboxEmail.split('@')[0] : inboxEmail;
  
  const url = `https://api.agentmail.to/inboxes/${inbox}/threads/${threadId}/attachments/${attachmentId}`;
  
  console.log(`Fetching attachment from: ${url}`);
  
  const response = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Accept': 'application/pdf'
    }
  });
  
  if (!response.ok) {
    throw new Error(`Failed to fetch attachment: ${response.status} ${response.statusText}`);
  }
  
  const buffer = await response.buffer();
  return buffer;
}

async function reprocessEmail() {
  console.log('🔄 Starting reprocessing of Erbay invoice...\n');
  
  // Get the failed email
  const { data: email, error } = await supabase
    .from('processed_emails')
    .select('*')
    .eq('id', '40233190-1041-4533-9e94-289d31361910')
    .single();
  
  if (error || !email) {
    console.error('❌ Could not find email:', error);
    return;
  }
  
  console.log('📧 Found email:', email.email_subject);
  console.log('📅 Created:', email.created_at);
  console.log('⚠️  Previous error:', email.error_message);
  
  // Try to get thread info from AgentMail
  const apiKey = process.env.AGENTMAIL_API_KEY;
  // Extract just the inbox ID from the email address
  const inboxEmail = process.env.AGENTMAIL_INBOX || 'siftmail';
  const inbox = inboxEmail.includes('@') ? inboxEmail.split('@')[0] : inboxEmail;
  
  console.log('\n🔍 Searching for email in AgentMail...');
  
  // Search for the email by subject
  const searchUrl = `https://api.agentmail.to/inboxes/${inbox}/threads`;
  const searchResponse = await fetch(searchUrl, {
    headers: {
      'Authorization': `Bearer ${apiKey}`
    }
  });
  
  if (!searchResponse.ok) {
    console.error('❌ Failed to search threads:', searchResponse.status);
    return;
  }
  
  const threads = await searchResponse.json();
  console.log(`📬 Found ${threads.data?.length || 0} threads in inbox`);
  
  // Find the Erbay email
  const erbayThread = threads.data?.find(t => 
    t.subject?.includes('Erbay') || 
    t.snippet?.includes('Erbay')
  );
  
  if (!erbayThread) {
    console.error('❌ Could not find Erbay email in AgentMail');
    console.log('Available subjects:', threads.data?.map(t => t.subject).slice(0, 5));
    return;
  }
  
  console.log('\n✅ Found thread:', erbayThread.subject);
  console.log('Thread ID:', erbayThread.id);
  
  // Get thread details with attachments
  const threadUrl = `https://api.agentmail.to/inboxes/${inbox}/threads/${erbayThread.id}`;
  const threadResponse = await fetch(threadUrl, {
    headers: {
      'Authorization': `Bearer ${apiKey}`
    }
  });
  
  if (!threadResponse.ok) {
    console.error('❌ Failed to get thread details:', threadResponse.status);
    return;
  }
  
  const threadData = await threadResponse.json();
  const message = threadData.messages?.[0];
  
  if (!message) {
    console.error('❌ No messages in thread');
    return;
  }
  
  console.log('\n📎 Attachments:', message.attachments?.length || 0);
  
  if (message.attachments?.length > 0) {
    for (const attachment of message.attachments) {
      console.log(`  - ${attachment.filename} (${attachment.mimetype})`);
      
      if (attachment.mimetype === 'application/pdf') {
        console.log(`\n📄 Processing PDF: ${attachment.filename}`);
        
        // Fetch the attachment
        const buffer = await fetchAttachmentFromAgentMail(erbayThread.id, attachment.id);
        console.log(`   Downloaded: ${buffer.length} bytes`);
        
        // Extract invoice data
        console.log('   Extracting invoice data with AI...');
        const extractedData = await extractInvoiceData({
          filename: attachment.filename,
          mimetype: attachment.mimetype,
          buffer: buffer
        });
        
        console.log('\n📊 Extracted Data:');
        console.log('   Vendor:', extractedData.vendor);
        console.log('   Invoice #:', extractedData.invoice_number);
        console.log('   Date:', extractedData.date);
        console.log('   Total:', extractedData.total, extractedData.currency);
        console.log('   Confidence:', extractedData.confidence);
        
        // Update the database
        const { error: updateError } = await supabase
          .from('processed_emails')
          .update({
            email_body: message.text || message.html,
            attachments: message.attachments.map(a => ({
              filename: a.filename,
              mimetype: a.mimetype,
              size: a.size
            })),
            extracted_data: extractedData,
            processing_status: extractedData.confidence >= 85 ? 'completed' : 'low_confidence',
            confidence_score: extractedData.confidence,
            processed_at: new Date().toISOString(),
            error_message: extractedData.confidence < 85 
              ? `Low confidence extraction: ${extractedData.confidence}%`
              : null
          })
          .eq('id', email.id);
        
        if (updateError) {
          console.error('❌ Failed to update database:', updateError);
        } else {
          console.log('\n✅ Successfully reprocessed and updated email!');
          console.log(`   Status: ${extractedData.confidence >= 85 ? 'completed' : 'low_confidence'}`);
        }
        
        break; // Process only the first PDF
      }
    }
  } else {
    console.log('❌ No attachments found in email');
  }
}

reprocessEmail().catch(console.error);