#!/usr/bin/env node
import fetch from 'node-fetch';
import dotenv from 'dotenv';
import readline from 'readline';
import { exec } from 'child_process';
import { promisify } from 'util';

dotenv.config();

const execAsync = promisify(exec);

const AGENTMAIL_API_KEY = "6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23";
const WEBHOOK_SECRET = process.env.AGENTMAIL_WEBHOOK_SECRET || "sift_webhook_secret_2025";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (prompt) => new Promise((resolve) => rl.question(prompt, resolve));

async function checkNgrok() {
  try {
    await execAsync('which ngrok');
    return true;
  } catch {
    return false;
  }
}

async function startNgrok() {
  console.log('Starting ngrok tunnel to port 3001...');
  
  // Start ngrok in background
  exec('ngrok http 3001', (error) => {
    if (error) {
      console.error('Failed to start ngrok:', error.message);
    }
  });
  
  // Wait for ngrok to start
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  // Get ngrok URL from API
  try {
    const response = await fetch('http://localhost:4040/api/tunnels');
    const data = await response.json();
    const tunnel = data.tunnels.find(t => t.proto === 'https');
    
    if (tunnel) {
      console.log(`✅ Ngrok tunnel created: ${tunnel.public_url}`);
      return tunnel.public_url;
    }
  } catch (error) {
    console.log('Could not get ngrok URL automatically.');
    console.log('Please check http://localhost:4040 for your ngrok URL');
  }
  
  return null;
}

async function registerWebhook(webhookUrl) {
  console.log('\n📧 Registering AgentMail webhook...');
  console.log(`Inbox: sift@agentmail.to`);
  console.log(`Webhook URL: ${webhookUrl}`);
  
  // Using the correct AgentMail API endpoint from docs
  const apiUrl = 'https://api.agentmail.to/webhooks/create';
  
  console.log(`\nCalling API endpoint: ${apiUrl}`);
  
  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        inbox_id: 'sift',  // The inbox ID
        url: webhookUrl,
        events: ['message.received'],  // Correct event name
        secret: WEBHOOK_SECRET
      })
    });
    
    const responseText = await response.text();
    
    if (response.ok) {
      const data = JSON.parse(responseText);
      console.log('\n✅ Webhook registered successfully!');
      console.log(JSON.stringify(data, null, 2));
      return true;
    } else {
      console.log(`❌ Failed (${response.status}): ${response.statusText}`);
      console.log('Response:', responseText);
      
      // Try alternate request format
      console.log('\nTrying alternate format...');
      const response2 = await fetch(apiUrl, {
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
      if (response2.ok) {
        console.log('\n✅ Webhook registered with alternate format!');
        console.log(response2Text);
        return true;
      } else {
        console.log(`❌ Alternate also failed (${response2.status})`);
        console.log('Response:', response2Text);
      }
    }
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
  }
  
  return false;
}

async function main() {
  console.log('=' + '='.repeat(50));
  console.log('AGENTMAIL WEBHOOK SETUP FOR SIFT');
  console.log('=' + '='.repeat(50));
  
  const mode = await question('\nSetup mode:\n1. Local development (with ngrok)\n2. Production URL\n3. Skip (already configured)\n\nChoose (1/2/3): ');
  
  if (mode === '3') {
    console.log('\n✅ Skipping webhook setup');
    rl.close();
    return;
  }
  
  let webhookUrl;
  
  if (mode === '1') {
    // Local development mode
    const hasNgrok = await checkNgrok();
    
    if (!hasNgrok) {
      console.log('\n⚠️  Ngrok not found. Installing...');
      try {
        await execAsync('brew install ngrok');
        console.log('✅ Ngrok installed');
      } catch {
        console.log('❌ Could not install ngrok. Please install manually:');
        console.log('   brew install ngrok');
        rl.close();
        return;
      }
    }
    
    const ngrokUrl = await startNgrok();
    
    if (ngrokUrl) {
      webhookUrl = `${ngrokUrl}/webhook/agentmail`;
    } else {
      const manualUrl = await question('\nEnter your ngrok HTTPS URL (e.g., https://abc123.ngrok.io): ');
      webhookUrl = `${manualUrl}/webhook/agentmail`;
    }
  } else if (mode === '2') {
    // Production mode
    const prodUrl = await question('\nEnter your production domain (e.g., sift.is): ');
    webhookUrl = `https://${prodUrl}/webhook/agentmail`;
  }
  
  // Register the webhook
  const success = await registerWebhook(webhookUrl);
  
  if (!success) {
    console.log('\n⚠️  Could not register webhook automatically.');
    console.log('\nManual setup instructions:');
    console.log('1. Check AgentMail documentation for correct API endpoint');
    console.log('2. Use Postman or curl to register webhook manually');
    console.log('3. Or contact AgentMail support\n');
    console.log('Webhook details to use:');
    console.log(`  Inbox: sift`);
    console.log(`  URL: ${webhookUrl}`);
    console.log(`  Secret: ${WEBHOOK_SECRET}`);
    console.log(`  API Key: ${AGENTMAIL_API_KEY.substring(0, 20)}...`);
  }
  
  console.log('\n' + '='.repeat(50));
  console.log('Next steps:');
  console.log('1. Make sure the app is running: npm run dev');
  console.log('2. Send a test email to: sift@agentmail.to');
  console.log('3. Check dashboard at: http://localhost:5174');
  console.log('=' + '='.repeat(50));
  
  rl.close();
}

// Run the setup
main().catch(console.error);