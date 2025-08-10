#!/usr/bin/env node

import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const WEBHOOK_ID = process.env.AGENTMAIL_WEBHOOK_ID || '9a6c5d18-e4ca-42b0-9a9e-6aa61b514327';
const WEBHOOK_SECRET = process.env.AGENTMAIL_WEBHOOK_SECRET || 'whsec_/W2YOtkyXm43AwiHmIBdtvAmxMC4SgpP';

async function updateWebhook(webhookUrl) {
  try {
    console.log('🔧 Updating AgentMail webhook...');
    console.log(`📍 Webhook ID: ${WEBHOOK_ID}`);
    console.log(`📍 New URL: ${webhookUrl}`);
    
    // Update existing webhook
    const response = await fetch(`https://api.agentmail.to/v0/webhooks/${WEBHOOK_ID}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        url: webhookUrl
      })
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ Webhook updated successfully!');
      console.log('Webhook details:', data);
    } else {
      const error = await response.text();
      console.error('❌ Failed to update webhook:', response.status, error);
      
      // If update fails, try to get current webhook info
      console.log('\n📋 Attempting to get current webhook info...');
      await getWebhookInfo();
    }
    
  } catch (error) {
    console.error('❌ Error updating webhook:', error);
  }
}

async function getWebhookInfo() {
  try {
    const response = await fetch(`https://api.agentmail.to/v0/webhooks/${WEBHOOK_ID}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('Current webhook info:', JSON.stringify(data, null, 2));
    } else {
      console.error('Failed to get webhook info:', response.status, await response.text());
    }
  } catch (error) {
    console.error('Error getting webhook info:', error);
  }
}

async function listWebhooks() {
  try {
    console.log('\n📋 Listing all webhooks for siftmail@agentmail.to...');
    
    const response = await fetch('https://api.agentmail.to/v0/webhooks', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('All webhooks:', JSON.stringify(data, null, 2));
    } else {
      console.error('Failed to list webhooks:', response.status, await response.text());
    }
  } catch (error) {
    console.error('Error listing webhooks:', error);
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
const command = args[0];

if (command === 'update') {
  const url = args[1];
  if (!url) {
    console.error('❌ Please provide a webhook URL');
    console.log('Usage: node update-agentmail-webhook.js update <webhook-url>');
    console.log('Example: node update-agentmail-webhook.js update https://your-ngrok-url.ngrok-free.app/webhook/agentmail');
    process.exit(1);
  }
  updateWebhook(url);
} else if (command === 'info') {
  getWebhookInfo();
} else if (command === 'list') {
  listWebhooks();
} else {
  console.log('📚 AgentMail Webhook Manager');
  console.log('');
  console.log('Commands:');
  console.log('  update <url>  - Update webhook URL');
  console.log('  info         - Get current webhook info');
  console.log('  list         - List all webhooks');
  console.log('');
  console.log('Examples:');
  console.log('  node scripts/update-agentmail-webhook.js update https://your-ngrok.ngrok-free.app/webhook/agentmail');
  console.log('  node scripts/update-agentmail-webhook.js info');
  console.log('  node scripts/update-agentmail-webhook.js list');
}