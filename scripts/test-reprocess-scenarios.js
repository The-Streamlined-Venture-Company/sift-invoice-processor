#!/usr/bin/env node

/**
 * Delete and reprocess test scenarios
 */

import { supabase } from '../src/utils/supabaseServer.js';
import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

const WEBHOOK_URL = 'http://localhost:3001/webhook/agentmail';

async function deleteAndReprocess() {
  console.log('🧪 Testing invoice processing scenarios...\n');
  
  // Test cases to delete and reprocess
  const testCases = [
    {
      id: 'e7fc191b-3553-47d2-b70e-50e7c9a4f130',
      type: 'Single PDF with one invoice',
      subject: 'Chelsea Upholstery invoice'
    },
    {
      id: '60a84305-4c5f-4236-9bdf-00edbe5d70ab', 
      type: 'Single PDF with multiple invoices',
      subject: 'Testing (2 invoices)'
    }
  ];
  
  for (const testCase of testCases) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Testing: ${testCase.type}`);
    console.log(`Subject: ${testCase.subject}`);
    console.log('='.repeat(60));
    
    // Get the email data first
    const { data: email, error: fetchError } = await supabase
      .from('processed_emails')
      .select('*')
      .eq('id', testCase.id)
      .single();
      
    if (fetchError || !email) {
      console.log('❌ Email not found:', testCase.id);
      continue;
    }
    
    // Save the message ID for reprocessing
    const messageId = email.email_message_id;
    const threadId = email.email_thread_id;
    
    console.log(`📧 Email found:`)
    console.log(`   Message ID: ${messageId}`);
    console.log(`   From: ${email.email_from}`);
    console.log(`   Current status: ${email.processing_status}`);
    
    // Check current extraction
    if (email.extracted_data) {
      const data = email.extracted_data.data || email.extracted_data;
      console.log(`\n📊 Current extraction:`);
      console.log(`   Vendor: ${data.vendor || data.vendor_name || 'N/A'}`);
      console.log(`   Customer: ${email.customer_name || 'NOT EXTRACTED'}`);
      console.log(`   Customer Address: ${email.customer_address || 'NOT EXTRACTED'}`);
      console.log(`   Bank: ${email.bank || 'N/A'}`);
      console.log(`   Account: ${email.account_number || 'N/A'}`);
    }
    
    // Delete the email record
    console.log(`\n🗑️  Deleting email record...`);
    const { error: deleteError } = await supabase
      .from('processed_emails')
      .delete()
      .eq('id', testCase.id);
      
    if (deleteError) {
      console.log('❌ Delete failed:', deleteError.message);
      continue;
    }
    
    console.log('✅ Email deleted successfully');
    
    // Trigger reprocessing via webhook
    console.log('\n🔄 Triggering reprocessing via webhook...');
    
    const webhookPayload = {
      messageId: messageId,
      threadId: threadId || messageId,
      subject: email.email_subject,
      from: email.email_from,
      to: 'siftmail@agentmail.to',
      timestamp: new Date().toISOString(),
      attachments: email.attachments || []
    };
    
    try {
      const response = await fetch(WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-AgentMail-Signature': 'test-signature'
        },
        body: JSON.stringify(webhookPayload)
      });
      
      if (response.ok) {
        console.log('✅ Webhook triggered successfully');
        
        // Wait for processing
        console.log('⏳ Waiting 10 seconds for processing...');
        await new Promise(resolve => setTimeout(resolve, 10000));
        
        // Check the new record
        const { data: newEmail, error: checkError } = await supabase
          .from('processed_emails')
          .select('*')
          .eq('email_message_id', messageId)
          .single();
          
        if (newEmail) {
          console.log('\n✅ Email reprocessed successfully!');
          console.log(`   New ID: ${newEmail.id}`);
          console.log(`   Status: ${newEmail.processing_status}`);
          
          if (newEmail.extracted_data) {
            const data = newEmail.extracted_data.data || newEmail.extracted_data;
            console.log(`\n📊 NEW extraction results:`);
            console.log(`   Vendor: ${data.vendor || data.vendor_name || 'N/A'}`);
            console.log(`   Customer: ${newEmail.customer_name || 'NOT EXTRACTED'} ${newEmail.customer_name ? '✅' : '❌'}`);
            console.log(`   Customer Address: ${newEmail.customer_address || 'NOT EXTRACTED'} ${newEmail.customer_address ? '✅' : '❌'}`);
            console.log(`   Bank: ${newEmail.bank || 'N/A'}`);
            console.log(`   Account: ${newEmail.account_number || 'N/A'}`);
            console.log(`   Confidence: ${newEmail.confidence_score}%`);
          }
        } else {
          console.log('⚠️ Email not found after reprocessing');
        }
      } else {
        console.log('❌ Webhook failed:', response.status, await response.text());
      }
    } catch (error) {
      console.log('❌ Webhook error:', error.message);
    }
  }
  
  console.log(`\n${'='.repeat(60)}`);
  console.log('TEST SUMMARY');
  console.log('='.repeat(60));
  console.log('\n✅ Tested scenarios:');
  console.log('   1. Single PDF with one invoice');
  console.log('   2. Single PDF with multiple invoices');
  console.log('\n⚠️ Scenarios to test manually:');
  console.log('   3. Email with multiple PDF attachments');
  console.log('   4. ZIP file with invoices');
  console.log('   5. Email with mixed file types');
  console.log('\n📧 Please send test emails for scenarios 3-5 to: siftmail@agentmail.to');
}

// Run the test
deleteAndReprocess().catch(console.error);