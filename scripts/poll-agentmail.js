#!/usr/bin/env node

import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

const API_KEY = process.env.AGENTMAIL_API_KEY;
const INBOX_ID = 'siftmail@agentmail.to';
const WEBHOOK_URL = 'http://localhost:3001/webhook/agentmail';
const POLL_INTERVAL = 60000; // 1 minute

let processedThreadIds = new Set();

async function checkForNewEmails() {
  try {
    const response = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads`, {
      headers: {
        'Authorization': `Bearer ${API_KEY}`
      }
    });
    
    const data = await response.json();
    
    if (data.threads && data.threads.length > 0) {
      for (const thread of data.threads) {
        if (!processedThreadIds.has(thread.thread_id)) {
          console.log(`📨 New email detected: ${thread.subject}`);
          
          // Get full thread details
          const threadResponse = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads/${thread.thread_id}`, {
            headers: {
              'Authorization': `Bearer ${API_KEY}`
            }
          });
          
          const threadData = await threadResponse.json();
          
          // Send to webhook with proper attachment data
          const webhookData = {
            event: 'message.received',
            data: {
              thread_id: thread.thread_id,
              from: thread.senders?.map(s => ({ email: s.match(/<(.+)>/)?.[1] || s })) || [],
              to: [{ email: INBOX_ID }],
              subject: thread.subject,
              text: threadData.preview || '',
              attachments: threadData.attachments || threadData.messages?.[0]?.attachments || []
            }
          };
          
          const webhookResponse = await fetch(WEBHOOK_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(webhookData)
          });
          
          const result = await webhookResponse.json();
          console.log(`✅ Processed: ${result.success ? 'Success' : 'Failed'}`);
          
          processedThreadIds.add(thread.thread_id);
        }
      }
      
      // Keep only recent thread IDs to prevent memory growth
      if (processedThreadIds.size > 100) {
        const idsArray = Array.from(processedThreadIds);
        processedThreadIds = new Set(idsArray.slice(-50));
      }
    }
  } catch (error) {
    console.error('❌ Polling error:', error.message);
  }
}

async function startPolling() {
  console.log('🔄 Starting AgentMail polling service...');
  console.log(`📧 Monitoring inbox: ${INBOX_ID}`);
  console.log(`⏱️  Poll interval: ${POLL_INTERVAL / 1000} seconds`);
  
  // Initial check
  await checkForNewEmails();
  
  // Set up polling
  setInterval(checkForNewEmails, POLL_INTERVAL);
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Stopping polling service...');
  process.exit(0);
});

startPolling();