#!/usr/bin/env node

/**
 * Create a test email with specific invoice data
 * This simulates sending an email to siftmail@agentmail.to
 */

import fetch from 'node-fetch';

const WEBHOOK_URL = 'http://localhost:3001/webhook/agentmail';

async function createTestEmail() {
  console.log('📧 Creating test email with customer data...\n');
  
  // Create a test email payload
  const testEmail = {
    messageId: `test-${Date.now()}`,
    threadId: `test-${Date.now()}`,
    subject: 'Test Invoice with Customer Data',
    from: 'test@example.com',
    to: 'siftmail@agentmail.to',
    timestamp: new Date().toISOString(),
    body: `
      INVOICE
      
      From: ABC Company Ltd
      123 Business Street
      London, UK
      
      Bill To: XYZ Customer Corp
      456 Customer Avenue
      Manchester, UK
      
      Invoice Number: TEST-001
      Date: 2025-01-15
      
      Description: Professional services
      Amount: £1,000.00
      
      Bank Details:
      Bank: Test Bank PLC
      Account Number: 12345678
      Sort Code: 12-34-56
    `,
    attachments: []
  };
  
  console.log('Sending test email:');
  console.log('  Subject:', testEmail.subject);
  console.log('  Message ID:', testEmail.messageId);
  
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
      console.log('\n✅ Test email sent successfully!');
      console.log('\nExpected extraction:');
      console.log('  Vendor: ABC Company Ltd');
      console.log('  Customer: XYZ Customer Corp');
      console.log('  Customer Address: 456 Customer Avenue, Manchester, UK');
      console.log('  Bank: Test Bank PLC');
      console.log('  Account: 12345678');
      console.log('\nCheck the dashboard to verify extraction.');
    } else {
      console.log('❌ Failed:', response.status, await response.text());
    }
  } catch (error) {
    console.log('❌ Error:', error.message);
  }
}

createTestEmail().catch(console.error);