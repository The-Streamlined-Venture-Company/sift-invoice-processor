#!/usr/bin/env node

/**
 * Test ZIP file processing
 * Creates a test ZIP with PDFs and sends it via webhook
 */

import AdmZip from 'adm-zip';
import fetch from 'node-fetch';
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

async function createTestZip() {
  console.log('📦 Creating test ZIP file...\n');
  
  const zip = new AdmZip();
  
  // Create some test PDF content (minimal valid PDF)
  const pdfHeader = Buffer.from('%PDF-1.4\n');
  const pdfContent = Buffer.from('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const pdfEnd = Buffer.from('%%EOF');
  
  // Create test PDF 1
  const pdf1 = Buffer.concat([
    pdfHeader,
    Buffer.from('% Invoice 12345\n'),
    pdfContent,
    pdfEnd
  ]);
  
  // Create test PDF 2
  const pdf2 = Buffer.concat([
    pdfHeader,
    Buffer.from('% Invoice 67890\n'),
    pdfContent,
    pdfEnd
  ]);
  
  // Add files to ZIP
  zip.addFile('invoice_12345.pdf', pdf1);
  zip.addFile('invoice_67890.pdf', pdf2);
  zip.addFile('readme.txt', Buffer.from('These are test invoices'));
  
  // Add a nested folder with another PDF
  zip.addFile('documents/invoice_11111.pdf', pdf1);
  
  // Add some files that should be ignored
  zip.addFile('.DS_Store', Buffer.from('ignore'));
  zip.addFile('__MACOSX/._invoice.pdf', Buffer.from('ignore'));
  
  const zipBuffer = zip.toBuffer();
  console.log(`✅ Created ZIP with ${zip.getEntries().length} entries`);
  console.log(`   Size: ${zipBuffer.length} bytes\n`);
  
  return zipBuffer;
}

async function sendTestWebhook(zipBuffer) {
  console.log('📧 Sending test webhook with ZIP attachment...\n');
  
  const webhookPayload = {
    event: 'message.received',
    data: {
      id: 'test-zip-' + Date.now(),
      thread_id: 'test-thread-zip',
      message_id: 'test-zip-' + Date.now(),
      from: 'zee@thevinylfactory.com',
      to: 'siftmail@agentmail.to',
      subject: 'Test Invoices in ZIP file',
      text: 'Please find attached invoices in a ZIP file.',
      html: '<p>Please find attached invoices in a ZIP file.</p>',
      received_at: new Date().toISOString(),
      attachments: [
        {
          attachment_id: 'zip-test-' + Date.now(),
          filename: 'invoices.zip',
          content_type: 'application/zip',
          size: zipBuffer.length,
          inline: false,
          content: zipBuffer.toString('base64')
        }
      ]
    }
  };
  
  try {
    const response = await fetch('http://localhost:3001/webhook/agentmail', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-AgentMail-Signature': process.env.AGENTMAIL_WEBHOOK_SECRET || 'whsec_/W2YOtkyXm43AwiHmIBdtvAmxMC4SgpP'
      },
      body: JSON.stringify(webhookPayload)
    });
    
    const result = await response.text();
    
    if (response.ok) {
      console.log('✅ Webhook sent successfully!');
      console.log('Response:', result);
    } else {
      console.error('❌ Webhook failed:', response.status);
      console.error('Response:', result);
    }
  } catch (error) {
    console.error('❌ Error sending webhook:', error.message);
    console.log('\n💡 Make sure your server is running: npm run server:dev');
  }
}

async function testZipExtraction() {
  // Test the extraction utility directly
  console.log('🧪 Testing ZIP extraction utility...\n');
  
  try {
    const { extractInvoiceFiles, getZipInfo } = await import('../src/utils/zipHandler.js');
    
    const zipBuffer = await createTestZip();
    
    // Get ZIP info
    const info = getZipInfo(zipBuffer);
    console.log('ZIP Info:', info);
    
    // Extract files
    const extracted = extractInvoiceFiles(zipBuffer, 'test.zip');
    console.log(`\n✅ Extracted ${extracted.length} files:`);
    extracted.forEach(file => {
      console.log(`   - ${file.filename} (${file.contentType}, ${file.size} bytes)`);
    });
    
  } catch (error) {
    console.error('❌ Extraction test failed:', error);
  }
}

// Main
async function main() {
  console.log('🎯 ZIP File Processing Test\n');
  console.log('='.repeat(50) + '\n');
  
  const command = process.argv[2];
  
  if (command === 'extract') {
    // Test extraction only
    await testZipExtraction();
  } else if (command === 'webhook') {
    // Test via webhook
    const zipBuffer = await createTestZip();
    await sendTestWebhook(zipBuffer);
  } else {
    // Run both tests
    await testZipExtraction();
    console.log('\n' + '='.repeat(50) + '\n');
    const zipBuffer = await createTestZip();
    await sendTestWebhook(zipBuffer);
  }
  
  console.log('\n✨ Test complete!');
}

main().catch(console.error);