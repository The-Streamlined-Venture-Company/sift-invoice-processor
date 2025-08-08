import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const AGENTMAIL_WEBHOOK_SECRET = process.env.AGENTMAIL_WEBHOOK_SECRET;

async function setupAgentMailWebhook() {
  try {
    console.log('🔧 Setting up AgentMail webhook...');
    
    // For development, use ngrok or similar to expose local webhook
    const webhookUrl = process.env.NODE_ENV === 'production' 
      ? 'https://sift.is/webhook/agentmail'
      : 'http://localhost:3001/webhook/agentmail';
    
    console.log(`📍 Webhook URL: ${webhookUrl}`);
    console.log(`📧 Inbox: sift@agentmail.to`);
    
    // AgentMail webhook configuration would go here
    // Since we don't have the exact AgentMail API docs, this is a placeholder
    const response = await fetch('https://api.agentmail.to/v1/webhooks', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        inbox: 'sift',
        url: webhookUrl,
        events: ['email.received'],
        secret: AGENTMAIL_WEBHOOK_SECRET
      })
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ Webhook configured successfully!');
      console.log('Webhook ID:', data.id);
    } else {
      console.error('❌ Failed to configure webhook:', await response.text());
    }
    
  } catch (error) {
    console.error('❌ Error setting up AgentMail:', error);
  }
}

// For local testing, you can use this to test the webhook endpoint
async function testWebhook() {
  console.log('\n🧪 Testing local webhook endpoint...');
  
  const testPayload = {
    from: 'test@example.com',
    to: 'sift@agentmail.to',
    subject: 'Test Invoice #12345',
    body: 'This is a test email with an invoice.',
    html: '<p>This is a test email with an invoice.</p>',
    headers: {},
    messageId: 'test-' + Date.now(),
    attachments: []
  };
  
  try {
    const response = await fetch('http://localhost:3001/webhook/agentmail', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-AgentMail-Signature': 'test-signature'
      },
      body: JSON.stringify(testPayload)
    });
    
    if (response.ok) {
      console.log('✅ Webhook test successful!');
      console.log('Response:', await response.json());
    } else {
      console.error('❌ Webhook test failed:', await response.text());
    }
  } catch (error) {
    console.error('❌ Error testing webhook:', error);
  }
}

// Run setup
setupAgentMailWebhook();

// Uncomment to test the webhook locally
// setTimeout(testWebhook, 2000);