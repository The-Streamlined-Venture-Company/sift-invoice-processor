#!/usr/bin/env node

import fetch from 'node-fetch';
import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const API_KEY = process.env.AGENTMAIL_API_KEY;
const INBOX_ID = 'siftmail@agentmail.to';
const WEBHOOK_URL = 'http://localhost:3001/webhook/agentmail';
const POLL_INTERVAL = 60000; // 1 minute
const PROCESSED_IDS_FILE = path.join(__dirname, '.processed-thread-ids.json');

let processedThreadIds = new Set();

// Load processed IDs from file
async function loadProcessedIds() {
  try {
    const data = await fs.readFile(PROCESSED_IDS_FILE, 'utf8');
    const ids = JSON.parse(data);
    processedThreadIds = new Set(ids);
    console.log(`📂 Loaded ${processedThreadIds.size} previously processed thread IDs`);
  } catch (error) {
    // File doesn't exist yet, that's okay
    console.log('📂 No previous thread IDs found, starting fresh');
  }
}

// Save processed IDs to file
async function saveProcessedIds() {
  try {
    const ids = Array.from(processedThreadIds);
    await fs.writeFile(PROCESSED_IDS_FILE, JSON.stringify(ids, null, 2));
  } catch (error) {
    console.error('❌ Error saving processed IDs:', error.message);
  }
}

async function checkForNewEmails() {
  try {
    const response = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads`, {
      headers: {
        'Authorization': `Bearer ${API_KEY}`
      }
    });
    
    const data = await response.json();
    
    if (data.threads && data.threads.length > 0) {
      let newEmailCount = 0;
      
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
          
          // Send to webhook with proper attachment data AND message_id for duplicate detection
          const webhookData = {
            event: 'message.received',
            data: {
              thread_id: thread.thread_id,
              message_id: thread.thread_id, // Add this for duplicate detection!
              id: thread.thread_id, // Also add as 'id' for compatibility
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
          
          if (result.duplicate) {
            console.log(`⚠️  Already in database: ${thread.subject}`);
          } else {
            console.log(`✅ Processed: ${result.success ? 'Success' : 'Failed'}`);
            newEmailCount++;
          }
          
          processedThreadIds.add(thread.thread_id);
        }
      }
      
      if (newEmailCount > 0) {
        console.log(`📊 Processed ${newEmailCount} new email(s)`);
        // Save after processing new emails
        await saveProcessedIds();
      }
      
      // Keep only recent thread IDs to prevent file from growing too large
      if (processedThreadIds.size > 200) {
        const idsArray = Array.from(processedThreadIds);
        processedThreadIds = new Set(idsArray.slice(-100));
        await saveProcessedIds();
      }
    }
  } catch (error) {
    console.error('❌ Polling error:', error.message);
  }
}

async function startPolling() {
  console.log('🔄 Starting AgentMail polling service (with persistence)...');
  console.log(`📧 Monitoring inbox: ${INBOX_ID}`);
  console.log(`⏱️  Poll interval: ${POLL_INTERVAL / 1000} seconds`);
  
  // Load previously processed IDs
  await loadProcessedIds();
  
  // Initial check
  await checkForNewEmails();
  
  // Set up polling
  setInterval(checkForNewEmails, POLL_INTERVAL);
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n👋 Stopping polling service...');
  await saveProcessedIds();
  console.log('💾 Saved processed thread IDs');
  process.exit(0);
});

startPolling();