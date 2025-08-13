#!/usr/bin/env node

import { spawn, exec } from 'child_process';
import fetch from 'node-fetch';
import dotenv from 'dotenv';
import { promisify } from 'util';

dotenv.config();

const execAsync = promisify(exec);
const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const WEBHOOK_ID = process.env.AGENTMAIL_WEBHOOK_ID || '9a6c5d18-e4ca-42b0-9a9e-6aa61b514327';
const PORT = process.env.PORT || 3001;

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function checkNgrokInstalled() {
  try {
    await execAsync('which ngrok');
    return true;
  } catch {
    logger.info('❌ ngrok is not installed.');
    logger.info('📦 Install with: brew install ngrok');
    logger.info('   or download from: https://ngrok.com/download');
    return false;
  }
}

async function getNgrokUrl() {
  try {
    // ngrok exposes a local API on port 4040
    const response = await fetch('http://localhost:4040/api/tunnels');
    const data = await response.json();
    
    if (data.tunnels && data.tunnels.length > 0) {
      const tunnel = data.tunnels.find(t => t.proto === 'https') || data.tunnels[0];
      return tunnel.public_url;
    }
  } catch (error) {
    // ngrok API not available yet
  }
  return null;
}

async function updateAgentMailWebhook(webhookUrl) {
  try {
    logger.info(`📮 Updating AgentMail webhook to: ${webhookUrl}`);
    
    const response = await fetch(`https://api.agentmail.to/v0/webhooks/${WEBHOOK_ID}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        url: `${webhookUrl}/webhook/agentmail`
      })
    });
    
    if (response.ok) {
      logger.info('✅ AgentMail webhook updated successfully!');
      return true;
    } else {
      console.error('❌ Failed to update webhook:', await response.text());
      return false;
    }
  } catch (error) {
    logger.error('❌ Error updating webhook:', error);
    return false;
  }
}

async function startNgrok() {
  logger.info(`🚇 Starting ngrok tunnel on port ${PORT}...`);
  
  // Kill any existing ngrok processes
  try {
    await execAsync('pkill -f ngrok');
    await sleep(1000);
  } catch {
    // No existing ngrok process
  }
  
  // Start ngrok in the background
  const ngrok = spawn('ngrok', ['http', PORT.toString()], {
    detached: false,
    stdio: 'ignore'
  });
  
  // Wait for ngrok to start and get URL
  let attempts = 0;
  let ngrokUrl = null;
  
  while (attempts < 10 && !ngrokUrl) {
    await sleep(2000);
    ngrokUrl = await getNgrokUrl();
    attempts++;
  }
  
  if (ngrokUrl) {
    logger.info(`✅ ngrok tunnel established: ${ngrokUrl}`);
    return { url: ngrokUrl, process: ngrok };
  } else {
    logger.error('❌ Failed to get ngrok URL');
    ngrok.kill();
    return null;
  }
}

async function main() {
  logger.info('🚀 Starting local webhook development environment...\n');
  
  // Check if ngrok is installed
  if (!await checkNgrokInstalled()) {
    process.exit(1);
  }
  
  // Check if server is running
  try {
    const response = await fetch(`http://localhost:${PORT}/api/health`);
    if (!response.ok) {
      logger.info(`⚠️  Server not responding on port ${PORT}`);
      logger.info('💡 Start your server first: npm run dev:server');
      process.exit(1);
    }
  } catch {
    logger.info(`⚠️  Server not running on port ${PORT}`);
    logger.info('💡 Start your server first: npm run dev:server');
    logger.info('\n Or run everything together: npm run dev:all');
    process.exit(1);
  }
  
  // Start ngrok
  const ngrokResult = await startNgrok();
  if (!ngrokResult) {
    process.exit(1);
  }
  
  // Update AgentMail webhook
  const updated = await updateAgentMailWebhook(ngrokResult.url);
  if (!updated) {
    logger.info('⚠️  Webhook update failed, but ngrok is running');
    logger.info('📝 You can manually update it with:');
    logger.info(`   node scripts/update-agentmail-webhook.js update ${ngrokResult.url}/webhook/agentmail`);
  }
  
  console.log('\n' + '='.repeat(60));
  logger.info('📧 Send emails to: siftmail@agentmail.to');
  logger.info(`🔗 Webhook URL: ${ngrokResult.url}/webhook/agentmail`);
  logger.info(`📊 ngrok dashboard: http://localhost:4040`);
  console.log('='.repeat(60));
  logger.info('\n👀 Watching for webhooks... (Press Ctrl+C to stop)\n');
  
  // Handle cleanup on exit
  process.on('SIGINT', () => {
    logger.info('\n🛑 Shutting down ngrok...');
    ngrokResult.process.kill();
    process.exit(0);
  });
  
  // Keep the process running
  process.stdin.resume();
}

main().catch(error => {
  logger.error('❌ Fatal error:', error);
  process.exit(1);
});