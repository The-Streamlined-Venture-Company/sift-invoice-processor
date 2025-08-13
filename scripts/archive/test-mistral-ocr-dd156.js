/**
 * Test Mistral OCR API with DD156 PDF (all pages)
 */

import dotenv from 'dotenv';
import fetch from 'node-fetch';
import fs from 'fs/promises';
import { 
  processWithMistralOCR,
  compareOCRWithVision 
} from '../src/services/mistralOCRService.js';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const AGENTMAIL_INBOX = process.env.AGENTMAIL_INBOX || 'siftmail@agentmail.to';

async function fetchDD156FromAgentMail() {
  console.log('🔍 Fetching DD156 PDF from AgentMail...');
  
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
  
  const collageEmail = messages.messages.find(msg => 
    msg.subject && msg.subject.toLowerCase().includes('collage')
  );
  
  if (!collageEmail) {
    console.log('❌ Could not find collage email');
    return null;
  }
  
  console.log(`✅ Found: "${collageEmail.subject}"`);
  
  const dd156Attachment = collageEmail.attachments?.find(att => 
    att.filename && att.filename.includes('DD156')
  );
  
  if (!dd156Attachment) {
    console.log('❌ DD156 attachment not found');
    return null;
  }
  
  console.log(`📎 Attachment: ${dd156Attachment.filename} (${(dd156Attachment.size / 1024 / 1024).toFixed(2)} MB)`);
  
  const attachmentUrl = `https://api.agentmail.to/v0/inboxes/${AGENTMAIL_INBOX}/threads/${collageEmail.thread_id}/attachments/${dd156Attachment.attachment_id}`;
  
  console.log('📥 Downloading...');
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
  
  const localPath = './DD156_Part_1.pdf';
  await fs.writeFile(localPath, buffer);
  console.log(`💾 Saved to ${localPath}`);
  
  return {
    buffer,
    filename: dd156Attachment.filename,
    localPath
  };
}

async function testOCRWithDD156() {
  console.log('🚀 Testing Mistral OCR with DD156 PDF (ALL PAGES)');
  console.log('═'.repeat(60));
  
  try {
    // Fetch DD156
    const pdfData = await fetchDD156FromAgentMail();
    
    if (!pdfData) {
      console.log('❌ Could not retrieve DD156 PDF');
      return;
    }
    
    console.log('\n' + '═'.repeat(60));
    console.log('📊 PROCESSING WITH MISTRAL OCR API');
    console.log('═'.repeat(60));
    console.log('   Model: mistral-ocr-latest');
    console.log('   Capability: Process up to 1000 pages');
    console.log('   Note: This will process ALL pages in the document\n');
    
    const startTime = Date.now();
    
    // Process with OCR
    const ocrResult = await processWithMistralOCR(pdfData.buffer, pdfData.filename, {
      customFields: [
        { name: 'Country', description: 'Country of origin' },
        { name: 'VAT Number', description: 'VAT registration number' }
      ],
      fallbackToVision: false
    });
    
    const totalTime = Date.now() - startTime;
    
    // Display results
    console.log('\n' + '═'.repeat(60));
    console.log('📊 MISTRAL OCR RESULTS');
    console.log('═'.repeat(60));
    
    console.log(`\n📈 Performance:`);
    console.log(`   Status: ${ocrResult.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`   Total Time: ${(totalTime / 1000).toFixed(1)} seconds`);
    console.log(`   Processing Time: ${(ocrResult.processingTime / 1000).toFixed(1)} seconds`);
    console.log(`   Pages Processed: ${ocrResult.pageCount || 'All pages'}`);
    console.log(`   Model: ${ocrResult.model}`);
    console.log(`   Method: ${ocrResult.method}`);
    
    if (ocrResult.rawText) {
      console.log(`\n📄 Extracted Text:`);
      console.log(`   Total characters: ${ocrResult.rawText.length}`);
      console.log(`   First 200 chars: ${ocrResult.rawText.substring(0, 200)}...`);
    }
    
    if (ocrResult.invoices && ocrResult.invoices.length > 0) {
      console.log(`\n💼 INVOICES DETECTED: ${ocrResult.invoices.length}`);
      console.log('─'.repeat(60));
      
      ocrResult.invoices.forEach((invoice, index) => {
        console.log(`\n📋 Invoice ${index + 1}:`);
        console.log(`   Invoice #: ${invoice.invoice_number || 'Not found'}`);
        console.log(`   Date: ${invoice.invoice_date || 'Not found'}`);
        console.log(`   Due Date: ${invoice.due_date || 'Not found'}`);
        console.log(`   Vendor: ${invoice.vendor_name || 'Not found'}`);
        
        if (invoice.vendor_address) {
          console.log(`   Vendor Address: ${invoice.vendor_address}`);
        }
        
        console.log(`   Customer: ${invoice.customer_name || 'Not found'}`);
        console.log(`   Currency: ${invoice.currency || 'Not detected'}`);
        console.log(`   Subtotal: ${invoice.subtotal || 'N/A'}`);
        console.log(`   Tax: ${invoice.tax_amount || 'N/A'} (${invoice.tax_rate || 'N/A'}%)`);
        console.log(`   Total: ${invoice.total_amount || 'Not found'}`);
        
        if (invoice.line_items && invoice.line_items.length > 0) {
          console.log(`   Line Items: ${invoice.line_items.length} items`);
          invoice.line_items.slice(0, 3).forEach((item, i) => {
            console.log(`     ${i+1}. ${item.description || 'Item'} - ${item.total || 'N/A'}`);
          });
          if (invoice.line_items.length > 3) {
            console.log(`     ... and ${invoice.line_items.length - 3} more`);
          }
        }
        
        if (invoice.custom_fields && Object.keys(invoice.custom_fields).length > 0) {
          console.log(`   Custom Fields:`);
          Object.entries(invoice.custom_fields).forEach(([key, value]) => {
            console.log(`     ${key}: ${value}`);
          });
        }
      });
    } else {
      console.log('\n⚠️ No invoices detected');
      if (ocrResult.error) {
        console.log(`   Error: ${ocrResult.error}`);
      }
    }
    
    // Save results
    const resultsPath = './DD156_ocr_full_results.json';
    await fs.writeFile(resultsPath, JSON.stringify(ocrResult, null, 2));
    console.log(`\n💾 Full results saved to: ${resultsPath}`);
    
    // Comparison
    console.log('\n' + '═'.repeat(60));
    console.log('📊 COMPARISON WITH OTHER METHODS');
    console.log('═'.repeat(60));
    
    console.log('\nAnthropic Claude (Original):');
    console.log('   Status: ❌ Failed');
    console.log('   Confidence: 15%');
    console.log('   Invoices: 0');
    console.log('   Pages: All attempted');
    
    console.log('\nMistral Pixtral Vision:');
    console.log('   Status: ✅ Success');
    console.log('   Confidence: 95%');
    console.log('   Invoices: 2');
    console.log('   Pages: 4 (limited by API)');
    
    console.log('\nMistral OCR:');
    console.log(`   Status: ${ocrResult.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`   Invoices: ${ocrResult.invoices?.length || 0}`);
    console.log(`   Pages: ${ocrResult.pageCount || 'All'}`);
    
    if (ocrResult.success && ocrResult.invoices?.length > 2) {
      console.log('\n🎉 OCR found MORE invoices than vision model!');
      console.log('   This is expected since OCR processes ALL pages.');
    }
    
    // Optional: Compare both methods
    if (process.argv.includes('--compare')) {
      console.log('\n' + '═'.repeat(60));
      console.log('📊 RUNNING SIDE-BY-SIDE COMPARISON');
      console.log('═'.repeat(60));
      
      const comparison = await compareOCRWithVision(pdfData.buffer, pdfData.filename);
      
      // Save comparison
      const comparisonPath = './DD156_comparison_results.json';
      await fs.writeFile(comparisonPath, JSON.stringify(comparison, null, 2));
      console.log(`\n💾 Comparison saved to: ${comparisonPath}`);
    }
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error.stack);
  }
}

// Run the test
console.log('Starting Mistral OCR test...');
console.log('Add --compare flag to also run vision comparison\n');
testOCRWithDD156().catch(console.error);