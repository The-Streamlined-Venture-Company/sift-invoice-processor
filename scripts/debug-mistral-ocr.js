import { Mistral } from '@mistralai/mistralai';
import dotenv from 'dotenv';
import fs from 'fs/promises';

dotenv.config();

const mistralClient = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY || ''
});

async function debugMistralOCR() {
  try {
    console.log('=== DEBUGGING MISTRAL OCR ISSUE ===\n');
    
    // Read the PDF
    const pdfBuffer = await fs.readFile('rentokil_invoice.pdf');
    console.log(`PDF size: ${pdfBuffer.length} bytes (${(pdfBuffer.length / 1024).toFixed(2)} KB)`);
    
    // Convert to base64
    const base64Pdf = pdfBuffer.toString('base64');
    console.log(`Base64 length: ${base64Pdf.length} characters`);
    
    // Check if base64 is valid
    const base64Sample = base64Pdf.substring(0, 50);
    console.log(`Base64 starts with: ${base64Sample}...`);
    
    // Create data URL
    const dataUrl = `data:application/pdf;base64,${base64Pdf}`;
    console.log(`Data URL length: ${dataUrl.length} characters`);
    
    console.log('\n=== CALLING MISTRAL OCR API ===');
    
    // Call Mistral OCR with detailed error handling
    try {
      const ocrResponse = await mistralClient.ocr.process({
        model: 'mistral-ocr-latest',
        document: {
          type: 'document_url',
          documentUrl: dataUrl
        },
        includeImageBase64: false
      });
      
      console.log('\n=== OCR RESPONSE STRUCTURE ===');
      console.log('Response type:', typeof ocrResponse);
      console.log('Response keys:', Object.keys(ocrResponse));
      
      if (ocrResponse.pages) {
        console.log(`Number of pages: ${ocrResponse.pages.length}`);
        
        ocrResponse.pages.forEach((page, idx) => {
          console.log(`\nPage ${idx + 1}:`);
          console.log('  Keys:', Object.keys(page));
          
          const content = page.markdown || page.text || page.content || '';
          console.log(`  Content length: ${content.length} characters`);
          console.log(`  Content lines: ${content.split('\n').length} lines`);
          
          // Check for truncation indicators
          if (content.includes('***')) {
            const asteriskCount = (content.match(/\*/g) || []).length;
            console.log(`  ⚠️ Contains ${asteriskCount} asterisks`);
            
            // Find where asterisks start
            const asteriskIndex = content.indexOf('***');
            console.log(`  Asterisks start at character: ${asteriskIndex}`);
            console.log(`  Text before asterisks (last 100 chars):`);
            console.log(`    "${content.substring(asteriskIndex - 100, asteriskIndex)}"`);
          }
          
          // Check if content seems truncated
          const lastLine = content.split('\n').pop();
          if (lastLine && lastLine.length > 100 && lastLine.includes('*')) {
            console.log('  ⚠️ Last line appears truncated/corrupted');
          }
          
          // Look for expected content
          const expectedTerms = ['Barclays', '20-00-00', '63671925', 'BACS', 'Sort Code', 'Bank Account Number'];
          console.log('\n  Checking for expected terms:');
          expectedTerms.forEach(term => {
            const found = content.includes(term);
            console.log(`    ${term}: ${found ? '✅ FOUND' : '❌ NOT FOUND'}`);
          });
          
          // Check page dimensions if available
          if (page.dimensions) {
            console.log('\n  Page dimensions:', page.dimensions);
          }
          
          // Check if there are images
          if (page.images && page.images.length > 0) {
            console.log(`  Images found: ${page.images.length}`);
          }
        });
      }
      
      // Check usage info
      if (ocrResponse.usageInfo) {
        console.log('\n=== USAGE INFO ===');
        console.log(JSON.stringify(ocrResponse.usageInfo, null, 2));
      }
      
      // Check model info
      if (ocrResponse.model) {
        console.log('\n=== MODEL INFO ===');
        console.log('Model:', ocrResponse.model);
      }
      
      // Try to identify the issue
      console.log('\n=== DIAGNOSIS ===');
      const content = ocrResponse.pages[0]?.markdown || '';
      
      if (content.includes('***')) {
        console.log('❌ ISSUE: OCR output contains asterisks/corruption');
        
        // Calculate percentage of content that's asterisks
        const totalChars = content.length;
        const asteriskChars = (content.match(/[\*_]/g) || []).length;
        const asteriskPercentage = (asteriskChars / totalChars * 100).toFixed(2);
        console.log(`   ${asteriskPercentage}% of content is asterisks/underscores`);
        
        // Check if it's at the end
        if (content.endsWith('*'.repeat(10))) {
          console.log('   Corruption appears at the END of the document');
          console.log('   This suggests the OCR is truncating the document');
        }
      }
      
      if (!content.includes('Barclays') && !content.includes('63671925')) {
        console.log('❌ ISSUE: Bank details are completely missing');
        console.log('   Expected: Barclays Bank PLC, Sort Code: 20-00-00, Account: 63671925');
      }
      
      // Save the raw response for analysis
      await fs.writeFile('mistral_ocr_debug.json', JSON.stringify(ocrResponse, null, 2));
      console.log('\n✅ Saved full response to mistral_ocr_debug.json');
      
    } catch (apiError) {
      console.error('\n❌ API ERROR:', apiError);
      console.error('Error type:', apiError.constructor.name);
      console.error('Status code:', apiError.statusCode);
      console.error('Error body:', apiError.body);
    }
    
  } catch (error) {
    console.error('Fatal error:', error);
  }
}

debugMistralOCR();