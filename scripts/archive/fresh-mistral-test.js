/**
 * Fresh test of Mistral OCR integration
 * This will clear old test data and run a clean test
 */

import dotenv from 'dotenv';
import fetch from 'node-fetch';
import { supabase } from '../src/utils/supabaseServer.js';
import { processIncomingEmail } from '../src/services/emailProcessor.js';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const AGENTMAIL_INBOX = process.env.AGENTMAIL_INBOX || 'siftmail@agentmail.to';

async function cleanupOldTests() {
  console.log('🧹 Cleaning up old test records...');
  
  // Delete old test records that are stuck in processing
  const { data: oldRecords, error } = await supabase
    .from('processed_emails')
    .delete()
    .like('email_subject', '%collage%')
    .in('processing_status', ['processing', 'failed'])
    .select();
  
  if (oldRecords) {
    console.log(`   Cleaned up ${oldRecords.length} old test records`);
  }
}

async function runFreshTest() {
  console.log('🚀 FRESH MISTRAL OCR TEST');
  console.log('═'.repeat(60));
  
  try {
    // Clean up first
    await cleanupOldTests();
    
    // Fetch the collage email from AgentMail
    console.log('\n📧 Fetching DD156 email from AgentMail...');
    
    const messagesUrl = `https://api.agentmail.to/v0/inboxes/${AGENTMAIL_INBOX}/messages?limit=50`;
    
    const messagesResponse = await fetch(messagesUrl, {
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
        'Accept': 'application/json'
      }
    });

    if (!messagesResponse.ok) {
      throw new Error(`Failed to fetch messages: ${messagesResponse.status}`);
    }

    const messages = await messagesResponse.json();
    
    // Find the collage email
    const collageEmail = messages.messages.find(msg => 
      msg.subject && msg.subject.toLowerCase().includes('collage')
    );
    
    if (!collageEmail) {
      console.log('❌ Could not find collage email');
      return;
    }
    
    console.log(`✅ Found: "${collageEmail.subject}"`);
    
    // Download DD156 attachment
    const dd156Attachment = collageEmail.attachments?.find(att => 
      att.filename && att.filename.includes('DD156')
    );
    
    if (!dd156Attachment) {
      console.log('❌ DD156 attachment not found');
      return;
    }
    
    console.log(`📎 Found DD156: ${dd156Attachment.filename} (${(dd156Attachment.size / 1024 / 1024).toFixed(2)} MB)`);
    
    // Download the attachment
    console.log('📥 Downloading PDF...');
    const attachmentUrl = `https://api.agentmail.to/v0/inboxes/${AGENTMAIL_INBOX}/threads/${collageEmail.thread_id}/attachments/${dd156Attachment.attachment_id}`;
    
    const attachmentResponse = await fetch(attachmentUrl, {
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
      }
    });
    
    if (!attachmentResponse.ok) {
      throw new Error(`Failed to fetch attachment: ${attachmentResponse.status}`);
    }
    
    const finalUrl = attachmentResponse.url;
    const s3Response = await fetch(finalUrl);
    
    if (!s3Response.ok) {
      throw new Error(`Failed to fetch from S3: ${s3Response.status}`);
    }
    
    const buffer = Buffer.from(await s3Response.arrayBuffer());
    console.log(`✅ Downloaded ${(buffer.length / 1024 / 1024).toFixed(2)} MB`);
    
    // Prepare email data
    const emailData = {
      from: collageEmail.from,
      subject: `Test: ${collageEmail.subject} - ${new Date().toISOString()}`, // Unique subject
      body: collageEmail.plain_text || collageEmail.text || '',
      attachments: [{
        filename: dd156Attachment.filename,
        mimetype: 'application/pdf',
        buffer: buffer,
        size: buffer.length
      }],
      messageId: `test_${Date.now()}`,
      message_id: `test_${Date.now()}`
    };
    
    console.log('\n' + '═'.repeat(60));
    console.log('🤖 PROCESSING WITH MISTRAL OCR');
    console.log('═'.repeat(60));
    console.log('Configuration:');
    console.log('   USE_MISTRAL_OCR:', process.env.USE_MISTRAL_OCR);
    console.log('   USE_ANTHROPIC_FOR_PDFS:', process.env.USE_ANTHROPIC_FOR_PDFS);
    console.log('   MISTRAL_API_KEY:', process.env.MISTRAL_API_KEY ? '✅ Set' : '❌ Missing');
    console.log('');
    
    // Process the email
    const startTime = Date.now();
    console.log('📤 Sending to email processor...\n');
    
    const result = await processIncomingEmail(
      emailData,
      AGENTMAIL_INBOX
    );
    
    console.log(`✅ Processing initiated`);
    console.log(`   Email ID: ${result.id}`);
    
    // Poll for completion with more detailed status
    console.log('\n⏳ Monitoring processing...\n');
    
    let attempts = 0;
    const maxAttempts = 60; // 2 minutes max
    let finalResult = null;
    let lastStatus = '';
    
    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const { data: emailRecord } = await supabase
        .from('processed_emails')
        .select('*')
        .eq('id', result.id)
        .single();
      
      if (emailRecord) {
        // Show status changes
        if (emailRecord.processing_status !== lastStatus) {
          console.log(`   Status: ${emailRecord.processing_status}`);
          lastStatus = emailRecord.processing_status;
        }
        
        if (emailRecord.processing_status === 'completed') {
          finalResult = emailRecord;
          break;
        } else if (emailRecord.processing_status === 'failed') {
          console.log(`   ❌ Failed: ${emailRecord.error || 'Unknown error'}`);
          finalResult = emailRecord;
          break;
        }
      }
      
      attempts++;
      if (attempts % 5 === 0) {
        console.log(`   ... ${attempts * 2} seconds elapsed`);
      }
    }
    
    const processingTime = Date.now() - startTime;
    
    console.log('\n' + '═'.repeat(60));
    console.log('📊 FINAL RESULTS');
    console.log('═'.repeat(60));
    
    if (!finalResult) {
      console.log('⏱️ Processing timed out after 2 minutes');
      return;
    }
    
    console.log(`\n📈 Performance:`);
    console.log(`   Status: ${finalResult.processing_status === 'completed' ? '✅ SUCCESS' : '❌ FAILED'}`);
    console.log(`   Total Time: ${(processingTime / 1000).toFixed(1)} seconds`);
    console.log(`   Confidence: ${finalResult.confidence_score || 'N/A'}%`);
    
    if (finalResult.extracted_data) {
      const data = finalResult.extracted_data.data || finalResult.extracted_data;
      
      // Check for multiple invoices
      if (finalResult.extracted_data.multiple_invoices) {
        console.log(`\n🎉 MULTIPLE INVOICES DETECTED!`);
        console.log(`   Total: ${finalResult.extracted_data.invoice_count} invoices`);
        
        // Fetch individual invoice records
        const { data: invoiceRecords } = await supabase
          .from('processed_emails')
          .select('*')
          .like('email_subject', `%${emailData.subject}%`)
          .neq('id', result.id)
          .order('created_at', { ascending: false })
          .limit(30);
        
        if (invoiceRecords && invoiceRecords.length > 0) {
          console.log(`\n📋 Individual Invoices:`);
          invoiceRecords.forEach((inv, index) => {
            const invData = inv.extracted_data?.data || inv.extracted_data;
            console.log(`\n   Invoice ${index + 1}:`);
            console.log(`     Number: ${invData.invoice_number || 'N/A'}`);
            console.log(`     Vendor: ${invData.vendor_name || invData.vendor || 'N/A'}`);
            console.log(`     Date: ${invData.invoice_date || 'N/A'}`);
            console.log(`     Total: ${invData.currency || ''}${invData.total_amount || invData.total || 'N/A'}`);
            console.log(`     Confidence: ${inv.confidence_score || 'N/A'}%`);
            
            // Show custom fields
            if (invData.custom_fields && Object.keys(invData.custom_fields).length > 0) {
              console.log(`     Custom Fields:`);
              Object.entries(invData.custom_fields).forEach(([key, value]) => {
                console.log(`       - ${key}: ${value}`);
              });
            }
          });
        }
      } else if (data && data.invoice_number) {
        // Single invoice
        console.log(`\n💼 INVOICE EXTRACTED:`);
        console.log(`   Number: ${data.invoice_number}`);
        console.log(`   Vendor: ${data.vendor_name || data.vendor}`);
        console.log(`   Date: ${data.invoice_date}`);
        console.log(`   Total: ${data.currency || ''}${data.total_amount || data.total}`);
        
        if (data.custom_fields && Object.keys(data.custom_fields).length > 0) {
          console.log(`   Custom Fields:`);
          Object.entries(data.custom_fields).forEach(([key, value]) => {
            console.log(`     - ${key}: ${value}`);
          });
        }
      }
      
      // Show processing details
      if (finalResult.extracted_data.model) {
        console.log(`\n🤖 Processing Method:`);
        console.log(`   Model: ${finalResult.extracted_data.model}`);
        console.log(`   Method: ${finalResult.extracted_data.method || 'standard'}`);
      }
    }
    
    console.log('\n' + '═'.repeat(60));
    console.log('✨ Test Complete!');
    console.log(`   View in dashboard: http://localhost:5173/dashboard`);
    console.log('═'.repeat(60));
    
  } catch (error) {
    console.error('\n❌ Test Error:', error.message);
    console.error(error.stack);
  } finally {
    process.exit(0);
  }
}

// Run the test
console.log('Starting fresh Mistral OCR test...\n');
runFreshTest().catch(console.error);