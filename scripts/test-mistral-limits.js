import { Mistral } from '@mistralai/mistralai';
import dotenv from 'dotenv';
import fs from 'fs/promises';

dotenv.config();

const mistralClient = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY || ''
});

async function testMistralLimits() {
  try {
    console.log('=== TESTING MISTRAL OCR LIMITS ===\n');
    
    // Test 1: Check if it's related to sensitive data masking
    console.log('TEST 1: Checking for sensitive data masking...');
    const pdfBuffer = await fs.readFile('rentokil_invoice.pdf');
    const base64Pdf = pdfBuffer.toString('base64');
    
    // Try with different parameters
    const tests = [
      {
        name: 'Default settings',
        params: {
          model: 'mistral-ocr-latest',
          document: {
            type: 'document_url',
            documentUrl: `data:application/pdf;base64,${base64Pdf}`
          }
        }
      },
      {
        name: 'With images included',
        params: {
          model: 'mistral-ocr-latest',
          document: {
            type: 'document_url',
            documentUrl: `data:application/pdf;base64,${base64Pdf}`
          },
          includeImageBase64: true
        }
      }
    ];
    
    for (const test of tests) {
      console.log(`\nTesting: ${test.name}`);
      
      try {
        const response = await mistralClient.ocr.process(test.params);
        const content = response.pages[0]?.markdown || '';
        
        // Check specific patterns
        const checks = [
          { pattern: /\d{2}-\d{2}-\d{2}/, name: 'Sort code pattern (XX-XX-XX)' },
          { pattern: /\d{8}/, name: '8-digit account number' },
          { pattern: /[A-Z][a-z]+\s+Bank/, name: 'Bank name pattern' },
          { pattern: /BACS/, name: 'BACS payment' },
          { pattern: /\*{10,}/, name: 'Asterisk corruption' },
          { pattern: /_{10,}/, name: 'Underscore corruption' }
        ];
        
        console.log('  Pattern checks:');
        checks.forEach(check => {
          const found = check.pattern.test(content);
          console.log(`    ${check.name}: ${found ? '✅' : '❌'}`);
        });
        
        // Check if the content ends with asterisks
        const last100 = content.slice(-100);
        if (last100.includes('*') || last100.includes('_')) {
          console.log('  ⚠️ Content ends with corruption markers');
        }
        
        // Look for specific text that should be there
        const expectedAfterCorruption = [
          'Pay by BACS to',
          'Barclays Bank PLC',
          'Sort Code',
          'Bank Account Number',
          '20-00-00',
          '63671925'
        ];
        
        console.log('  Missing expected content:');
        expectedAfterCorruption.forEach(text => {
          if (!content.includes(text)) {
            console.log(`    - ${text}`);
          }
        });
        
      } catch (error) {
        console.log(`  Error: ${error.message}`);
      }
    }
    
    // Test 2: Check if it's a specific page area issue
    console.log('\n\nTEST 2: Analyzing page structure...');
    
    const response = await mistralClient.ocr.process({
      model: 'mistral-ocr-latest',
      document: {
        type: 'document_url',
        documentUrl: `data:application/pdf;base64,${base64Pdf}`
      }
    });
    
    if (response.pages[0]) {
      const page = response.pages[0];
      console.log('Page dimensions:', page.dimensions);
      console.log('DPI:', page.dimensions?.dpi);
      console.log('Height:', page.dimensions?.height, 'pixels');
      console.log('Width:', page.dimensions?.width, 'pixels');
      
      // Calculate where the corruption starts
      const content = page.markdown || '';
      const corruptionStart = content.indexOf('***');
      if (corruptionStart > 0) {
        const contentBefore = content.substring(0, corruptionStart);
        const lines = contentBefore.split('\n').length;
        const percentOfContent = (corruptionStart / content.length * 100).toFixed(2);
        
        console.log(`\nCorruption starts at:`);
        console.log(`  Character: ${corruptionStart} of ${content.length} (${percentOfContent}%)`);
        console.log(`  Line: ~${lines} of ${content.split('\n').length}`);
        
        // Estimate pixel position (rough calculation)
        const pixelsPerLine = page.dimensions?.height / 60; // Assuming ~60 lines per page
        const estimatedPixelY = lines * pixelsPerLine;
        console.log(`  Estimated Y position: ~${estimatedPixelY?.toFixed(0)} pixels`);
        console.log(`  This is ${(estimatedPixelY / page.dimensions?.height * 100).toFixed(1)}% down the page`);
      }
    }
    
    console.log('\n=== HYPOTHESIS ===');
    console.log('The Mistral OCR model appears to be:');
    console.log('1. Truncating content at the bottom ~25% of the page');
    console.log('2. Replacing the missing content with asterisks/underscores');
    console.log('3. This might be a deliberate masking of what it thinks is sensitive data');
    console.log('4. Or it could be a bug in handling certain PDF structures');
    
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testMistralLimits();