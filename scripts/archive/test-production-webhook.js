#!/usr/bin/env node

import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY || '6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23';
const WEBHOOK_URL = 'http://localhost:3001/webhook/agentmail';

async function testProductionWebhook(emailSubject) {
  console.log('🚀 Testing production webhook flow...\n');
  
  // Get the email from AgentMail
  const inboxId = 'siftmail@agentmail.to';
  
  // Find the specific email
  const messagesResponse = await fetch(`https://api.agentmail.to/v0/inboxes/${inboxId}/messages`, {
    headers: {
      'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
      'Accept': 'application/json'
    }
  });
  
  if (!messagesResponse.ok) {
    console.error('Failed to fetch messages:', messagesResponse.status);
    return;
  }
  
  const messagesData = await messagesResponse.json();
  const targetMessage = messagesData.messages?.find(msg => 
    msg.subject?.includes(emailSubject)
  );
  
  if (!targetMessage) {
    console.error(`❌ Could not find email with subject containing: ${emailSubject}`);
    console.log('\nAvailable emails:');
    messagesData.messages?.slice(0, 5).forEach(m => {
      console.log(`  - ${m.subject}`);
    });
    return;
  }
  
  console.log('✅ Found email:');
  console.log('   Subject:', targetMessage.subject);
  console.log('   From:', targetMessage.from?.[0]?.email || targetMessage.from);
  console.log('   Message ID:', targetMessage.message_id);
  console.log('   Thread ID:', targetMessage.thread_id);
  console.log('   Attachments:', targetMessage.attachments?.length || 0);
  
  if (targetMessage.attachments?.length > 0) {
    console.log('\n📎 Attachments:');
    targetMessage.attachments.forEach((att, i) => {
      console.log(`   ${i+1}. ${att.filename} (${att.content_type})`);
    });
  }
  
  // Simulate the webhook that AgentMail would send
  console.log('\n📤 Sending webhook to:', WEBHOOK_URL);
  
  // Extract just the email address from the from field
  let fromEmail = 'unknown@email.com';
  if (targetMessage.from) {
    if (Array.isArray(targetMessage.from) && targetMessage.from[0]) {
      fromEmail = targetMessage.from[0].email || targetMessage.from[0];
    } else if (typeof targetMessage.from === 'string') {
      // Extract email from "Name <email@domain.com>" format
      const match = targetMessage.from.match(/<(.+)>/);
      fromEmail = match ? match[1] : targetMessage.from;
    }
  }
  
  const webhookPayload = {
    event: 'message.received',
    data: {
      id: targetMessage.message_id,
      thread_id: targetMessage.thread_id,
      message_id: targetMessage.message_id,
      from: [{ email: fromEmail }],
      to: [{ email: inboxId }],
      subject: targetMessage.subject,
      text: targetMessage.text || targetMessage.snippet || '',
      html: targetMessage.html || '',
      attachments: targetMessage.attachments || [],
      inbox_id: inboxId
    }
  };
  
  console.log('   Payload size:', JSON.stringify(webhookPayload).length, 'bytes');
  
  const webhookResponse = await fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(webhookPayload)
  });
  
  const result = await webhookResponse.json();
  
  if (result.success) {
    console.log('\n✅ Webhook processed successfully!');
    console.log('   Process ID:', result.processedId);
    console.log('   Message:', result.message);
    
    // Wait a bit for processing
    console.log('\n⏳ Waiting for email processing...');
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // Check the results
    console.log('\n📊 Checking results...');
    const invoicesResponse = await fetch('http://localhost:3001/api/invoices');
    const invoicesData = await invoicesResponse.json();
    
    console.log(`   Total invoices in system: ${invoicesData.count}`);
    if (invoicesData.invoices?.length > 0) {
      console.log('\n   Latest invoices:');
      invoicesData.invoices.slice(0, 5).forEach(inv => {
        console.log(`     - ${inv.vendor}: ${inv.currency} ${inv.total} (${inv.invoice_number})`);
      });
    }
  } else {
    console.error('\n❌ Webhook failed:', result.error || result.message);
  }
}

// Get the email subject from command line or use default
const emailSubject = process.argv[2] || 'Crown Gas';

console.log(`🔍 Looking for email containing: "${emailSubject}"\n`);

testProductionWebhook(emailSubject).catch(console.error);