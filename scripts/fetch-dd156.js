import fetch from 'node-fetch';
import fs from 'fs/promises';
import dotenv from 'dotenv';
import { processWithMistralOCR } from '../src/services/mistralOCRService.js';
import { fetchAttachment } from '../src/services/agentmailService.js';

dotenv.config();

const INBOX_ID = 'siftmail@agentmail.to';

async function downloadFromAgentMail() {
  console.log('Fetching threads from AgentMail...');
  
  const response = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads`, {
    headers: {
      'Authorization': `Bearer ${process.env.AGENTMAIL_API_KEY}`,
      'Accept': 'application/json'
    }
  });
  
  const data = await response.json();
  const threads = data.threads || [];
  console.log(`Found ${threads.length} threads`);
  
  // Find the DD156 Part 6 thread
  const targetThread = threads.find(t => 
    t.subject?.includes('DD156') || 
    (t.subject?.includes('Sample Monthly Drawdown') && t.subject?.includes('Email 4 of 6'))
  );
  
  if (!targetThread) {
    console.log('Thread not found');
    console.log('Available subjects:');
    threads.slice(0, 10).forEach(t => console.log(' -', t.subject));
    return;
  }
  
  console.log('Found thread:', targetThread.subject);
  console.log('Thread ID:', targetThread.thread_id);
  
  // Get full thread with messages
  const fullThreadResponse = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads/${targetThread.thread_id}`, {
    headers: {
      'Authorization': `Bearer ${process.env.AGENTMAIL_API_KEY}`,
      'Accept': 'application/json'
    }
  });
  
  const fullThread = await fullThreadResponse.json();
  
  // Get the first message with attachments
  const messageWithAttachment = fullThread.messages?.find(m => m.attachments?.length > 0);
  
  if (messageWithAttachment && messageWithAttachment.attachments?.length > 0) {
    const attachment = messageWithAttachment.attachments[0];
    console.log('Found attachment:', attachment.filename, '(' + (attachment.size / 1024 / 1024).toFixed(2) + ' MB)');
    console.log('Attachment ID:', attachment.attachment_id);
    
    // Use the fetchAttachment function from agentmailService
    console.log('Downloading attachment...');
    const attachmentData = await fetchAttachment(
      INBOX_ID,
      targetThread.thread_id,
      attachment.attachment_id
    );
    
    const buffer = attachmentData.buffer;
    
    // Save it locally
    await fs.writeFile('DD156_Part_6.pdf', buffer);
    console.log('Saved as DD156_Part_6.pdf (' + (buffer.length / 1024 / 1024).toFixed(2) + ' MB)');
    
    // Now test with Mistral
    console.log('\n=== Testing with Mistral OCR ===');
    
    const result = await processWithMistralOCR(buffer, 'DD156_Part_6.pdf');
    
    console.log('\nResult summary:');
    console.log('Success:', result.success);
    console.log('Invoices found:', result.invoices?.length || 0);
    
    if (result.invoices && result.invoices.length > 0) {
      console.log('\nInvoice details:');
      result.invoices.forEach((inv, i) => {
        console.log(`\nInvoice ${i + 1}:`);
        console.log('  Vendor:', inv.vendor_name || inv.vendor || 'MISSING');
        console.log('  Invoice #:', inv.invoice_number || 'MISSING');
        console.log('  Total:', inv.total_amount || inv.total || 'MISSING');
        console.log('  Date:', inv.invoice_date || 'MISSING');
      });
    } else {
      console.log('\n❌ No invoices found!');
      console.log('Raw text length:', result.rawText?.length || 0);
      
      // Save raw text to examine
      if (result.rawText) {
        await fs.writeFile('DD156_Part_6_raw_text.txt', result.rawText);
        console.log('Raw OCR text saved to DD156_Part_6_raw_text.txt');
        
        // Show first 2000 chars
        console.log('\nFirst 2000 chars of OCR text:');
        console.log(result.rawText.substring(0, 2000));
        
        // Look for invoice-like patterns
        const hasInvoiceWord = result.rawText.toLowerCase().includes('invoice');
        const hasPaymentWord = result.rawText.toLowerCase().includes('payment');
        const hasCertificateWord = result.rawText.toLowerCase().includes('certificate');
        const hasAmountPattern = /£[\d,]+\.\d{2}/.test(result.rawText) || /\$[\d,]+\.\d{2}/.test(result.rawText);
        
        console.log('\nText analysis:');
        console.log('  Contains "invoice":', hasInvoiceWord);
        console.log('  Contains "payment":', hasPaymentWord);
        console.log('  Contains "certificate":', hasCertificateWord);
        console.log('  Contains currency amounts:', hasAmountPattern);
        
        // Check if it might be payment certificates instead of invoices
        if (hasCertificateWord && hasPaymentWord) {
          console.log('\n💡 This appears to be a payment certificate document, not an invoice.');
          console.log('   Payment certificates are different from invoices - they approve payments for work done.');
        }
      }
    }
    
    // Save full results
    await fs.writeFile('DD156_Part_6_results.json', JSON.stringify(result, null, 2));
    console.log('\nFull results saved to DD156_Part_6_results.json');
  } else {
    console.log('No attachments found in thread messages');
  }
}

downloadFromAgentMail().catch(console.error);