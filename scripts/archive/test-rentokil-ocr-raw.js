import { Mistral } from '@mistralai/mistralai';
import dotenv from 'dotenv';
import fs from 'fs/promises';

dotenv.config();

const mistralClient = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY || ''
});

async function testRentokilOCR() {
  try {
    console.log('Testing Rentokil OCR with raw response...');
    
    // Read the PDF
    const pdfBuffer = await fs.readFile('rentokil_invoice.pdf');
    const base64Pdf = pdfBuffer.toString('base64');
    const dataUrl = `data:application/pdf;base64,${base64Pdf}`;
    
    console.log('Calling Mistral OCR API...');
    
    const ocrResponse = await mistralClient.ocr.process({
      model: 'mistral-ocr-latest',
      document: {
        type: 'document_url',
        documentUrl: dataUrl
      },
      includeImageBase64: false
    });
    
    console.log('\n=== RAW OCR RESPONSE ===');
    console.log('Response keys:', Object.keys(ocrResponse));
    
    if (ocrResponse.pages && ocrResponse.pages[0]) {
      const pageContent = ocrResponse.pages[0].markdown || ocrResponse.pages[0].text || ocrResponse.pages[0].content;
      
      console.log('\n=== FULL PAGE CONTENT ===');
      console.log(pageContent);
      
      // Search for bank details specifically
      console.log('\n=== SEARCHING FOR BANK DETAILS ===');
      
      // Look for sort code pattern
      const sortCodeMatch = pageContent.match(/(?:sort[\s-]?code|SC)[\s:]*(\d{2}[-\s]?\d{2}[-\s]?\d{2})/i);
      if (sortCodeMatch) {
        console.log('Found Sort Code:', sortCodeMatch[1]);
      }
      
      // Look for account number pattern (8 digits)
      const accountMatch = pageContent.match(/(?:bank[\s]?account[\s]?number|account[\s]?no|a\/c)[\s:]*(\d{8})/i);
      if (accountMatch) {
        console.log('Found Account Number:', accountMatch[1]);
      }
      
      // Look for bank name
      const bankNameMatch = pageContent.match(/(?:pay[\s]?by[\s]?BACS[\s]?to|bank)[\s:]*([^,\n]+)/i);
      if (bankNameMatch) {
        console.log('Found Bank Name:', bankNameMatch[1]);
      }
      
      // Check if asterisks appear in the raw OCR
      if (pageContent.includes('***') || pageContent.includes('___')) {
        console.log('\n⚠️ WARNING: OCR contains asterisks/underscores!');
        
        // Find the problematic section
        const lines = pageContent.split('\n');
        lines.forEach((line, idx) => {
          if (line.includes('***') || line.includes('___')) {
            console.log(`Line ${idx}: ${line.substring(0, 100)}...`);
          }
        });
      }
      
      // Save raw OCR for analysis
      await fs.writeFile('rentokil_ocr_raw.txt', pageContent);
      console.log('\n✅ Saved raw OCR to rentokil_ocr_raw.txt');
      
      // Also save the full response
      await fs.writeFile('rentokil_ocr_response.json', JSON.stringify(ocrResponse, null, 2));
      console.log('✅ Saved full response to rentokil_ocr_response.json');
    }
    
  } catch (error) {
    console.error('Error:', error);
  }
}

testRentokilOCR();