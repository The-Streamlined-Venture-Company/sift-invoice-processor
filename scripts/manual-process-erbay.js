import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import fetch from 'node-fetch';
import { extractInvoiceData } from '../src/services/anthropicService.js';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;

async function processErbayEmail() {
  console.log('🔍 Looking for Erbay email in AgentMail...\n');
  
  // Use siftmail as the inbox ID (without @agentmail.to)
  const inboxId = 'siftmail';
  
  // First, get the list of threads
  const threadsUrl = `https://api.agentmail.to/inboxes/${inboxId}/threads`;
  
  console.log(`Fetching threads from: ${threadsUrl}`);
  
  const threadsResponse = await fetch(threadsUrl, {
    headers: {
      'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
      'Accept': 'application/json'
    }
  });
  
  if (!threadsResponse.ok) {
    console.error('Failed to fetch threads:', threadsResponse.status, threadsResponse.statusText);
    const text = await threadsResponse.text();
    console.error('Response:', text);
    return;
  }
  
  const threadsData = await threadsResponse.json();
  console.log(`Found ${threadsData.data?.length || 0} threads\n`);
  
  // Find the Erbay email
  const erbayThread = threadsData.data?.find(thread => 
    thread.subject?.includes('Erbay') || 
    thread.snippet?.includes('Erbay')
  );
  
  if (!erbayThread) {
    console.log('Available threads:');
    threadsData.data?.slice(0, 5).forEach(t => {
      console.log(`  - ${t.subject}`);
    });
    console.error('\n❌ Could not find Erbay email');
    return;
  }
  
  console.log('✅ Found Erbay thread:');
  console.log('   Subject:', erbayThread.subject);
  console.log('   Thread ID:', erbayThread.id);
  console.log('   From:', erbayThread.from);
  
  // Get the full thread with messages
  const threadUrl = `https://api.agentmail.to/inboxes/${inboxId}/threads/${erbayThread.id}`;
  const threadResponse = await fetch(threadUrl, {
    headers: {
      'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
      'Accept': 'application/json'
    }
  });
  
  if (!threadResponse.ok) {
    console.error('Failed to fetch thread details:', threadResponse.status);
    return;
  }
  
  const threadDetails = await threadResponse.json();
  const message = threadDetails.messages?.[0];
  
  if (!message) {
    console.error('No messages in thread');
    return;
  }
  
  console.log('\n📧 Message details:');
  console.log('   Message ID:', message.id);
  console.log('   Attachments:', message.attachments?.length || 0);
  
  // Process attachments
  if (message.attachments?.length > 0) {
    for (const attachment of message.attachments) {
      if (attachment.content_type === 'application/pdf' || attachment.filename?.endsWith('.pdf')) {
        console.log(`\n📄 Processing PDF: ${attachment.filename}`);
        console.log('   Attachment ID:', attachment.id);
        console.log('   Size:', attachment.size, 'bytes');
        
        // Fetch the attachment
        const attachmentUrl = `https://api.agentmail.to/inboxes/${inboxId}/threads/${erbayThread.id}/attachments/${attachment.id}`;
        console.log('   Fetching from:', attachmentUrl);
        
        const attachmentResponse = await fetch(attachmentUrl, {
          headers: {
            'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
          }
        });
        
        if (!attachmentResponse.ok) {
          console.error('   ❌ Failed to fetch attachment:', attachmentResponse.status);
          continue;
        }
        
        const buffer = await attachmentResponse.buffer();
        console.log('   ✅ Downloaded:', buffer.length, 'bytes');
        
        // Extract invoice data
        console.log('\n🤖 Extracting invoice data with AI...');
        const extractedData = await extractInvoiceData({
          filename: attachment.filename,
          mimetype: 'application/pdf',
          buffer: buffer
        });
        
        console.log('\n📊 Extracted Data:');
        console.log('   Vendor:', extractedData.vendor);
        console.log('   Invoice #:', extractedData.invoice_number);
        console.log('   Date:', extractedData.date);
        console.log('   Total:', extractedData.total, extractedData.currency);
        console.log('   Confidence:', extractedData.confidence, '%');
        
        // Check if we already have this email in the database
        const { data: existingEmail } = await supabase
          .from('processed_emails')
          .select('id')
          .eq('email_subject', erbayThread.subject)
          .single();
        
        if (existingEmail) {
          console.log('\n📝 Updating existing email record:', existingEmail.id);
          
          const { error: updateError } = await supabase
            .from('processed_emails')
            .update({
              email_body: message.text || message.html || 'No body',
              attachments: [{
                filename: attachment.filename,
                mimetype: 'application/pdf',
                size: attachment.size
              }],
              extracted_data: extractedData,
              processing_status: extractedData.confidence >= 85 ? 'completed' : 'low_confidence',
              confidence_score: extractedData.confidence,
              processed_at: new Date().toISOString(),
              error_message: extractedData.confidence < 85 
                ? `Processed with ${extractedData.confidence}% confidence`
                : null
            })
            .eq('id', existingEmail.id);
          
          if (updateError) {
            console.error('❌ Update failed:', updateError);
          } else {
            console.log('✅ Successfully updated email record!');
          }
        } else {
          console.log('\n📝 Creating new email record...');
          
          // Get client ID
          const { data: client } = await supabase
            .from('clients')
            .select('id')
            .limit(1)
            .single();
          
          const { data: newEmail, error: insertError } = await supabase
            .from('processed_emails')
            .insert({
              client_id: client?.id,
              email_subject: erbayThread.subject,
              email_from: JSON.stringify(erbayThread.from || []),
              email_to: JSON.stringify(erbayThread.to || []),
              email_body: message.text || message.html || 'No body',
              attachments: [{
                filename: attachment.filename,
                mimetype: 'application/pdf',
                size: attachment.size
              }],
              extracted_data: extractedData,
              processing_status: extractedData.confidence >= 85 ? 'completed' : 'low_confidence',
              confidence_score: extractedData.confidence,
              processed_at: new Date().toISOString()
            })
            .select()
            .single();
          
          if (insertError) {
            console.error('❌ Insert failed:', insertError);
          } else {
            console.log('✅ Successfully created email record!');
            console.log('   ID:', newEmail.id);
          }
        }
        
        break; // Process only first PDF
      }
    }
  } else {
    console.log('❌ No attachments found in the email');
  }
}

processErbayEmail().catch(console.error);