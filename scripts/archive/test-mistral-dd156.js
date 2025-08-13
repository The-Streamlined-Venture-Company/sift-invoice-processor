/**
 * Retrieve DD156 from AgentMail and test with Mistral
 */

import dotenv from 'dotenv';
import fetch from 'node-fetch';
import fs from 'fs/promises';
import { processWithMistral } from '../src/services/mistralService.js';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const AGENTMAIL_INBOX = process.env.AGENTMAIL_INBOX || 'siftmail@agentmail.to';

async function fetchDD156FromAgentMail() {
  console.log('🔍 Searching for DD156 PDF in AgentMail...');
  
  // Search for the email with collage 3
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
  
  // Find the collage 3 email
  const collageEmail = messages.messages.find(msg => 
    msg.subject && msg.subject.toLowerCase().includes('collage')
  );
  
  if (!collageEmail) {
    console.log('❌ Could not find collage email');
    return null;
  }
  
  console.log(`✅ Found email: "${collageEmail.subject}"`);
  console.log(`   Thread ID: ${collageEmail.thread_id}`);
  console.log(`   Attachments: ${collageEmail.attachments?.length || 0}`);
  
  // Find the DD156 attachment
  const dd156Attachment = collageEmail.attachments?.find(att => 
    att.filename && att.filename.includes('DD156')
  );
  
  if (!dd156Attachment) {
    console.log('❌ Could not find DD156 attachment');
    console.log('Available attachments:', collageEmail.attachments?.map(a => a.filename));
    return null;
  }
  
  console.log(`📎 Found attachment: ${dd156Attachment.filename}`);
  console.log(`   Size: ${(dd156Attachment.size / 1024 / 1024).toFixed(2)} MB`);
  console.log(`   ID: ${dd156Attachment.attachment_id}`);
  
  // Fetch the attachment
  const attachmentUrl = `https://api.agentmail.to/v0/inboxes/${AGENTMAIL_INBOX}/threads/${collageEmail.thread_id}/attachments/${dd156Attachment.attachment_id}`;
  
  console.log('📥 Downloading attachment...');
  const attachmentResponse = await fetch(attachmentUrl, {
    headers: {
      'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
    }
  });
  
  if (!attachmentResponse.ok) {
    throw new Error(`Failed to fetch attachment: ${attachmentResponse.status}`);
  }
  
  // AgentMail returns a redirect to S3
  const finalUrl = attachmentResponse.url;
  console.log('   Fetching from S3...');
  
  const s3Response = await fetch(finalUrl);
  if (!s3Response.ok) {
    throw new Error(`Failed to fetch from S3: ${s3Response.status}`);
  }
  
  const buffer = Buffer.from(await s3Response.arrayBuffer());
  console.log(`✅ Downloaded ${(buffer.length / 1024 / 1024).toFixed(2)} MB`);
  
  // Save locally for testing
  const localPath = './DD156_Part_1.pdf';
  await fs.writeFile(localPath, buffer);
  console.log(`💾 Saved to ${localPath}`);
  
  return {
    buffer,
    filename: dd156Attachment.filename,
    localPath
  };
}

async function testMistralWithDD156() {
  console.log('🚀 Testing Mistral with DD156 PDF');
  console.log('═'.repeat(50));
  
  try {
    // Step 1: Fetch DD156 from AgentMail
    const pdfData = await fetchDD156FromAgentMail();
    
    if (!pdfData) {
      console.log('❌ Could not retrieve DD156 PDF');
      return;
    }
    
    // Step 2: Process with Mistral
    console.log('\n📊 Processing with Mistral...');
    console.log('   Model: pixtral-large-latest');
    console.log('   Note: Large PDFs may take 1-2 minutes to process');
    console.log('   Processing first 8 pages (Mistral API limit)...\n');
    
    const startTime = Date.now();
    
    const result = await processWithMistral(pdfData.buffer, pdfData.filename, {
      customFields: [
        {
          name: 'Country',
          description: 'The country where the invoice originates',
          type: 'text'
        }
      ]
    });
    
    const processingTime = Date.now() - startTime;
    
    console.log('\n' + '═'.repeat(50));
    console.log('📊 MISTRAL PROCESSING RESULTS');
    console.log('═'.repeat(50));
    
    console.log(`\n📈 Performance:`);
    console.log(`   Success: ${result.success ? '✅' : '❌'}`);
    console.log(`   Processing Time: ${(processingTime / 1000).toFixed(1)} seconds`);
    console.log(`   Pages Analyzed: ${result.pageCount || 'N/A'}`);
    
    if (result.confidence) {
      console.log(`\n🎯 Confidence:`);
      console.log(`   Score: ${result.confidence}%`);
      console.log(`   Explanation: ${result.confidence_explanation}`);
    }
    
    if (result.invoices && result.invoices.length > 0) {
      console.log(`\n📄 INVOICES DETECTED: ${result.invoices.length}`);
      console.log('─'.repeat(50));
      
      result.invoices.forEach((invoice, index) => {
        console.log(`\n📋 Invoice ${index + 1}:`);
        console.log(`   Invoice #: ${invoice.invoice_number || 'Not found'}`);
        console.log(`   Date: ${invoice.invoice_date || 'Not found'}`);
        console.log(`   Due Date: ${invoice.due_date || 'Not found'}`);
        console.log(`   Vendor: ${invoice.vendor_name || 'Not found'}`);
        console.log(`   Customer: ${invoice.customer_name || 'Not found'}`);
        console.log(`   Currency: ${invoice.currency || 'Not detected'}`);
        console.log(`   Total: ${invoice.total_amount || 'Not found'}`);
        
        if (invoice.line_items && invoice.line_items.length > 0) {
          console.log(`   Line Items: ${invoice.line_items.length} items`);
          // Show first 3 line items
          invoice.line_items.slice(0, 3).forEach((item, i) => {
            console.log(`     ${i+1}. ${item.description || 'Item'} - ${item.total || item.unit_price || 'N/A'}`);
          });
          if (invoice.line_items.length > 3) {
            console.log(`     ... and ${invoice.line_items.length - 3} more items`);
          }
        }
        
        if (invoice.custom_fields && Object.keys(invoice.custom_fields).length > 0) {
          console.log(`   Custom Fields:`);
          Object.entries(invoice.custom_fields).forEach(([key, value]) => {
            console.log(`     ${key}: ${value}`);
          });
        }
        
        if (invoice.page_numbers) {
          console.log(`   Pages: ${invoice.page_numbers.join(', ')}`);
        }
      });
    } else {
      console.log('\n⚠️ No invoices detected in the document');
      if (result.error) {
        console.log(`   Error: ${result.error}`);
      }
    }
    
    if (result.tokenUsage) {
      console.log(`\n💰 API Usage:`);
      console.log(`   Input Tokens: ${result.tokenUsage.prompt_tokens?.toLocaleString() || 'N/A'}`);
      console.log(`   Output Tokens: ${result.tokenUsage.completion_tokens?.toLocaleString() || 'N/A'}`);
      console.log(`   Total Tokens: ${result.tokenUsage.total_tokens?.toLocaleString() || 'N/A'}`);
    }
    
    // Save detailed results
    const resultsPath = './DD156_mistral_results.json';
    await fs.writeFile(resultsPath, JSON.stringify(result, null, 2));
    console.log(`\n💾 Full results saved to: ${resultsPath}`);
    
    // Compare with original Anthropic failure
    console.log('\n' + '═'.repeat(50));
    console.log('📊 COMPARISON WITH ORIGINAL PROCESSING');
    console.log('═'.repeat(50));
    console.log('\nOriginal (Anthropic):');
    console.log('   Status: ❌ Failed');
    console.log('   Confidence: 15%');
    console.log('   Invoices: 0');
    console.log('   Error: Critical fields missing (date, currency)');
    
    console.log('\nMistral (Pixtral):');
    console.log(`   Status: ${result.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`   Confidence: ${result.confidence || 'N/A'}%`);
    console.log(`   Invoices: ${result.invoices?.length || 0}`);
    
    if (result.success && result.invoices?.length > 0) {
      console.log('\n🎉 Mistral successfully processed the document that Anthropic failed on!');
    }
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error.stack);
  }
}

// Run the test
testMistralWithDD156().catch(console.error);