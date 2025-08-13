#!/usr/bin/env node

/**
 * Send a test email with mixed file types (PDF invoice + image attachments)
 * to test the mixed file scenario
 */

import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WEBHOOK_URL = 'http://localhost:3001/webhook/agentmail';

async function sendMixedFilesTest() {
  console.log('📧 Creating test email with mixed file types...\n');
  
  // Create a simple test PDF content (base64)
  const testPDFBase64 = 'JVBERi0xLjQKJeLjz9MKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKPj4KZW5kb2JqCjIgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9LaWRzIFszIDAgUl0KL0NvdW50IDEKL01lZGlhQm94IFswIDAgNjEyIDc5Ml0KPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL1BhZ2UKL1BhcmVudCAyIDAgUgovUmVzb3VyY2VzIDw8Ci9Gb250IDw8Ci9GMSA0IDAgUgo+PgovUHJvY1NldCBbL1BERiAvVGV4dF0KPj4KL0NvbnRlbnRzIDUgMCBSCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9UeXBlIC9Gb250Ci9TdWJ0eXBlIC9UeXBlMQovQmFzZUZvbnQgL0hlbHZldGljYQo+PgplbmRvYmoKNSAwIG9iago8PAovTGVuZ3RoIDIwMAo+PgpzdHJlYW0KQlQKL0YxIDI0IFRmCjUwIDcwMCBUZAooSU5WT0lDRSkgVGoKL0YxIDEyIFRmCjUwIDY1MCBUZCAKKG1peGVkLTAwMSkgVGoKNTAgNjAwIFRkCihWZW5kb3I6IE1peGVkIFRlc3QgQ29tcGFueSkgVGoKNTAgNTUwIFRkCihDdXN0b21lcjogVGVzdCBDdXN0b21lcikgVGoKNTAgNTAwIFRkCihBbW91bnQ6IDEwMDApIFRqCkVUCmVuZHN0cmVhbQplbmRvYmoKeHJlZgowIDYKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDE1IDAwMDAwIG4gCjAwMDAwMDAwNjggMDAwMDAgbiAKMDAwMDAwMDE1NyAwMDAwMCBuIAowMDAwMDAwMjg4IDAwMDAwIG4gCjAwMDAwMDAzNzEgMDAwMDAgbiAKdHJhaWxlcgo8PAovU2l6ZSA2Ci9Sb290IDEgMCBSCj4+CnN0YXJ0eHJlZgo2MjAKJSVFT0YK';
  
  // Create a simple test image (1x1 transparent PNG, base64)
  const testImageBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  
  const testEmail = {
    messageId: `mixed-test-${Date.now()}`,
    threadId: `mixed-test-${Date.now()}`,
    subject: 'Mixed Files Test - Invoice with Images',
    from: 'test@example.com',
    to: 'siftmail@agentmail.to',
    timestamp: new Date().toISOString(),
    body: `
      Please find attached:
      - Invoice PDF
      - Receipt photos
      - Supporting documentation
      
      This tests our mixed file type handling.
    `,
    attachments: [
      {
        filename: 'invoice-mixed-001.pdf',
        content_type: 'application/pdf',
        size: 1024,
        content: testPDFBase64
      },
      {
        filename: 'receipt-photo-1.png',
        content_type: 'image/png',
        size: 512,
        content: testImageBase64
      },
      {
        filename: 'receipt-photo-2.jpg',
        content_type: 'image/jpeg',
        size: 512,
        content: testImageBase64
      },
      {
        filename: 'notes.txt',
        content_type: 'text/plain',
        size: 100,
        content: Buffer.from('Invoice notes and details').toString('base64')
      }
    ]
  };
  
  console.log('Sending test email with:');
  console.log('  Subject:', testEmail.subject);
  console.log('  Message ID:', testEmail.messageId);
  console.log('  Attachments:');
  testEmail.attachments.forEach(att => {
    console.log(`    - ${att.filename} (${att.content_type})`);
  });
  
  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-AgentMail-Signature': 'test-signature'
      },
      body: JSON.stringify(testEmail)
    });
    
    if (response.ok) {
      console.log('\n✅ Mixed files test email sent successfully!');
      console.log('\nExpected behavior:');
      console.log('  - System should extract invoice from PDF');
      console.log('  - System should ignore image and text files');
      console.log('  - Customer fields should be extracted from PDF');
      console.log('\nCheck the dashboard to verify extraction.');
    } else {
      console.log('❌ Failed:', response.status, await response.text());
    }
  } catch (error) {
    console.log('❌ Error:', error.message);
    console.log('\nMake sure the server is running on port 3001');
  }
}

sendMixedFilesTest().catch(console.error);