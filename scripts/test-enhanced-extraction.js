import { processWithMistralOCR } from '../src/services/mistralOCRService.js';
import fs from 'fs/promises';

async function testEnhancedExtraction() {
  try {
    console.log('🧪 Testing enhanced extraction with improved prompts...\n');
    
    // Read the PDF
    const pdfPath = 'DD156_Part_1.pdf';
    const pdfBuffer = await fs.readFile(pdfPath);
    
    console.log(`📄 Processing: ${pdfPath}`);
    console.log(`   Size: ${(pdfBuffer.length / 1024 / 1024).toFixed(2)} MB\n`);
    
    // Process with enhanced OCR
    const result = await processWithMistralOCR(pdfBuffer, pdfPath, {
      customFields: [
        { name: 'Country', description: 'Country of origin' }
      ]
    });
    
    if (result.success && result.invoices && result.invoices.length > 0) {
      console.log(`\n✅ Found ${result.invoices.length} invoice(s)\n`);
      
      result.invoices.forEach((invoice, index) => {
        console.log(`📋 Invoice ${index + 1}:`);
        console.log('━'.repeat(50));
        console.log(`   Invoice #: ${invoice.invoice_number || 'NOT FOUND'}`);
        console.log(`   Date: ${invoice.invoice_date || 'NOT FOUND'}`);
        console.log(`   Vendor: ${invoice.vendor_name || invoice.vendor || 'NOT FOUND'}`);
        console.log(`   Total: ${invoice.total_amount || invoice.total || 'NOT FOUND'}`);
        console.log(`   \n   🏦 Banking Details:`);
        console.log(`   Account #: ${invoice.account_number || 'NOT FOUND'}`);
        console.log(`   Bank: ${invoice.bank_name || invoice.bank || 'NOT FOUND'}`);
        console.log(`   Sort Code: ${invoice.sort_code || 'NOT FOUND'}`);
        console.log(`   SWIFT/BIC: ${invoice.swift_code || 'NOT FOUND'}`);
        console.log(`   \n   📍 Other:`);
        console.log(`   Country: ${invoice.country || 'NOT FOUND'}`);
        console.log(`   Description: ${invoice.description || 'NOT FOUND'}`);
        console.log('━'.repeat(50));
        console.log();
      });
      
      // Save full results
      const outputPath = 'enhanced_extraction_results.json';
      await fs.writeFile(outputPath, JSON.stringify(result, null, 2));
      console.log(`💾 Full results saved to: ${outputPath}`);
      
    } else {
      console.log('❌ No invoices found or extraction failed');
      console.log('Error:', result.error);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

testEnhancedExtraction();