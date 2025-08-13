import { Mistral } from '@mistralai/mistralai';
import dotenv from 'dotenv';
import fs from 'fs/promises';
import { convertPDFToImages } from '../src/services/pdfConverter.js';

dotenv.config();

const mistralClient = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY || ''
});

async function testPDFToImageMistral() {
  try {
    console.log('=== TESTING PDF TO IMAGE CONVERSION WITH MISTRAL ===\n');
    
    // First, detect if OCR has masking issues
    const pdfBuffer = await fs.readFile('rentokil_invoice.pdf');
    const base64Pdf = pdfBuffer.toString('base64');
    const dataUrl = `data:application/pdf;base64,${base64Pdf}`;
    
    console.log('Step 1: Testing OCR for masking...');
    const ocrResponse = await mistralClient.ocr.process({
      model: 'mistral-ocr-latest',
      document: {
        type: 'document_url',
        documentUrl: dataUrl
      }
    });
    
    const ocrContent = ocrResponse.pages[0]?.markdown || '';
    
    // Detect masking patterns
    const hasMasking = detectMasking(ocrContent);
    
    if (hasMasking) {
      console.log('❌ OCR has masking issues detected!');
      console.log('   Patterns found:', hasMasking);
      console.log('\nStep 2: Converting PDF to images and using Mistral vision model...\n');
      
      // Convert PDF to images
      const images = await convertPDFToImages(pdfBuffer);
      console.log(`Converted PDF to ${images.length} image(s)`);
      
      // Process first page with Mistral vision model (Pixtral)
      const imageBase64 = images[0].data; // Already base64 encoded
      const imageDataUrl = `data:image/png;base64,${imageBase64}`;
      
      console.log('Calling Mistral vision model (Pixtral)...');
      const visionResponse = await mistralClient.chat.complete({
        model: 'pixtral-12b-latest',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Extract ALL text from this invoice image. Pay special attention to the payment details section at the bottom.
                
IMPORTANT: Extract these specific fields if present:
- Bank name (e.g., "Barclays Bank PLC")
- Sort code (format: XX-XX-XX)
- Bank account number (8 digits)
- SWIFT/BIC codes
- Payment instructions

Return the COMPLETE text content, including all payment details.`
              },
              {
                type: 'image_url',
                imageUrl: imageDataUrl
              }
            ]
          }
        ],
        temperature: 0.1
      });
      
      const visionContent = visionResponse.choices[0].message.content;
      console.log('\nVision model extraction complete!');
      console.log('Content length:', visionContent.length, 'characters');
      
      // Check if vision model found the bank details
      const bankDetailsFound = {
        barclays: visionContent.includes('Barclays'),
        sortCode: visionContent.includes('20-00-00'),
        accountNumber: visionContent.includes('63671925'),
        bacs: visionContent.includes('BACS')
      };
      
      console.log('\nBank details detection:');
      console.log('  Barclays Bank:', bankDetailsFound.barclays ? '✅ FOUND' : '❌ NOT FOUND');
      console.log('  Sort Code 20-00-00:', bankDetailsFound.sortCode ? '✅ FOUND' : '❌ NOT FOUND');
      console.log('  Account 63671925:', bankDetailsFound.accountNumber ? '✅ FOUND' : '❌ NOT FOUND');
      console.log('  BACS payment:', bankDetailsFound.bacs ? '✅ FOUND' : '❌ NOT FOUND');
      
      // Extract specific bank details if found
      if (Object.values(bankDetailsFound).some(v => v)) {
        console.log('\n✅ SUCCESS! Vision model extracted bank details that OCR masked!');
        
        // Try to extract structured data
        const sortCodeMatch = visionContent.match(/Sort Code\s*:?\s*([\d-]+)/i);
        const accountMatch = visionContent.match(/Bank Account Number\s*:?\s*(\d+)/i);
        const bankMatch = visionContent.match(/Pay by BACS to\s*:?\s*([^,\n]+)/i);
        
        if (sortCodeMatch) console.log('  Extracted Sort Code:', sortCodeMatch[1]);
        if (accountMatch) console.log('  Extracted Account:', accountMatch[1]);
        if (bankMatch) console.log('  Extracted Bank:', bankMatch[1]);
      }
      
      // Save results for comparison
      await fs.writeFile('ocr_masked_output.txt', ocrContent);
      await fs.writeFile('vision_model_output.txt', visionContent);
      console.log('\nSaved outputs to ocr_masked_output.txt and vision_model_output.txt');
      
    } else {
      console.log('✅ OCR processed successfully without masking');
    }
    
  } catch (error) {
    console.error('Error:', error);
  }
}

function detectMasking(content) {
  const patterns = [
    {
      name: 'Excessive asterisks',
      test: () => {
        const asteriskCount = (content.match(/\*/g) || []).length;
        return asteriskCount > 50; // More than 50 asterisks is suspicious
      }
    },
    {
      name: 'Repeated asterisk patterns',
      test: () => /\*{10,}/.test(content) // 10+ consecutive asterisks
    },
    {
      name: 'Underscore patterns',
      test: () => /_{10,}/.test(content) // 10+ consecutive underscores
    },
    {
      name: 'Mixed masking patterns',
      test: () => /[\*_]{20,}/.test(content) // 20+ mixed asterisks/underscores
    },
    {
      name: 'Ends with masking',
      test: () => /[\*_]{10,}$/.test(content.trim()) // Ends with masking chars
    }
  ];
  
  const detected = patterns.filter(p => p.test());
  return detected.length > 0 ? detected.map(p => p.name) : null;
}

testPDFToImageMistral();