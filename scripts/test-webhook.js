#!/usr/bin/env node

import fetch from 'node-fetch';
import dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const WEBHOOK_SECRET = process.env.AGENTMAIL_WEBHOOK_SECRET;

async function testLocalWebhook() {
  console.log('🧪 Testing local webhook endpoint...\n');
  
  // Test payload that mimics AgentMail
  const testPayload = {
    id: 'test-' + Date.now(),
    inbox: 'siftmail@agentmail.to',
    from: 'test@example.com',
    subject: 'Test Invoice #' + Math.floor(Math.random() * 10000),
    body: 'This is a test email with an invoice attached.',
    html: '<p>This is a test email with an invoice attached.</p>',
    receivedAt: new Date().toISOString(),
    attachments: [
      {
        filename: 'test-invoice.pdf',
        contentType: 'application/pdf',
        size: 1024,
        // This would normally be a base64 PDF, using a small test string
        content: 'JVBERi0xLjQKJeLjz9MKNCAwIG9iago8PC9MZW5ndGggMzI0L0ZpbHRlci9GbGF0ZURlY29kZT4+'
      }
    ]
  };
  
  try {
    // Test local endpoint
    console.log('📮 Sending test webhook to: http://localhost:3001/webhook/agentmail');
    
    const response = await fetch('http://localhost:3001/webhook/agentmail', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-AgentMail-Signature': WEBHOOK_SECRET // In production, this would be a proper signature
      },
      body: JSON.stringify(testPayload)
    });
    
    const responseText = await response.text();
    
    if (response.ok) {
      console.log('✅ Webhook test successful!');
      console.log('Response:', responseText);
      console.log('\n📊 Check your app to see if the test invoice appears');
    } else {
      console.error('❌ Webhook test failed with status:', response.status);
      console.error('Response:', responseText);
    }
  } catch (error) {
    console.error('❌ Error testing webhook:', error.message);
    console.log('\n💡 Make sure your server is running: npm run server:dev');
  }
}

async function checkWebhookStatus() {
  console.log('\n📋 Checking current webhook configuration...\n');
  
  try {
    const webhookId = process.env.AGENTMAIL_WEBHOOK_ID || '9a6c5d18-e4ca-42b0-9a9e-6aa61b514327';
    
    const response = await fetch(`https://api.agentmail.to/v0/webhooks/${webhookId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('Webhook ID:', data.id);
      console.log('Webhook URL:', data.url);
      console.log('Inbox:', data.inbox);
      console.log('Events:', data.events?.join(', ') || 'all');
      console.log('Active:', data.active !== false ? '✅' : '❌');
      
      // Check if it's pointing to ngrok
      if (data.url?.includes('ngrok')) {
        console.log('\n⚠️  Webhook is pointing to ngrok URL');
        console.log('Make sure ngrok is running or update to production URL');
      }
    } else {
      console.error('Failed to get webhook info:', await response.text());
    }
  } catch (error) {
    console.error('Error checking webhook:', error);
  }
}

async function sendTestEmail() {
  console.log('\n📧 Sending test email to AgentMail...\n');
  
  // This would require setting up an email client
  // For now, just show instructions
  console.log('To test with a real email:');
  console.log('1. Send an email to: siftmail@agentmail.to');
  console.log('2. Attach a PDF invoice');
  console.log('3. Watch the server logs for webhook receipt');
  console.log('\nOr use a tool like curl to send directly to AgentMail API');
}

// Main menu
const command = process.argv[2];

console.log('🔧 Sift Webhook Test Utility\n');

switch(command) {
  case 'local':
    testLocalWebhook();
    break;
  case 'status':
    checkWebhookStatus();
    break;
  case 'email':
    sendTestEmail();
    break;
  default:
    console.log('Available commands:');
    console.log('  npm run test:webhook local  - Test local webhook endpoint');
    console.log('  npm run test:webhook status - Check webhook configuration');
    console.log('  npm run test:webhook email  - Instructions for sending test email');
    console.log('\nExample:');
    console.log('  node scripts/test-webhook.js local');
}