/**
 * Clean database and test complete Mistral OCR flow from AgentMail
 */

import dotenv from 'dotenv';
import fetch from 'node-fetch';
import { supabase } from '../src/utils/supabaseServer.js';
import { processIncomingEmail } from '../src/services/emailProcessor.js';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const AGENTMAIL_INBOX = process.env.AGENTMAIL_INBOX || 'siftmail@agentmail.to';

async function cleanDatabase() {
  console.log('🧹 CLEANING DATABASE');
  console.log('═'.repeat(60));
  
  try {
    // Delete all processed emails
    const { data: deletedEmails, error: emailError } = await supabase
      .from('processed_emails')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000') // Delete all (using impossible ID)
      .select();
    
    if (emailError && emailError.code !== 'PGRST116') { // Ignore "no rows" error
      console.error('Error deleting emails:', emailError);
    } else {
      console.log(`✅ Deleted ${deletedEmails?.length || 0} processed emails`);
    }
    
    // Delete all processing logs
    const { data: deletedLogs, error: logError } = await supabase
      .from('processing_logs')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000')
      .select();
    
    if (logError && logError.code !== 'PGRST116') {
      console.error('Error deleting logs:', logError);
    } else {
      console.log(`✅ Deleted ${deletedLogs?.length || 0} processing logs`);
    }
    
    console.log('\n✨ Database cleaned successfully!\n');
    
  } catch (error) {
    console.error('Error cleaning database:', error);
    throw error;
  }
}

async function fetchAndProcessCollageEmail() {
  console.log('📧 FETCHING EMAIL FROM AGENTMAIL');
  console.log('═'.repeat(60));
  
  try {
    // Fetch messages from AgentMail
    console.log('🔍 Looking for DD156 collage email...');
    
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
    
    // Find the collage email with DD156
    const collageEmail = messages.messages.find(msg => 
      msg.subject && msg.subject.toLowerCase().includes('collage')
    );
    
    if (!collageEmail) {
      console.log('❌ Could not find collage email');
      return null;
    }
    
    console.log(`\n✅ Found email: "${collageEmail.subject}"`);
    console.log(`   From: ${collageEmail.from}`);
    console.log(`   Thread ID: ${collageEmail.thread_id}`);
    console.log(`   Attachments: ${collageEmail.attachments?.length || 0}`);
    
    // Find DD156 attachment
    const dd156Attachment = collageEmail.attachments?.find(att => 
      att.filename && att.filename.includes('DD156')
    );
    
    if (!dd156Attachment) {
      console.log('❌ DD156 attachment not found');
      return null;
    }
    
    console.log(`\n📎 Found attachment: ${dd156Attachment.filename}`);
    console.log(`   Size: ${(dd156Attachment.size / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   Type: ${dd156Attachment.content_type}`);
    
    // Download the attachment
    console.log('\n📥 Downloading attachment...');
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
    
    // Prepare email data for processing
    const emailData = {
      from: collageEmail.from,
      subject: collageEmail.subject,
      body: collageEmail.plain_text || collageEmail.text || '',
      attachments: [{
        filename: dd156Attachment.filename,
        mimetype: dd156Attachment.content_type || 'application/pdf',
        buffer: buffer,
        size: buffer.length
      }],
      messageId: collageEmail.id,
      message_id: collageEmail.id
    };
    
    return { emailData, collageEmail };
    
  } catch (error) {
    console.error('Error fetching email:', error);
    throw error;
  }
}

async function processAndMonitor(emailData) {
  console.log('\n🤖 PROCESSING WITH MISTRAL OCR');
  console.log('═'.repeat(60));
  
  console.log('Configuration:');
  console.log(`   USE_MISTRAL_OCR: ${process.env.USE_MISTRAL_OCR}`);
  console.log(`   USE_ANTHROPIC_FOR_PDFS: ${process.env.USE_ANTHROPIC_FOR_PDFS}`);
  console.log(`   Provider: ${process.env.USE_MISTRAL_OCR === 'true' ? 'Mistral OCR' : 'Anthropic'}`);
  console.log('');
  
  const startTime = Date.now();
  
  // Process the email
  console.log('📤 Sending to email processor...\n');
  const result = await processIncomingEmail(
    emailData,
    AGENTMAIL_INBOX
  );
  
  console.log(`✅ Processing initiated`);
  console.log(`   Email ID: ${result.id}`);
  console.log(`   Initial Status: ${result.processing_status}`);
  
  // Monitor processing
  console.log('\n⏳ Monitoring processing progress...\n');
  
  let attempts = 0;
  const maxAttempts = 90; // 3 minutes max (2 second intervals)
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
      if (emailRecord.processing_status !== lastStatus) {
        console.log(`   Status changed: ${lastStatus || 'initial'} → ${emailRecord.processing_status}`);
        lastStatus = emailRecord.processing_status;
      }
      
      if (emailRecord.processing_status === 'completed') {
        finalResult = emailRecord;
        break;
      } else if (emailRecord.processing_status === 'failed') {
        console.log(`   ❌ Processing failed: ${emailRecord.error || 'Unknown error'}`);
        finalResult = emailRecord;
        break;
      }
    }
    
    attempts++;
    if (attempts % 10 === 0) {
      console.log(`   ... ${attempts * 2} seconds elapsed`);
    }
  }
  
  const processingTime = Date.now() - startTime;
  
  return { finalResult, processingTime };
}

async function displayResults(finalResult, processingTime) {
  console.log('\n' + '═'.repeat(60));
  console.log('📊 FINAL RESULTS');
  console.log('═'.repeat(60));
  
  if (!finalResult) {
    console.log('⏱️ Processing timed out after 3 minutes');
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
        .like('email_subject', `%${finalResult.email_subject.split(' - ')[0]}%`)
        .neq('id', finalResult.id)
        .eq('processing_status', 'completed')
        .order('created_at', { ascending: false });
      
      if (invoiceRecords && invoiceRecords.length > 0) {
        console.log(`\n📋 Successfully processed ${invoiceRecords.length} individual invoices:`);
        
        // Group by vendor for summary
        const vendorGroups = {};
        let totalAmount = 0;
        
        invoiceRecords.forEach(inv => {
          const invData = inv.extracted_data?.data || inv.extracted_data;
          const vendor = invData.vendor_name || invData.vendor || 'Unknown';
          
          if (!vendorGroups[vendor]) {
            vendorGroups[vendor] = {
              count: 0,
              invoices: [],
              total: 0
            };
          }
          
          vendorGroups[vendor].count++;
          vendorGroups[vendor].invoices.push(invData.invoice_number);
          
          const amount = parseFloat(invData.total_amount || invData.total || 0);
          vendorGroups[vendor].total += amount;
          totalAmount += amount;
        });
        
        console.log('\n   By Vendor:');
        Object.entries(vendorGroups).forEach(([vendor, info]) => {
          console.log(`\n   📦 ${vendor}`);
          console.log(`      Invoices: ${info.count}`);
          console.log(`      Numbers: ${info.invoices.join(', ')}`);
          console.log(`      Total: GBP ${info.total.toFixed(2)}`);
        });
        
        console.log(`\n   💰 Grand Total: GBP ${totalAmount.toFixed(2)}`);
        
        // Check custom fields
        const firstInvoice = invoiceRecords[0];
        const customFields = firstInvoice.extracted_data?.data?.custom_fields;
        if (customFields && Object.keys(customFields).length > 0) {
          console.log('\n   🏷️ Custom Fields Extracted:');
          Object.entries(customFields).forEach(([key, value]) => {
            console.log(`      ${key}: ${value}`);
          });
        }
      }
    } else if (data && data.invoice_number) {
      // Single invoice
      console.log(`\n💼 SINGLE INVOICE EXTRACTED:`);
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
    
    // Show processing method
    if (finalResult.extracted_data.model) {
      console.log(`\n🤖 Processing Method:`);
      console.log(`   Model: ${finalResult.extracted_data.model}`);
      console.log(`   Method: ${finalResult.extracted_data.method || 'standard'}`);
    }
  }
}

async function runCompleteTest() {
  console.log('🚀 COMPLETE MISTRAL OCR TEST - CLEAN START');
  console.log('═'.repeat(60));
  console.log('This test will:');
  console.log('1. Clean all data from database');
  console.log('2. Fetch DD156 email from AgentMail');
  console.log('3. Process with Mistral OCR');
  console.log('4. Extract all 24 invoices');
  console.log('5. Display results\n');
  
  try {
    // Step 1: Clean database
    await cleanDatabase();
    
    // Step 2: Fetch email from AgentMail
    const emailInfo = await fetchAndProcessCollageEmail();
    
    if (!emailInfo) {
      console.log('❌ Could not fetch email from AgentMail');
      return;
    }
    
    // Step 3: Process with Mistral OCR
    const { finalResult, processingTime } = await processAndMonitor(emailInfo.emailData);
    
    // Step 4: Display results
    await displayResults(finalResult, processingTime);
    
    console.log('\n' + '═'.repeat(60));
    console.log('✨ TEST COMPLETE!');
    console.log('═'.repeat(60));
    console.log('\n📱 View in Dashboard:');
    console.log('   Main App: http://localhost:5173/dashboard');
    console.log('   Test Dashboard: http://localhost:8080/test-dashboard.html');
    console.log('\n💡 Remember: Dashboard defaults to "Last 3 Months" view');
    console.log('   Most invoices are dated July 2025');
    
  } catch (error) {
    console.error('\n❌ Test Error:', error.message);
    console.error(error.stack);
  } finally {
    process.exit(0);
  }
}

// Run the complete test
console.log('Starting complete Mistral OCR test...\n');
runCompleteTest().catch(console.error);