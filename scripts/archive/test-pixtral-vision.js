import { Mistral } from '@mistralai/mistralai';
import dotenv from 'dotenv';
import fs from 'fs/promises';
import pdf from 'pdf-parse/lib/pdf-parse.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

dotenv.config();

const mistralClient = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY || ''
});

async function convertPDFToImage() {
  try {
    // Read PDF and extract as text first
    const pdfBuffer = await fs.readFile('rentokil_invoice.pdf');
    
    // Try pdf-parse to extract text
    const pdfData = await pdf(pdfBuffer);
    console.log('=== PDF-PARSE TEXT EXTRACTION ===');
    console.log('Text length:', pdfData.text.length);
    console.log('\nFull text:');
    console.log(pdfData.text);
    
    // Look for bank details in extracted text
    if (pdfData.text.includes('Barclays') || pdfData.text.includes('20-00-00') || pdfData.text.includes('63671925')) {
      console.log('\n✅ BANK DETAILS FOUND IN PDF-PARSE!');
      
      // Extract bank details with regex
      const bankMatch = pdfData.text.match(/Pay by BACS to[^:]*:([^,\n]+)/);
      const sortMatch = pdfData.text.match(/Sort Code\s*:\s*([\d-]+)/);
      const accountMatch = pdfData.text.match(/Bank Account Number\s*:\s*(\d+)/);
      
      if (bankMatch) console.log('Bank:', bankMatch[1].trim());
      if (sortMatch) console.log('Sort Code:', sortMatch[1]);
      if (accountMatch) console.log('Account Number:', accountMatch[1]);
      
      await fs.writeFile('pdf_parse_text.txt', pdfData.text);
      console.log('\nSaved to pdf_parse_text.txt');
    } else {
      console.log('\n❌ Bank details NOT found in pdf-parse extraction');
    }
    
    // Now try with Pixtral vision model by converting PDF to base64 image
    console.log('\n=== TESTING PIXTRAL VISION MODEL ===');
    
    const base64Pdf = pdfBuffer.toString('base64');
    const dataUrl = `data:application/pdf;base64,${base64Pdf}`;
    
    const response = await mistralClient.chat.complete({
      model: 'pixtral-12b-latest',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract ALL text from this invoice, especially the payment details at the bottom including bank account number, sort code, and bank name. Return the complete text exactly as shown.'
            },
            {
              type: 'image_url',
              imageUrl: dataUrl
            }
          ]
        }
      ],
      temperature: 0.1
    });
    
    const visionText = response.choices[0].message.content;
    console.log('\nPixtral Vision extraction:');
    console.log('Length:', visionText.length);
    
    if (visionText.includes('Barclays') || visionText.includes('20-00-00') || visionText.includes('63671925')) {
      console.log('✅ BANK DETAILS FOUND WITH PIXTRAL!');
    } else {
      console.log('❌ Bank details missing from Pixtral');
    }
    
    await fs.writeFile('pixtral_vision_text.txt', visionText);
    console.log('Saved to pixtral_vision_text.txt');
    
  } catch (error) {
    console.error('Error:', error);
  }
}

convertPDFToImage();