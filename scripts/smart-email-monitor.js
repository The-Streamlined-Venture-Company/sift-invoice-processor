#!/usr/bin/env node

import fetch from 'node-fetch';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const API_KEY = process.env.AGENTMAIL_API_KEY;
const INBOX_ID = 'siftmail@agentmail.to';
const WEBHOOK_URL = 'http://localhost:3001/webhook/agentmail';
const POLL_INTERVAL = 30000; // 30 seconds - more frequent polling
const WEBHOOK_TIMEOUT = 60000; // 1 minute - quicker fallback to polling

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

let lastWebhookTime = Date.now();
let processedMessageIds = new Set();

// Monitor webhook activity by checking database
async function checkWebhookHealth() {
  try {
    const fiveMinutesAgo = new Date(Date.now() - WEBHOOK_TIMEOUT).toISOString();
    
    const { data, error } = await supabase
      .from('processed_emails')
      .select('created_at')
      .gte('created_at', fiveMinutesAgo)
      .order('created_at', { ascending: false })
      .limit(1);
    
    if (data && data.length > 0) {
      lastWebhookTime = Date.now();
      return true; // Webhook is working
    }
    
    return false; // No recent webhook activity
  } catch (error) {
    console.error('Error checking webhook health:', error.message);
    return false;
  }
}

// Check if email already processed
async function isEmailProcessed(messageId) {
  try {
    const { data, error } = await supabase
      .from('processed_emails')
      .select('id')
      .eq('email_message_id', messageId)
      .limit(1);
    
    if (error) {
      console.error('Error checking processed status:', error);
      return false;
    }
    
    return data && data.length > 0;
  } catch (error) {
    console.error('Exception checking processed status:', error);
    return false;
  }
}

// Poll for new emails (runs continuously)
async function pollForEmails() {
  try {
    console.log('📡 Checking for new emails...');
    
    const response = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/messages`, {
      headers: {
        'Authorization': `Bearer ${API_KEY}`
      }
    });
    
    const data = await response.json();
    
    if (data.messages && data.messages.length > 0) {
      // Process only recent messages (last 30 minutes)
      const thirtyMinutesAgo = Date.now() - 1800000;
      let newEmailsFound = 0;
      let alreadyProcessed = 0;
      
      for (const message of data.messages) {
        const messageTime = new Date(message.timestamp).getTime();
        
        // Skip old messages
        if (messageTime < thirtyMinutesAgo) continue;
        
        // Skip if already processed in memory (but allow reprocessing for recent failures)
        if (processedMessageIds.has(message.message_id)) {
          // Check if it was actually saved to database
          const isInDatabase = await isEmailProcessed(message.message_id);
          if (isInDatabase) {
            alreadyProcessed++;
            continue;
          }
          // If not in database, allow reprocessing
          console.log(`   ⚠️ Reprocessing failed email: ${message.subject}`);
          processedMessageIds.delete(message.message_id);
        }
        
        // Check database to avoid duplicates
        const isAlreadyProcessed = await isEmailProcessed(message.message_id);
        if (isAlreadyProcessed) {
          processedMessageIds.add(message.message_id);
          alreadyProcessed++;
          continue;
        }
        
        newEmailsFound++;
        console.log(`📨 New email detected: ${message.subject}`);
        console.log(`   From: ${message.from?.[0]?.email || message.from}`);
        console.log(`   Message ID: ${message.message_id}`);
        console.log(`   Attachments: ${message.attachments?.length || 0}`);
        
        // Log the message structure to understand what we're getting
        console.log(`   Full message structure:`, JSON.stringify(message, null, 2).substring(0, 1000));
        
        // Send to webhook
        const webhookData = {
          event: 'message.received',
          data: {
            id: message.message_id,
            thread_id: message.thread_id,
            message_id: message.message_id,
            from: message.from || [],
            to: message.to || [{ email: INBOX_ID }],
            subject: message.subject,
            text: message.text || message.snippet || '',
            attachments: message.attachments || []
          }
        };
        
        console.log(`   Webhook data being sent:`, JSON.stringify(webhookData, null, 2).substring(0, 1000));
        
        try {
          const webhookResponse = await fetch(WEBHOOK_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(webhookData)
          });
          
          const result = await webhookResponse.json();
          
          if (result.success) {
            console.log(`   ✅ Processed successfully`);
            processedMessageIds.add(message.message_id);
            
            // Keep set size manageable
            if (processedMessageIds.size > 100) {
              const idsArray = Array.from(processedMessageIds);
              processedMessageIds = new Set(idsArray.slice(-50));
            }
          } else {
            console.log(`   ⚠️ Processing failed: ${result.error || result.message}`);
          }
        } catch (error) {
          console.error(`   ❌ Error sending to webhook: ${error.message}`);
        }
      }
      
      // Show summary
      if (newEmailsFound > 0) {
        console.log(`   ✅ Processed ${newEmailsFound} new email(s)`);
      } else if (alreadyProcessed > 0) {
        console.log(`   ℹ️ Found ${alreadyProcessed} already processed email(s), nothing new`);
      } else {
        console.log(`   ℹ️ No recent emails found`);
      }
    } else {
      console.log(`   ℹ️ Inbox is empty`);
    }
  } catch (error) {
    console.error('❌ Polling error:', error.message);
  }
}

// Main monitoring loop
async function monitor() {
  console.log('🚀 Smart Email Monitor Started');
  console.log('📧 Monitoring inbox:', INBOX_ID);
  console.log('⚡ Mode: Dual (Webhook + Polling with deduplication)');
  console.log('🔄 Checking for new emails every 30 seconds\n');
  
  // ALWAYS poll regardless of webhook status - this ensures we never miss emails
  setInterval(async () => {
    // Always poll for emails
    await pollForEmails();
    
    // Status update every 2 minutes
    if (Date.now() % 120000 < POLL_INTERVAL) {
      const processedCount = processedMessageIds.size;
      console.log(`📊 Status: Active | Processed IDs in memory: ${processedCount} | Time: ${new Date().toLocaleTimeString()}`);
    }
  }, POLL_INTERVAL);
  
  // Initial poll
  console.log('🔍 Initial check for unprocessed emails...');
  await pollForEmails();
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Stopping Smart Email Monitor...');
  process.exit(0);
});

monitor().catch(console.error);