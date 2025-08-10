#!/usr/bin/env node

/**
 * Webhook Recovery & Health Check Script
 * 
 * This script:
 * 1. Checks if webhooks are working
 * 2. Processes any missed emails
 * 3. Can be run manually or via cron job
 */

import fetch from 'node-fetch';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const AGENTMAIL_INBOX = process.env.AGENTMAIL_INBOX || 'siftmail@agentmail.to';
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// Check if we've processed emails recently
async function checkWebhookHealth() {
  console.log('🏥 Checking webhook health...\n');
  
  try {
    // Get the most recent processed email
    const { data: recentEmail, error } = await supabase
      .from('emails')
      .select('created_at, email_from, subject')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();
    
    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows
      console.error('Database error:', error);
      return false;
    }
    
    if (!recentEmail) {
      console.log('⚠️  No emails processed yet');
      return false;
    }
    
    const lastProcessed = new Date(recentEmail.created_at);
    const now = new Date();
    const hoursSinceLastEmail = (now - lastProcessed) / (1000 * 60 * 60);
    
    console.log(`📧 Last email processed: ${lastProcessed.toLocaleString()}`);
    console.log(`   Subject: ${recentEmail.subject}`);
    console.log(`   From: ${recentEmail.email_from}`);
    console.log(`   Hours ago: ${hoursSinceLastEmail.toFixed(1)}\n`);
    
    if (hoursSinceLastEmail < 24) {
      console.log('✅ Webhooks appear to be working');
      return true;
    } else {
      console.log('⚠️  No emails processed in 24+ hours');
      return false;
    }
  } catch (error) {
    console.error('Error checking health:', error);
    return false;
  }
}

// Fetch unprocessed emails from AgentMail
async function fetchMissedEmails() {
  console.log('🔍 Checking for unprocessed emails...\n');
  
  try {
    // Get emails from the last 7 days
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    // Fetch messages from AgentMail
    const response = await fetch(
      `https://api.agentmail.to/v0/inboxes/${AGENTMAIL_INBOX}/messages?limit=50`,
      {
        headers: {
          'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
        }
      }
    );
    
    if (!response.ok) {
      throw new Error(`AgentMail API error: ${response.status}`);
    }
    
    const data = await response.json();
    const messages = data.messages || [];
    
    console.log(`📬 Found ${messages.length} recent messages in AgentMail\n`);
    
    // Check which ones we've already processed
    const unprocessed = [];
    for (const message of messages) {
      const { data: existing } = await supabase
        .from('emails')
        .select('id')
        .eq('message_id', message.id)
        .single();
      
      if (!existing) {
        unprocessed.push(message);
      }
    }
    
    console.log(`📋 Unprocessed emails: ${unprocessed.length}\n`);
    
    return unprocessed;
  } catch (error) {
    console.error('Error fetching emails:', error);
    return [];
  }
}

// Process missed emails
async function processMissedEmails(emails) {
  if (emails.length === 0) {
    console.log('✨ All emails are processed!\n');
    return;
  }
  
  console.log(`⚙️  Processing ${emails.length} missed emails...\n`);
  
  for (const email of emails) {
    console.log(`📧 Processing: ${email.subject}`);
    console.log(`   From: ${email.from}`);
    console.log(`   Date: ${new Date(email.received_at).toLocaleString()}`);
    
    try {
      // Send to local webhook endpoint for processing
      const webhookPayload = {
        event: 'message.received',
        data: {
          id: email.id,
          thread_id: email.thread_id,
          message_id: email.id,
          from: email.from,
          to: email.to,
          subject: email.subject,
          text: email.text || email.body,
          html: email.html,
          received_at: email.received_at,
          attachments: email.attachments || []
        }
      };
      
      const response = await fetch('http://localhost:3001/webhook/agentmail', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-AgentMail-Signature': process.env.AGENTMAIL_WEBHOOK_SECRET
        },
        body: JSON.stringify(webhookPayload)
      });
      
      if (response.ok) {
        console.log(`   ✅ Processed successfully\n`);
      } else {
        console.error(`   ❌ Processing failed: ${response.status}\n`);
      }
      
      // Add delay to avoid overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 2000));
      
    } catch (error) {
      console.error(`   ❌ Error: ${error.message}\n`);
    }
  }
}

// Main recovery flow
async function main() {
  console.log('🚀 Webhook Recovery System\n');
  console.log('='.repeat(50) + '\n');
  
  // Check webhook health
  const isHealthy = await checkWebhookHealth();
  
  // Always check for missed emails
  const missedEmails = await fetchMissedEmails();
  
  if (missedEmails.length > 0) {
    console.log('⚠️  Found unprocessed emails - recovering...\n');
    await processMissedEmails(missedEmails);
  }
  
  // Summary
  console.log('='.repeat(50));
  console.log('\n📊 Summary:');
  console.log(`   Webhook Status: ${isHealthy ? '✅ Healthy' : '⚠️  May be down'}`);
  console.log(`   Emails Recovered: ${missedEmails.length}`);
  
  if (!isHealthy && missedEmails.length === 0) {
    console.log('\n💡 Tip: No recent emails. Send a test email to verify webhooks.');
  }
  
  console.log('\n✨ Recovery check complete!\n');
}

// Handle command line arguments
const command = process.argv[2];

if (command === '--watch') {
  // Run continuously every 30 minutes
  console.log('👀 Running in watch mode (checks every 30 minutes)\n');
  main(); // Run immediately
  setInterval(main, 30 * 60 * 1000); // Then every 30 minutes
} else if (command === '--help') {
  console.log('📚 Webhook Recovery System\n');
  console.log('Usage:');
  console.log('  node scripts/check-and-recover.js        # Run once');
  console.log('  node scripts/check-and-recover.js --watch # Run continuously');
  console.log('\nThis script:');
  console.log('  1. Checks if webhooks are healthy');
  console.log('  2. Finds any unprocessed emails');
  console.log('  3. Processes them through the local webhook');
} else {
  main().catch(console.error);
}