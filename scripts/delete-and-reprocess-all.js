#!/usr/bin/env node

/**
 * Delete and reprocess examples to test all scenarios
 */

import { supabase } from '../src/utils/supabaseServer.js';
import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

async function deleteAndReprocessAll() {
  console.log('🔄 DELETING AND REPROCESSING TEST CASES\n');
  
  // Get a variety of processed emails to delete and reprocess
  const { data: emails } = await supabase
    .from('processed_emails')
    .select('*')
    .not('extracted_data', 'is', null)
    .order('created_at', { ascending: false })
    .limit(10);
  
  if (!emails || emails.length === 0) {
    console.log('No processed emails found');
    return;
  }
  
  console.log(`Found ${emails.length} processed emails to test\n`);
  
  // Group by characteristics
  const testCases = [];
  
  // Find one with multiple invoices
  const multiInvoice = emails.find(e => e.extracted_data?.multiple_invoices);
  if (multiInvoice) {
    testCases.push({
      id: multiInvoice.id,
      type: 'Multi-invoice PDF',
      subject: multiInvoice.email_subject,
      messageId: multiInvoice.email_message_id
    });
  }
  
  // Find regular single invoices
  const singleInvoices = emails.filter(e => 
    !e.extracted_data?.multiple_invoices && 
    e.extracted_data?.data?.vendor
  ).slice(0, 3);
  
  singleInvoices.forEach(e => {
    testCases.push({
      id: e.id,
      type: 'Single invoice',
      subject: e.email_subject,
      messageId: e.email_message_id
    });
  });
  
  // Process each test case
  for (const testCase of testCases) {
    console.log('=' .repeat(60));
    console.log(`Testing: ${testCase.type}`);
    console.log(`Subject: ${testCase.subject}`);
    console.log('=' .repeat(60));
    
    // Get full email data before deleting
    const { data: email } = await supabase
      .from('processed_emails')
      .select('*')
      .eq('id', testCase.id)
      .single();
    
    if (!email) continue;
    
    // Show current state
    console.log('\n📊 BEFORE deletion:');
    if (email.customer_name) {
      console.log(`   ✅ Customer: ${email.customer_name}`);
    } else {
      console.log(`   ❌ Customer: NOT EXTRACTED`);
    }
    if (email.customer_address) {
      console.log(`   ✅ Customer Address: ${email.customer_address}`);
    } else {
      console.log(`   ❌ Customer Address: NOT EXTRACTED`);
    }
    console.log(`   Vendor: ${email.vendor || 'N/A'}`);
    console.log(`   Bank: ${email.bank || 'N/A'}`);
    console.log(`   Account: ${email.account_number || 'N/A'}`);
    
    // DELETE the record
    console.log('\n🗑️  Deleting from database...');
    const { error: deleteError } = await supabase
      .from('processed_emails')
      .delete()
      .eq('id', testCase.id);
    
    if (deleteError) {
      console.log('❌ Delete failed:', deleteError);
      continue;
    }
    
    console.log('✅ Deleted successfully');
    
    // Wait a moment
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  // Now trigger reprocessing by polling AgentMail
  console.log('\n' + '=' .repeat(60));
  console.log('🔄 TRIGGERING REPROCESSING VIA AGENTMAIL POLL');
  console.log('=' .repeat(60) + '\n');
  
  // Import and run the polling service
  const { pollAgentMail } = await import('../src/services/devPollingService.js');
  
  try {
    await pollAgentMail();
    console.log('\n✅ Polling complete');
  } catch (error) {
    console.log('❌ Polling error:', error.message);
  }
  
  // Wait for processing
  console.log('\n⏳ Waiting 15 seconds for processing to complete...');
  await new Promise(resolve => setTimeout(resolve, 15000));
  
  // Check results
  console.log('\n' + '=' .repeat(60));
  console.log('📊 CHECKING REPROCESSED RESULTS');
  console.log('=' .repeat(60) + '\n');
  
  for (const testCase of testCases) {
    // Find the reprocessed email
    const { data: newEmail } = await supabase
      .from('processed_emails')
      .select('*')
      .eq('email_message_id', testCase.messageId)
      .single();
    
    if (!newEmail) {
      console.log(`❌ ${testCase.subject}: NOT FOUND after reprocessing`);
      continue;
    }
    
    console.log(`\n📧 ${testCase.subject}:`);
    console.log(`   Status: ${newEmail.processing_status}`);
    
    if (newEmail.customer_name) {
      console.log(`   ✅ Customer: ${newEmail.customer_name}`);
    } else {
      console.log(`   ❌ Customer: NOT EXTRACTED`);
    }
    
    if (newEmail.customer_address) {
      console.log(`   ✅ Customer Address: ${newEmail.customer_address}`);
    } else {
      console.log(`   ❌ Customer Address: NOT EXTRACTED`);
    }
    
    console.log(`   Vendor: ${newEmail.vendor || 'N/A'}`);
    console.log(`   Bank: ${newEmail.bank || 'N/A'}`);
    console.log(`   Account: ${newEmail.account_number || 'N/A'}`);
  }
  
  console.log('\n✅ Test complete!');
}

deleteAndReprocessAll().catch(console.error);