import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import fetch from 'node-fetch';
import { extractInvoiceFromPDF } from '../src/services/anthropicService.js';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;

async function reprocessLastEmail() {
  console.log('🔄 Reprocessing last email (Erbay invoice)...\n');
  
  // The API actually wants the FULL email address as the inbox_id
  const inboxId = 'siftmail@agentmail.to';
  
  // Get the list of messages
  const messagesUrl = `https://api.agentmail.to/v0/inboxes/${inboxId}/messages`;
  
  console.log(`📧 Fetching messages from: ${messagesUrl}`);
  
  const messagesResponse = await fetch(messagesUrl, {
    headers: {
      'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
      'Accept': 'application/json'
    }
  });
  
  if (!messagesResponse.ok) {
    console.error('Failed to fetch messages:', messagesResponse.status, messagesResponse.statusText);
    return;
  }
  
  const messagesData = await messagesResponse.json();
  console.log(`Found ${messagesData.messages?.length || 0} messages\n`);
  
  // Find the Erbay email - should be one of the most recent
  const erbayMessage = messagesData.messages?.find(msg => 
    msg.subject?.includes('Erbay') || 
    msg.snippet?.includes('Erbay')
  );
  
  if (!erbayMessage) {
    console.log('Available messages:');
    messagesData.messages?.slice(0, 5).forEach(m => {
      console.log(`  - ${m.subject || 'No subject'}`);
    });
    console.error('\n❌ Could not find Erbay email');
    return;
  }
  
  console.log('✅ Found Erbay message:');
  console.log('   Subject:', erbayMessage.subject);
  console.log('   Message ID:', erbayMessage.message_id);
  console.log('   Thread ID:', erbayMessage.thread_id);
  console.log('   From:', erbayMessage.from?.[0]?.email || erbayMessage.from || 'Unknown');
  console.log('   Timestamp:', erbayMessage.timestamp);
  console.log('   Attachments:', erbayMessage.attachments?.length || 0);
  
  // Process attachments
  let extractedData = null;
  
  if (erbayMessage.attachments?.length > 0) {
    for (const attachment of erbayMessage.attachments) {
      // Skip non-Erbay PDFs
      if (!attachment.filename?.toLowerCase().includes('erbay')) {
        continue;
      }
      
      if (attachment.content_type === 'application/pdf' || attachment.filename?.endsWith('.pdf')) {
        console.log(`\n📄 Processing PDF: ${attachment.filename}`);
        console.log('   Attachment ID:', attachment.attachment_id);
        console.log('   Size:', attachment.size, 'bytes');
        
        // Fetch the attachment using the message endpoint
        const attachmentUrl = `https://api.agentmail.to/v0/inboxes/${inboxId}/messages/${erbayMessage.message_id}/attachments/${attachment.attachment_id}`;
        console.log('   Fetching from:', attachmentUrl);
        
        const attachmentResponse = await fetch(attachmentUrl, {
          headers: {
            'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
          },
          redirect: 'follow' // Follow redirects
        });
        
        if (!attachmentResponse.ok) {
          console.error('   ❌ Failed to fetch attachment:', attachmentResponse.status);
          continue;
        }
        
        const buffer = await attachmentResponse.buffer();
        console.log('   ✅ Downloaded:', buffer.length, 'bytes');
        
        // Get client's custom fields
        const { data: client } = await supabase
          .from('clients')
          .select('custom_fields')
          .limit(1)
          .single();
        
        const aiConfig = {
          custom_fields: client?.custom_fields || []
        };
        
        // Extract invoice data with AI
        console.log('\n🤖 Extracting invoice data with AI...');
        
        extractedData = await extractInvoiceFromPDF(
          buffer,  // Pass the buffer directly
          aiConfig
        );
        
        console.log('\n📊 Extracted Data:');
        console.log('   Vendor:', extractedData.data?.vendor || extractedData.vendor);
        console.log('   Invoice #:', extractedData.data?.invoice_number || extractedData.invoice_number);
        console.log('   Date:', extractedData.data?.date || extractedData.date);
        console.log('   Due Date:', extractedData.data?.due_date || extractedData.due_date);
        console.log('   Subtotal:', extractedData.data?.subtotal || extractedData.subtotal);
        console.log('   Tax:', extractedData.data?.tax || extractedData.tax);
        console.log('   Total:', extractedData.data?.total || extractedData.total, extractedData.data?.currency || extractedData.currency);
        console.log('   Confidence:', extractedData.confidence, '%');
        
        // Also check for custom fields
        if (extractedData.country) {
          console.log('   Country (Custom Field):', extractedData.country);
        }
        
        break; // Process only first PDF
      }
    }
  }
  
  if (!extractedData) {
    console.error('❌ No PDF attachments found or could not extract data');
    return;
  }
  
  // Store in database
  console.log('\n💾 Saving to database...');
  
  // Get client ID
  const { data: client } = await supabase
    .from('clients')
    .select('id')
    .limit(1)
    .single();
  
  // Create new processed email record
  const { data: newEmail, error: insertError } = await supabase
    .from('processed_emails')
    .insert({
      client_id: client?.id,
      email_subject: erbayMessage.subject,
      email_from: JSON.stringify(erbayMessage.from || []),
      email_to: JSON.stringify(erbayMessage.to || []),
      email_body: erbayMessage.text || erbayMessage.html || erbayMessage.snippet,
      attachments: erbayMessage.attachments?.map(a => ({
        filename: a.filename,
        mimetype: a.content_type,
        size: a.size
      })),
      extracted_data: extractedData,
      processing_status: extractedData.confidence >= 85 ? 'completed' : 'low_confidence',
      confidence_score: extractedData.confidence,
      processed_at: new Date().toISOString()
    })
    .select()
    .single();
  
  if (insertError) {
    console.error('❌ Failed to save:', insertError);
  } else {
    console.log('\n✅ Successfully processed and saved email!');
    console.log('   Record ID:', newEmail.id);
    console.log('   Status:', newEmail.processing_status);
    console.log('   You can now view it in the dashboard at http://localhost:5177');
  }
}

reprocessLastEmail().catch(console.error);