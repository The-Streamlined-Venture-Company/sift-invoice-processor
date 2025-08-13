#!/usr/bin/env node

/**
 * Test script for multi-invoice PDF detection
 * Creates a mock webhook with a PDF containing multiple invoices
 */

import fetch from 'node-fetch';
import { readFileSync } from 'fs';

async function testMultiInvoicePDF() {
  console.log('🧪 Testing Multi-Invoice PDF Detection\n');
  console.log('=' .repeat(50) + '\n');
  
  // Create a simple test PDF buffer (this would normally be a real multi-invoice PDF)
  // For testing, we'll create a minimal PDF structure
  const pdfHeader = Buffer.from('%PDF-1.4\n');
  const pdfContent = Buffer.from(`
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
4 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
`);
  const pdfEnd = Buffer.from('%%EOF');
  
  const testPdfBuffer = Buffer.concat([
    pdfHeader,
    Buffer.from('% Page 1: Invoice #12345 from Vendor A\n'),
    Buffer.from('% Total: $500\n'),
    Buffer.from('% Page 2: Invoice #67890 from Vendor B\n'),
    Buffer.from('% Total: $750\n'),
    pdfContent,
    pdfEnd
  ]);
  
  console.log('📄 Created test PDF simulating multiple invoices');
  console.log('   - Invoice #12345 from Vendor A ($500)');
  console.log('   - Invoice #67890 from Vendor B ($750)\n');
  
  // Create webhook payload
  const webhookPayload = {
    event: 'message.received',
    data: {
      id: 'test-multi-' + Date.now(),
      thread_id: 'test-thread-multi',
      message_id: 'test-multi-' + Date.now(),
      from: 'zee@thevinylfactory.com',
      to: 'siftmail@agentmail.to',
      subject: 'Combined Monthly Invoices',
      text: 'Please find attached the combined invoices for this month.',
      html: '<p>Please find attached the combined invoices for this month.</p>',
      received_at: new Date().toISOString(),
      attachments: [
        {
          attachment_id: 'multi-test-' + Date.now(),
          filename: 'combined-invoices.pdf',
          content_type: 'application/pdf',
          size: testPdfBuffer.length,
          inline: false,
          content: testPdfBuffer.toString('base64')
        }
      ]
    }
  };
  
  console.log('📧 Sending test webhook with multi-invoice PDF...\n');
  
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
      console.log('\n💡 Check server logs to see if multiple invoices were detected');
      console.log('   Look for: "Found X invoices in single PDF"');
    } else {
      console.error('❌ Webhook failed:', response.status);
      console.error('Response:', result);
    }
  } catch (error) {
    console.error('❌ Error sending webhook:', error.message);
    console.log('\n💡 Make sure your server is running: npm run server:dev');
  }
}

// Direct test of Anthropic service
async function testAnthropicDirectly() {
  console.log('\n🔬 Testing Anthropic service directly...\n');
  
  try {
    const { extractInvoiceFromPDF } = await import('../src/services/anthropicService.js');
    
    // Create a more realistic test PDF content
    const testPdf = Buffer.from(`%PDF-1.4
Invoice #12345
Date: 2025-08-10
Vendor: Company A
Total: $500.00

--- Page Break ---

Invoice #67890  
Date: 2025-08-11
Vendor: Company B
Total: $750.00
%%EOF`);
    
    console.log('📄 Testing with simulated multi-invoice PDF');
    
    const result = await extractInvoiceFromPDF(testPdf, {
      checkMultipleInvoices: true
    });
    
    if (result.multiple_invoices) {
      console.log(`\n✅ Successfully detected ${result.invoice_count} invoices!`);
      console.log('Invoices found:');
      result.invoices.forEach((inv, i) => {
        console.log(`  ${i+1}. ${inv.data.vendor} - Invoice #${inv.data.invoice_number} - ${inv.data.total}`);
      });
    } else {
      console.log('\n⚠️ Only detected single invoice');
      console.log('Data:', result.data);
    }
  } catch (error) {
    console.error('❌ Direct test failed:', error.message);
  }
}

// Main
async function main() {
  const mode = process.argv[2];
  
  if (mode === 'direct') {
    await testAnthropicDirectly();
  } else if (mode === 'webhook') {
    await testMultiInvoicePDF();
  } else {
    console.log('🎯 Multi-Invoice PDF Testing\n');
    console.log('Usage:');
    console.log('  node scripts/test-multi-invoice-pdf.js webhook  - Test via webhook');
    console.log('  node scripts/test-multi-invoice-pdf.js direct   - Test Anthropic directly\n');
    
    // Run webhook test by default
    await testMultiInvoicePDF();
  }
}

main().catch(console.error);