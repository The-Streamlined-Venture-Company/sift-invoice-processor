#!/usr/bin/env node
import fetch from 'node-fetch';

// Different invoice examples
const invoices = [
  {
    from: "billing@techcorp.com",
    subject: "Invoice #2025-002 - Cloud Services",
    body: `Invoice #2025-002
    
Date: January 8, 2025
Due Date: February 8, 2025

Services:
- Cloud Hosting: $500.00
- CDN Services: $150.00
- Support: $100.00

Subtotal: $750.00
Tax (10%): $75.00
Total: $825.00`,
    total: 825.00
  },
  {
    from: "accounts@designstudio.com",
    subject: "Invoice DS-2025-003",
    body: `Design Studio Invoice
    
Invoice: DS-2025-003
Date: 01/08/2025
Due: 02/08/2025

Logo Design: $2,000
Website Mockups: $1,500
Revisions: $500

Total Due: $4,000.00`,
    total: 4000.00
  },
  {
    from: "invoicing@saascompany.io",
    subject: "Monthly Subscription Invoice",
    body: `Your January 2025 Invoice

Subscription: Enterprise Plan
Period: Jan 1 - Jan 31, 2025
Users: 50
Price per user: $29

Monthly Total: $1,450.00
Tax: $145.00
Grand Total: $1,595.00

Payment due by: January 15, 2025`,
    total: 1595.00
  }
];

async function sendTestInvoice(invoiceIndex = 0) {
  const invoice = invoices[invoiceIndex % invoices.length];
  
  console.log('📧 Sending test invoice...');
  console.log(`From: ${invoice.from}`);
  console.log(`Subject: ${invoice.subject}`);
  console.log(`Amount: $${invoice.total}`);
  
  try {
    const response = await fetch('http://localhost:3001/webhook/test-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        data: {
          from: invoice.from,
          to: 'sift@agentmail.to',
          subject: invoice.subject,
          body: invoice.body,
          attachments: []
        }
      })
    });
    
    if (response.ok) {
      console.log('\n✅ Invoice sent successfully!');
      console.log('Check dashboard: http://localhost:5174');
    } else {
      console.log('\n❌ Failed:', await response.text());
    }
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.log('Make sure the server is running: npm run dev');
  }
}

// Get invoice number from command line or use random
const invoiceNum = process.argv[2] ? parseInt(process.argv[2]) : Math.floor(Math.random() * invoices.length);
sendTestInvoice(invoiceNum);