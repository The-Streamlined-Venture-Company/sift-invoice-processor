#!/usr/bin/env node
import fetch from 'node-fetch';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Sample invoice email data
const sampleEmail = {
  from: "invoices@acme-corp.com",
  to: "sift@agentmail.to",
  subject: "Invoice #INV-2025-001 - January Services",
  body: `Dear Customer,

Please find attached your invoice for January 2025.

Invoice Details:
- Invoice Number: INV-2025-001
- Date: January 8, 2025
- Due Date: February 8, 2025
- Total Amount: $1,250.00

Services Rendered:
- Consulting Services: $1,000.00
- Support Package: $200.00
- Tax (10%): $50.00

Please remit payment by the due date to avoid late fees.

Thank you for your business!

Best regards,
ACME Corp Billing Department`,
  attachments: [
    {
      filename: "invoice-2025-001.pdf",
      content_type: "application/pdf",
      content: Buffer.from(`%PDF-1.4
Invoice #INV-2025-001
Date: January 8, 2025
Bill To: Customer Inc.
From: ACME Corp

Line Items:
1. Consulting Services - $1,000.00
2. Support Package - $200.00

Subtotal: $1,200.00
Tax (10%): $50.00
Total: $1,250.00

Due Date: February 8, 2025
Payment Terms: Net 30`).toString('base64')
    }
  ],
  raw_data: {
    vendor: "ACME Corp",
    invoice_number: "INV-2025-001",
    date: "2025-01-08",
    due_date: "2025-02-08",
    subtotal: 1200.00,
    tax: 50.00,
    total: 1250.00,
    payment_terms: "Net 30",
    category: "Professional Services"
  }
};

async function simulateWebhook() {
  console.log('📧 Simulating incoming email to test endpoint...');
  console.log(`From: ${sampleEmail.from}`);
  console.log(`Subject: ${sampleEmail.subject}`);
  
  try {
    // Call the test webhook endpoint (no signature required)
    const response = await fetch('http://localhost:3001/webhook/test-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        id: `sim-${Date.now()}`,
        type: 'email.received',
        timestamp: new Date().toISOString(),
        data: {
          email_id: `email-${Date.now()}`,
          inbox: 'sift',
          from: sampleEmail.from,
          to: sampleEmail.to,
          subject: sampleEmail.subject,
          body: sampleEmail.body,
          attachments: sampleEmail.attachments,
          received_at: new Date().toISOString()
        }
      })
    });
    
    if (response.ok) {
      const result = await response.text();
      console.log('\n✅ Email successfully sent to webhook!');
      console.log('Response:', result);
      console.log('\n📊 Check your dashboard at http://localhost:5174');
      console.log('The email should appear and be processed within 10 seconds.');
    } else {
      console.log(`\n❌ Webhook returned error: ${response.status}`);
      const error = await response.text();
      console.log('Error:', error);
    }
    
  } catch (error) {
    console.error('\n❌ Failed to send to webhook:', error.message);
    console.log('\nMake sure the server is running: npm run dev');
  }
}

// Also create a direct database insert option
async function insertDirectly() {
  console.log('\n💾 Alternative: Inserting directly into database...');
  
  try {
    // Call the API endpoint to create an email
    const response = await fetch('http://localhost:3001/api/emails/simulate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email_from: sampleEmail.from,
        email_to: sampleEmail.to,
        email_subject: sampleEmail.subject,
        email_body: sampleEmail.body,
        attachments: sampleEmail.attachments,
        extracted_data: sampleEmail.raw_data,
        processing_status: 'completed',
        confidence_score: 95
      })
    });
    
    if (response.ok) {
      console.log('✅ Email inserted into database!');
      console.log('Check dashboard: http://localhost:5174');
    } else {
      console.log('API endpoint not available');
    }
  } catch (error) {
    console.log('Could not insert directly:', error.message);
  }
}

// Run both methods
console.log('=' + '='.repeat(50));
console.log('EMAIL SIMULATION FOR SIFT');
console.log('=' + '='.repeat(50));

simulateWebhook()
  .then(() => insertDirectly())
  .catch(console.error);