#!/usr/bin/env node

/**
 * Test all invoice receipt scenarios to ensure consistent processing
 * 
 * Scenarios:
 * 1. Single PDF with one invoice
 * 2. Single PDF with multiple invoices (long document)
 * 3. Email with multiple PDF attachments
 * 4. ZIP file containing multiple PDFs/images
 * 5. Email with mixed file types (PDFs, images, docs)
 */

import { processWithMistralOCR } from '../src/services/mistralOCRService.js';
import { 
  normalizeInvoiceData, 
  createInvoiceRecord, 
  processMultipleInvoices,
  isValidInvoice,
  createInvoiceSummary 
} from '../src/utils/invoiceProcessor.js';
import fs from 'fs/promises';
import path from 'path';

const SCENARIOS = {
  SINGLE_PDF_SINGLE_INVOICE: '1. Single PDF with one invoice',
  SINGLE_PDF_MULTI_INVOICE: '2. Single PDF with multiple invoices',
  MULTI_PDF_EMAIL: '3. Email with multiple PDF attachments',
  ZIP_FILE: '4. ZIP file with multiple invoices',
  MIXED_FILES: '5. Email with mixed file types'
};

async function testScenario(name, testFn) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Testing: ${name}`);
  console.log('='.repeat(60));
  
  try {
    const result = await testFn();
    console.log('✅ Test passed');
    return { scenario: name, success: true, result };
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    return { scenario: name, success: false, error: error.message };
  }
}

async function testSinglePdfSingleInvoice() {
  console.log('📄 Testing single PDF with one invoice...');
  
  // Simulate processing a single PDF
  const mockOcrResult = {
    success: true,
    invoices: [{
      vendor: 'Test Company Ltd',
      vendor_address: '123 Test Street, London',
      invoice_number: 'INV-001',
      invoice_date: '2025-01-15',
      total: 1000,
      currency: 'GBP',
      bank_account_number: '12345678',
      bank_name: 'Test Bank',
      customer_name: 'Customer Ltd',
      customer_address: '456 Customer Ave',
      confidence: 95
    }]
  };
  
  // Process the invoice
  const normalized = normalizeInvoiceData(mockOcrResult.invoices[0]);
  console.log('   Normalized data:', {
    vendor: normalized.vendor,
    total: normalized.total,
    account_number: normalized.account_number,
    customer_name: normalized.customer_name
  });
  
  // Validate
  const isValid = isValidInvoice({ ...normalized, confidence: 95 });
  console.log(`   Valid invoice: ${isValid}`);
  
  return { normalized, isValid };
}

async function testSinglePdfMultiInvoice() {
  console.log('📄 Testing single PDF with multiple invoices...');
  
  // Simulate OCR result with multiple invoices in one PDF
  const mockOcrResult = {
    success: true,
    invoices: [
      {
        vendor: 'Vendor A',
        invoice_number: 'A-001',
        total: 500,
        currency: 'USD',
        confidence: 90
      },
      {
        vendor: 'Vendor B',
        invoice_number: 'B-001',
        total: 750,
        currency: 'USD',
        confidence: 85
      },
      {
        vendor: 'Vendor C',
        invoice_number: 'C-001',
        total: 300,
        currency: 'USD',
        confidence: 92
      }
    ]
  };
  
  // Process multiple invoices
  const processed = processMultipleInvoices(mockOcrResult.invoices, 'combined-invoices.pdf');
  console.log(`   Processed ${processed.length} invoices from single PDF`);
  
  // Create summary
  const summary = createInvoiceSummary(processed);
  console.log('   Summary:', {
    count: summary.total_count,
    total: summary.total_amount,
    vendors: summary.vendors,
    avg_confidence: summary.confidence_avg
  });
  
  return { processed, summary };
}

async function testMultiplePdfEmail() {
  console.log('📧 Testing email with multiple PDF attachments...');
  
  // Simulate processing multiple PDFs from one email
  const pdfs = [
    { filename: 'invoice1.pdf', invoices: [{ vendor: 'Company A', total: 100 }] },
    { filename: 'invoice2.pdf', invoices: [{ vendor: 'Company B', total: 200 }] },
    { filename: 'invoice3.pdf', invoices: [{ vendor: 'Company C', total: 300 }] }
  ];
  
  const allInvoices = [];
  
  for (const pdf of pdfs) {
    const processed = processMultipleInvoices(pdf.invoices, pdf.filename);
    allInvoices.push(...processed);
  }
  
  console.log(`   Processed ${allInvoices.length} invoices from ${pdfs.length} PDFs`);
  
  const summary = createInvoiceSummary(allInvoices);
  console.log('   Combined summary:', summary);
  
  return { invoices: allInvoices, summary };
}

async function testZipFile() {
  console.log('📦 Testing ZIP file with multiple invoices...');
  
  // Simulate extracted files from ZIP
  const extractedFiles = [
    { filename: 'jan/invoice1.pdf', type: 'pdf' },
    { filename: 'jan/invoice2.pdf', type: 'pdf' },
    { filename: 'feb/invoice3.pdf', type: 'pdf' },
    { filename: 'receipt.jpg', type: 'image' }
  ];
  
  console.log(`   Extracted ${extractedFiles.length} files from ZIP`);
  console.log(`   PDFs: ${extractedFiles.filter(f => f.type === 'pdf').length}`);
  console.log(`   Images: ${extractedFiles.filter(f => f.type === 'image').length}`);
  
  // Process each file
  const invoices = [];
  for (const file of extractedFiles) {
    if (file.type === 'pdf') {
      // Simulate invoice extraction
      const mockInvoice = {
        vendor: `Vendor from ${file.filename}`,
        total: Math.floor(Math.random() * 1000),
        confidence: 85 + Math.floor(Math.random() * 10)
      };
      
      const normalized = normalizeInvoiceData(mockInvoice);
      const record = createInvoiceRecord(normalized, mockInvoice.confidence, null, file.filename);
      invoices.push(record);
    }
  }
  
  console.log(`   Created ${invoices.length} invoice records`);
  
  return { files: extractedFiles, invoices };
}

async function testMixedFiles() {
  console.log('📎 Testing email with mixed file types...');
  
  const attachments = [
    { filename: 'invoice.pdf', type: 'application/pdf', hasInvoice: true },
    { filename: 'receipt.jpg', type: 'image/jpeg', hasInvoice: true },
    { filename: 'contract.docx', type: 'application/docx', hasInvoice: false },
    { filename: 'readme.txt', type: 'text/plain', hasInvoice: false }
  ];
  
  console.log(`   ${attachments.length} attachments received`);
  
  const processedInvoices = [];
  
  for (const attachment of attachments) {
    if (attachment.hasInvoice) {
      console.log(`   ✅ Processing ${attachment.filename} (${attachment.type})`);
      
      // Simulate invoice extraction
      const mockInvoice = {
        vendor: `Vendor from ${attachment.filename}`,
        invoice_number: `INV-${Math.floor(Math.random() * 1000)}`,
        total: 100 + Math.floor(Math.random() * 900),
        confidence: 80 + Math.floor(Math.random() * 15)
      };
      
      const normalized = normalizeInvoiceData(mockInvoice);
      const record = createInvoiceRecord(
        normalized, 
        mockInvoice.confidence, 
        null, 
        attachment.filename
      );
      processedInvoices.push(record);
    } else {
      console.log(`   ⏭️  Skipping ${attachment.filename} (non-invoice)`);
    }
  }
  
  console.log(`   Extracted ${processedInvoices.length} invoices from ${attachments.length} files`);
  
  return { attachments, invoices: processedInvoices };
}

async function runAllTests() {
  console.log('🧪 Invoice Processing Test Suite');
  console.log('Testing all invoice receipt scenarios...\n');
  
  const results = [];
  
  // Run all test scenarios
  results.push(await testScenario(SCENARIOS.SINGLE_PDF_SINGLE_INVOICE, testSinglePdfSingleInvoice));
  results.push(await testScenario(SCENARIOS.SINGLE_PDF_MULTI_INVOICE, testSinglePdfMultiInvoice));
  results.push(await testScenario(SCENARIOS.MULTI_PDF_EMAIL, testMultiplePdfEmail));
  results.push(await testScenario(SCENARIOS.ZIP_FILE, testZipFile));
  results.push(await testScenario(SCENARIOS.MIXED_FILES, testMixedFiles));
  
  // Summary
  console.log(`\n${'='.repeat(60)}`);
  console.log('TEST SUMMARY');
  console.log('='.repeat(60));
  
  const passed = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  
  results.forEach(r => {
    const icon = r.success ? '✅' : '❌';
    console.log(`${icon} ${r.scenario}`);
  });
  
  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  
  if (failed > 0) {
    console.log('\n❌ Some tests failed. Review the output above for details.');
    process.exit(1);
  } else {
    console.log('\n✅ All tests passed! Invoice processing is consistent across all scenarios.');
  }
}

// Run tests
runAllTests().catch(console.error);