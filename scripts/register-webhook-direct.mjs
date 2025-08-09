#!/usr/bin/env node
import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

const AGENTMAIL_API_KEY = "6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23";

async function registerWebhook() {
  console.log('📧 Registering AgentMail webhook...');
  
  // For production, use your actual domain
  const webhookUrl = 'https://sift.is/webhook/agentmail';
  
  console.log(`Webhook URL: ${webhookUrl}`);
  console.log(`Inbox: sift@agentmail.to`);
  
  // Try the correct AgentMail API endpoint
  const apiUrl = 'https://api.agentmail.to/webhooks/create';
  
  console.log(`\nCalling: ${apiUrl}`);
  
  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        inbox_id: 'sift',
        url: webhookUrl,
        events: ['message.received']
      })
    });
    
    const responseText = await response.text();
    console.log(`Response Status: ${response.status}`);
    console.log(`Response: ${responseText}`);
    
    if (!response.ok) {
      // Try alternate format
      console.log('\n🔄 Trying alternate format...');
      
      const response2 = await fetch('https://api.agentmail.to/webhooks', {
        method: 'POST',
        headers: {
          'X-API-Key': AGENTMAIL_API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          inbox: 'sift',
          webhook_url: webhookUrl,
          events: ['email.received', 'message.received']
        })
      });
      
      const response2Text = await response2.text();
      console.log(`Alternate Status: ${response2.status}`);
      console.log(`Alternate Response: ${response2Text}`);
    }
    
  } catch (error) {
    console.error('Error:', error);
  }
  
  console.log('\n========================================');
  console.log('If webhook registration failed:');
  console.log('1. Check AgentMail documentation at https://docs.agentmail.to');
  console.log('2. Contact support@agentmail.to for help');
  console.log('3. Manually register using their dashboard');
  console.log('\nWebhook details:');
  console.log(`  Inbox: sift@agentmail.to`);
  console.log(`  URL: ${webhookUrl}`);
  console.log(`  API Key: ${AGENTMAIL_API_KEY.substring(0, 20)}...`);
  console.log('========================================');
}

// Run the registration
registerWebhook().catch(console.error);