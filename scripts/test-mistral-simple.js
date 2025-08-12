import { Mistral } from '@mistralai/mistralai';
import dotenv from 'dotenv';
import fs from 'fs/promises';

dotenv.config();

const mistralClient = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY || ''
});

async function testSimpleOCR() {
  try {
    console.log('Testing SIMPLE Mistral OCR approach...\n');
    
    // Method 1: Read file and convert to base64 directly
    const pdfBuffer = await fs.readFile('rentokil_invoice.pdf');
    console.log(`PDF size: ${pdfBuffer.length} bytes`);
    
    // Try different base64 encoding approaches
    console.log('\n=== METHOD 1: Standard base64 data URL ===');
    const base64String = pdfBuffer.toString('base64');
    const dataUrl = `data:application/pdf;base64,${base64String}`;
    
    try {
      const response1 = await mistralClient.ocr.process({
        model: 'mistral-ocr-latest',
        document: {
          type: 'document_url',
          documentUrl: dataUrl
        }
      });
      
      const content1 = response1.pages[0].markdown;
      console.log('Content length:', content1.length);
      
      // Check if bank details are present
      if (content1.includes('Barclays') || content1.includes('20-00-00') || content1.includes('63671925')) {
        console.log('✅ BANK DETAILS FOUND!');
        console.log('Found Barclays:', content1.includes('Barclays'));
        console.log('Found Sort Code:', content1.includes('20-00-00'));
        console.log('Found Account:', content1.includes('63671925'));
      } else {
        console.log('❌ Bank details NOT found');
        console.log('Has asterisks:', content1.includes('***'));
        
        // Show the last 500 chars to see what's there
        console.log('\nLast 500 characters of OCR:');
        console.log(content1.slice(-500));
      }
      
      await fs.writeFile('test_method1.txt', content1);
      
    } catch (error) {
      console.error('Method 1 failed:', error.message);
    }
    
    // Method 2: Try with smaller chunk size
    console.log('\n=== METHOD 2: Smaller base64 chunks ===');
    
    // Check if file is too large
    const maxSize = 10 * 1024 * 1024; // 10MB limit
    if (pdfBuffer.length > maxSize) {
      console.log('File too large, skipping method 2');
    } else {
      try {
        // Try without data URL prefix (just base64)
        const response2 = await mistralClient.ocr.process({
          model: 'mistral-ocr-latest',
          document: {
            type: 'document_url',
            documentUrl: `data:application/pdf;base64,${base64String}`
          },
          includeImageBase64: true  // Try including images
        });
        
        const content2 = response2.pages[0].markdown;
        console.log('Content length:', content2.length);
        
        // Check for bank details
        if (content2.includes('Barclays') || content2.includes('20-00-00') || content2.includes('63671925')) {
          console.log('✅ BANK DETAILS FOUND WITH IMAGES!');
        } else {
          console.log('❌ Bank details still missing');
        }
        
        await fs.writeFile('test_method2.txt', content2);
        
      } catch (error) {
        console.error('Method 2 failed:', error.message);
      }
    }
    
    // Method 3: Try using file upload instead of base64
    console.log('\n=== METHOD 3: Direct file reference ===');
    console.log('Note: This might not work with data URLs, but testing...');
    
    try {
      // Create a simpler base64 without newlines
      const cleanBase64 = base64String.replace(/\s/g, '');
      const cleanDataUrl = `data:application/pdf;base64,${cleanBase64}`;
      
      const response3 = await mistralClient.ocr.process({
        model: 'mistral-ocr-latest',
        document: {
          type: 'document_url',
          documentUrl: cleanDataUrl
        },
        includeImageBase64: false
      });
      
      const content3 = response3.pages[0].markdown;
      console.log('Content length:', content3.length);
      
      // Look for specific bank details
      const bankDetailsSection = content3.substring(content3.length - 1000);
      console.log('\nLast 1000 chars (where bank details should be):');
      console.log(bankDetailsSection);
      
      await fs.writeFile('test_method3.txt', content3);
      
    } catch (error) {
      console.error('Method 3 failed:', error.message);
    }
    
    // Method 4: Try with explicit PDF mime type
    console.log('\n=== METHOD 4: Explicit MIME type ===');
    
    try {
      // Try with different mime type format
      const mimeDataUrl = `data:application/pdf;name=invoice.pdf;base64,${base64String}`;
      
      const response4 = await mistralClient.ocr.process({
        model: 'mistral-ocr-latest',
        document: {
          type: 'document_url',
          documentUrl: mimeDataUrl
        }
      });
      
      const content4 = response4.pages[0].markdown;
      console.log('Content length:', content4.length);
      
      // Search for bank details with regex
      const sortCodePattern = /\d{2}-\d{2}-\d{2}/g;
      const accountPattern = /\d{8}/g;
      
      const sortCodes = content4.match(sortCodePattern);
      const accounts = content4.match(accountPattern);
      
      console.log('Found sort codes:', sortCodes);
      console.log('Found 8-digit numbers:', accounts);
      
      await fs.writeFile('test_method4.txt', content4);
      
    } catch (error) {
      console.error('Method 4 failed:', error.message);
    }
    
    console.log('\n=== SUMMARY ===');
    console.log('Check the test_method*.txt files to see the differences');
    console.log('The actual bank details that should be found:');
    console.log('  Bank: Barclays Bank PLC');
    console.log('  Sort Code: 20-00-00');
    console.log('  Account: 63671925');
    
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testSimpleOCR();