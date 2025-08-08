import { testOpenAIConnection, extractInvoiceData } from '../src/services/openaiService.js';

const testInvoice = `
INVOICE

Invoice Number: INV-2024-001
Date: January 15, 2024
Due Date: February 15, 2024

Bill To:
Acme Corporation
123 Business Street
New York, NY 10001

Description              Quantity    Rate      Amount
Professional Services    40 hrs      $150.00   $6,000.00
Software License         1           $500.00   $500.00

Subtotal: $6,500.00
Tax (10%): $650.00
Total: $7,150.00

Payment Terms: Net 30
`;

async function runTest() {
  console.log('Testing OpenAI connection...\n');
  
  const connected = await testOpenAIConnection();
  
  if (!connected) {
    console.error('Failed to connect to OpenAI. Check your API key.');
    return;
  }
  
  console.log('\nTesting invoice extraction...\n');
  
  try {
    const result = await extractInvoiceData(testInvoice);
    
    console.log('Extraction Result:');
    console.log('Model used:', result.model_used);
    console.log('Confidence:', result.confidence + '%');
    console.log('Tokens used:', result.tokens_used);
    console.log('\nExtracted Data:');
    console.log(JSON.stringify(result.data, null, 2));
    
    console.log('\n✅ OpenAI integration is working!');
  } catch (error) {
    console.error('Extraction failed:', error.message);
  }
}

runTest();