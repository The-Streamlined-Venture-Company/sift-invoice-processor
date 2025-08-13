/**
 * Test Mistral AI for PDF processing
 */

import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
import { 
  processWithMistral, 
  testMistralConnection 
} from '../src/services/mistralService.js';

dotenv.config();

async function testMistral() {
  console.log('🚀 Testing Mistral AI Integration');
  console.log('═'.repeat(50));
  
  // Step 1: Test connection
  console.log('\n1️⃣ Testing Mistral Connection...');
  const connectionTest = await testMistralConnection();
  
  if (!connectionTest.success) {
    console.error('❌ Connection test failed:', connectionTest.error);
    return;
  }
  
  console.log('✅ Connection successful!');
  
  // Step 2: Check if DD156 PDF exists
  const pdfPath = './DD156_Part_1.pdf';
  
  try {
    await fs.access(pdfPath);
    console.log(`\n2️⃣ Found PDF: ${pdfPath}`);
  } catch {
    // Try the test PDF instead
    console.log('\n2️⃣ DD156 not found, using test PDF...');
    const testPdfPath = './node_modules/pdf-parse/test/data/01-valid.pdf';
    
    try {
      await fs.access(testPdfPath);
      console.log(`   Using: ${testPdfPath}`);
      
      const pdfBuffer = await fs.readFile(testPdfPath);
      await testWithPDF(pdfBuffer, 'test-document.pdf');
      return;
    } catch {
      console.error('❌ No PDF files found to test');
      return;
    }
  }
  
  // Step 3: Process DD156 with Mistral
  const pdfBuffer = await fs.readFile(pdfPath);
  const fileStats = await fs.stat(pdfPath);
  
  console.log(`   File size: ${(fileStats.size / 1024 / 1024).toFixed(2)} MB`);
  
  await testWithPDF(pdfBuffer, 'DD156_Part_1.pdf');
}

async function testWithPDF(pdfBuffer, filename) {
  console.log(`\n3️⃣ Processing ${filename} with Mistral...`);
  console.log('   This may take a minute for large PDFs...');
  
  const startTime = Date.now();
  
  try {
    const result = await processWithMistral(pdfBuffer, filename, {
      customFields: [
        {
          name: 'Country',
          description: 'The country where the invoice originates',
          type: 'text'
        }
      ]
    });
    
    const processingTime = Date.now() - startTime;
    
    console.log('\n📊 Processing Results:');
    console.log('━'.repeat(50));
    console.log(`Success: ${result.success}`);
    console.log(`Processing Time: ${processingTime}ms`);
    console.log(`Pages Processed: ${result.pageCount || 'N/A'}`);
    console.log(`Confidence: ${result.confidence}%`);
    console.log(`Confidence Explanation: ${result.confidence_explanation}`);
    
    if (result.invoices && result.invoices.length > 0) {
      console.log(`\n📄 Invoices Found: ${result.invoices.length}`);
      
      result.invoices.forEach((invoice, index) => {
        console.log(`\n   Invoice ${index + 1}:`);
        console.log(`   ├─ Number: ${invoice.invoice_number || 'N/A'}`);
        console.log(`   ├─ Date: ${invoice.invoice_date || 'N/A'}`);
        console.log(`   ├─ Vendor: ${invoice.vendor_name || 'N/A'}`);
        console.log(`   ├─ Total: ${invoice.currency || ''} ${invoice.total_amount || 'N/A'}`);
        console.log(`   ├─ Pages: ${invoice.page_numbers?.join(', ') || 'N/A'}`);
        
        if (invoice.line_items && invoice.line_items.length > 0) {
          console.log(`   └─ Line Items: ${invoice.line_items.length}`);
        }
      });
    } else {
      console.log('\n⚠️ No invoices detected');
      if (result.error) {
        console.log(`Error: ${result.error}`);
      }
    }
    
    if (result.tokenUsage) {
      console.log(`\n💰 Token Usage:`);
      console.log(`   Input: ${result.tokenUsage.prompt_tokens}`);
      console.log(`   Output: ${result.tokenUsage.completion_tokens}`);
      console.log(`   Total: ${result.tokenUsage.total_tokens}`);
    }
    
    // Save results
    const resultsPath = `./${filename.replace('.pdf', '')}_mistral_results.json`;
    await fs.writeFile(resultsPath, JSON.stringify(result, null, 2));
    console.log(`\n💾 Results saved to: ${resultsPath}`);
    
  } catch (error) {
    console.error('\n❌ Processing failed:', error);
  }
}

// Run the test
testMistral().catch(console.error);