/**
 * Test Mistral OCR integration with email processing
 * This script will reprocess the "collage 3" email using Mistral OCR
 */

import dotenv from 'dotenv';
import fetch from 'node-fetch';
import { processIncomingEmail } from '../src/services/emailProcessor.js';
import { supabase } from '../src/utils/supabaseServer.js';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const AGENTMAIL_INBOX = process.env.AGENTMAIL_INBOX || 'siftmail@agentmail.to';

async function fetchAndProcessEmail() {
  console.log('🚀 Testing Mistral OCR Email Processing');
  console.log('═'.repeat(60));
  
  try {
    // Fetch the collage email from AgentMail
    console.log('📧 Fetching collage email from AgentMail...');
    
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
    
    console.log(`✅ Found email: "${collageEmail.subject}"`);
    console.log(`   From: ${collageEmail.from}`);
    console.log(`   Date: ${collageEmail.created_at}`);
    console.log(`   Attachments: ${collageEmail.attachments?.length || 0}`);
    
    // Download attachments
    const attachments = [];
    
    if (collageEmail.attachments && collageEmail.attachments.length > 0) {
      console.log('\n📎 Downloading attachments...');
      
      for (const att of collageEmail.attachments) {
        console.log(`   Fetching: ${att.filename} (${(att.size / 1024 / 1024).toFixed(2)} MB)`);
        
        const attachmentUrl = `https://api.agentmail.to/v0/inboxes/${AGENTMAIL_INBOX}/threads/${collageEmail.thread_id}/attachments/${att.attachment_id}`;
        
        const attachmentResponse = await fetch(attachmentUrl, {
          headers: {
            'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
          }
        });
        
        if (!attachmentResponse.ok) {
          console.error(`   ❌ Failed to fetch ${att.filename}`);
          continue;
        }
        
        // Get the actual file from S3
        const finalUrl = attachmentResponse.url;
        const s3Response = await fetch(finalUrl);
        
        if (!s3Response.ok) {
          console.error(`   ❌ Failed to fetch from S3: ${att.filename}`);
          continue;
        }
        
        const buffer = Buffer.from(await s3Response.arrayBuffer());
        
        attachments.push({
          filename: att.filename,
          mimetype: att.content_type || 'application/octet-stream',
          buffer: buffer,
          size: buffer.length
        });
        
        console.log(`   ✅ Downloaded: ${att.filename}`);
      }
    }
    
    // Prepare email data for processing
    const emailData = {
      from: collageEmail.from,
      subject: collageEmail.subject,
      body: collageEmail.plain_text || collageEmail.text || '',
      attachments: attachments,
      messageId: collageEmail.id,
      message_id: collageEmail.id
    };
    
    console.log('\n' + '═'.repeat(60));
    console.log('🤖 PROCESSING WITH MISTRAL OCR');
    console.log('═'.repeat(60));
    console.log('   Provider: Mistral AI');
    console.log('   Model: mistral-ocr-latest');
    console.log('   Method: Full document OCR (up to 1000 pages)');
    console.log('   PDFs to process:', attachments.filter(a => a.mimetype === 'application/pdf').length);
    console.log('');
    
    // Process the email
    const startTime = Date.now();
    const result = await processIncomingEmail(
      emailData,
      AGENTMAIL_INBOX
    );
    
    console.log(`\n✅ Email processing initiated`);
    console.log(`   Email ID: ${result.id}`);
    console.log(`   Status: ${result.processing_status}`);
    
    // Wait a bit for async processing to complete
    console.log('\n⏳ Waiting for processing to complete...');
    
    // Poll for completion
    let attempts = 0;
    const maxAttempts = 30;
    let finalResult = null;
    
    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
      
      const { data: emailRecord } = await supabase
        .from('processed_emails')
        .select('*')
        .eq('id', result.id)
        .single();
      
      if (emailRecord && emailRecord.processing_status === 'completed') {
        finalResult = emailRecord;
        break;
      } else if (emailRecord && emailRecord.processing_status === 'failed') {
        console.log('❌ Processing failed:', emailRecord.error);
        finalResult = emailRecord;
        break;
      }
      
      attempts++;
      process.stdout.write('.');
    }
    
    console.log('\n');
    
    if (finalResult) {
      const processingTime = Date.now() - startTime;
      
      console.log('═'.repeat(60));
      console.log('📊 PROCESSING RESULTS');
      console.log('═'.repeat(60));
      console.log(`\n📈 Performance:`);
      console.log(`   Status: ${finalResult.processing_status === 'completed' ? '✅ Success' : '❌ Failed'}`);
      console.log(`   Processing Time: ${(processingTime / 1000).toFixed(1)} seconds`);
      console.log(`   Confidence Score: ${finalResult.confidence_score || 'N/A'}%`);
      
      if (finalResult.extracted_data) {
        const data = finalResult.extracted_data.data || finalResult.extracted_data;
        
        if (finalResult.extracted_data.multiple_invoices) {
          console.log(`\n💼 MULTIPLE INVOICES DETECTED: ${finalResult.extracted_data.invoice_count}`);
          console.log('   Invoices processed:', finalResult.extracted_data.invoices_processed?.join(', '));
          
          // Fetch the individual invoice records
          const { data: invoiceRecords } = await supabase
            .from('processed_emails')
            .select('*')
            .eq('email_from', collageEmail.from)
            .like('email_subject', `%${collageEmail.subject}%`)
            .neq('id', result.id)
            .order('created_at', { ascending: false })
            .limit(10);
          
          if (invoiceRecords && invoiceRecords.length > 0) {
            console.log(`\n📋 Individual Invoice Records:`);
            invoiceRecords.forEach((inv, index) => {
              const invData = inv.extracted_data?.data || inv.extracted_data;
              console.log(`\n   Invoice ${index + 1}:`);
              console.log(`     Invoice #: ${invData.invoice_number || 'Not found'}`);
              console.log(`     Date: ${invData.invoice_date || 'Not found'}`);
              console.log(`     Vendor: ${invData.vendor_name || invData.vendor || 'Not found'}`);
              console.log(`     Total: ${invData.currency || ''}${invData.total_amount || invData.total || 'Not found'}`);
              console.log(`     Confidence: ${inv.confidence_score || 'N/A'}%`);
            });
          }
        } else if (data) {
          console.log(`\n💼 INVOICE DATA EXTRACTED:`);
          console.log(`   Invoice #: ${data.invoice_number || 'Not found'}`);
          console.log(`   Date: ${data.invoice_date || 'Not found'}`);
          console.log(`   Due Date: ${data.due_date || 'Not found'}`);
          console.log(`   Vendor: ${data.vendor_name || data.vendor || 'Not found'}`);
          
          if (data.vendor_address) {
            console.log(`   Vendor Address: ${data.vendor_address}`);
          }
          
          console.log(`   Customer: ${data.customer_name || data.customer || 'Not found'}`);
          console.log(`   Currency: ${data.currency || 'Not detected'}`);
          console.log(`   Subtotal: ${data.subtotal || 'N/A'}`);
          console.log(`   Tax: ${data.tax_amount || data.tax || 'N/A'} (${data.tax_rate || 'N/A'}%)`);
          console.log(`   Total: ${data.total_amount || data.total || 'Not found'}`);
          
          if (data.line_items && data.line_items.length > 0) {
            console.log(`   Line Items: ${data.line_items.length} items`);
            data.line_items.slice(0, 3).forEach((item, i) => {
              console.log(`     ${i+1}. ${item.description || 'Item'} - ${item.total || item.amount || 'N/A'}`);
            });
            if (data.line_items.length > 3) {
              console.log(`     ... and ${data.line_items.length - 3} more`);
            }
          }
          
          if (data.custom_fields && Object.keys(data.custom_fields).length > 0) {
            console.log(`   Custom Fields:`);
            Object.entries(data.custom_fields).forEach(([key, value]) => {
              console.log(`     ${key}: ${value}`);
            });
          }
        }
        
        if (finalResult.extracted_data.confidence_explanation) {
          console.log(`\n📝 Confidence Explanation:`);
          console.log(`   ${finalResult.extracted_data.confidence_explanation}`);
        }
        
        if (finalResult.extracted_data.model) {
          console.log(`\n🤖 Processing Details:`);
          console.log(`   Model: ${finalResult.extracted_data.model}`);
          console.log(`   Method: ${finalResult.extracted_data.method || 'Standard'}`);
        }
      }
      
      console.log('\n' + '═'.repeat(60));
      console.log('🎉 Test completed successfully!');
      console.log('   View results in dashboard: http://localhost:5173/dashboard');
      console.log('═'.repeat(60));
    } else {
      console.log('⏱️ Processing timed out. Check the dashboard for results.');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
  } finally {
    // Exit the process
    process.exit(0);
  }
}

// Run the test
console.log('Starting Mistral OCR email processing test...\n');
fetchAndProcessEmail().catch(console.error);