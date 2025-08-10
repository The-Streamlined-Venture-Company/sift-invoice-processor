#!/usr/bin/env node

import fetch from 'node-fetch';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const API_KEY = process.env.AGENTMAIL_API_KEY;
const INBOX_ID = 'siftmail@agentmail.to';
const WEBHOOK_URL = 'http://localhost:3001/webhook/agentmail';
const POLL_INTERVAL = 60000; // 1 minute
const WEBHOOK_TIMEOUT = 300000; // 5 minutes - if no webhook received, start polling

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

let lastWebhookTime = Date.now();
let processedMessageIds = new Set();
let pollingActive = false;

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

// Poll for new emails (backup method)
async function pollForEmails() {
  if (!pollingActive) return;
  
  try {
    console.log('📡 Polling for new emails (backup mode)...');
    
    const response = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/messages`, {
      headers: {
        'Authorization': `Bearer ${API_KEY}`
      }
    });
    
    const data = await response.json();
    
    if (data.messages && data.messages.length > 0) {
      // Process only recent messages (last 10 minutes)
      const tenMinutesAgo = Date.now() - 600000;
      
      for (const message of data.messages) {
        const messageTime = new Date(message.timestamp).getTime();
        
        // Skip old messages
        if (messageTime < tenMinutesAgo) continue;
        
        // Skip if already processed
        if (processedMessageIds.has(message.message_id)) continue;
        
        // Check database to avoid duplicates
        const alreadyProcessed = await isEmailProcessed(message.message_id);
        if (alreadyProcessed) {
          processedMessageIds.add(message.message_id);
          continue;
        }
        
        console.log(`📨 New email detected: ${message.subject}`);
        console.log(`   From: ${message.from?.[0]?.email || message.from}`);
        console.log(`   Attachments: ${message.attachments?.length || 0}`);
        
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
    }
  } catch (error) {
    console.error('❌ Polling error:', error.message);
  }
}

// Main monitoring loop
async function monitor() {
  console.log('🚀 Smart Email Monitor Started');
  console.log('📧 Monitoring inbox:', INBOX_ID);
  console.log('⚡ Primary mode: Webhook');
  console.log('🔄 Backup mode: Polling (activates if webhook fails)\n');
  
  setInterval(async () => {
    const webhookHealthy = await checkWebhookHealth();
    const timeSinceLastWebhook = Date.now() - lastWebhookTime;
    
    if (webhookHealthy && pollingActive) {
      console.log('✅ Webhook is working again, disabling polling backup');
      pollingActive = false;
    } else if (!webhookHealthy && !pollingActive && timeSinceLastWebhook > WEBHOOK_TIMEOUT) {
      console.log('⚠️ Webhook appears to be down, activating polling backup');
      pollingActive = true;
    }
    
    if (pollingActive) {
      await pollForEmails();
    }
    
    // Status update every 5 minutes
    if (Date.now() % 300000 < POLL_INTERVAL) {
      console.log(`📊 Status: ${pollingActive ? 'Polling (backup)' : 'Webhook (primary)'} | Last activity: ${new Date(lastWebhookTime).toLocaleTimeString()}`);
    }
  }, POLL_INTERVAL);
  
  // Initial check
  const webhookHealthy = await checkWebhookHealth();
  if (!webhookHealthy) {
    console.log('⚠️ No recent webhook activity detected, starting in polling mode');
    pollingActive = true;
    await pollForEmails();
  } else {
    console.log('✅ Webhook is active and healthy');
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Stopping Smart Email Monitor...');
  process.exit(0);
});

monitor().catch(console.error);