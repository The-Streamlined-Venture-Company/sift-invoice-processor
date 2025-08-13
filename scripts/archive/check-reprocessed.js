#!/usr/bin/env node

/**
 * Check recently reprocessed emails for customer fields
 */

import { supabase } from '../src/utils/supabaseServer.js';

async function checkReprocessed() {
  console.log('🔍 Checking recently processed emails...\n');
  
  // Get emails processed in the last 10 minutes
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  
  const { data: emails, error } = await supabase
    .from('processed_emails')
    .select('*')
    .gte('created_at', tenMinutesAgo)
    .order('created_at', { ascending: false });
    
  if (error) {
    console.error('Error:', error);
    return;
  }
  
  console.log(`Found ${emails.length} recently processed emails\n`);
  
  for (const email of emails) {
    console.log('=' .repeat(60));
    console.log(`📧 Subject: ${email.email_subject}`);
    console.log(`   ID: ${email.id}`);
    console.log(`   Status: ${email.processing_status}`);
    console.log(`   Created: ${new Date(email.created_at).toLocaleString()}`);
    
    if (email.extracted_data) {
      const data = email.extracted_data.data || email.extracted_data;
      
      // Check if it's a multi-invoice record
      if (email.extracted_data.multiple_invoices) {
        console.log(`\n📦 MULTIPLE INVOICES DETECTED: ${email.extracted_data.invoice_count}`);
        console.log(`   Processed files: ${email.extracted_data.invoices_processed?.join(', ') || 'N/A'}`);
        continue;
      }
      
      console.log(`\n📊 Extracted Data:`);
      console.log(`   Vendor: ${data.vendor || data.vendor_name || 'N/A'}`);
      console.log(`   Invoice #: ${data.invoice_number || 'N/A'}`);
      console.log(`   Total: ${data.total || data.total_amount || 'N/A'} ${data.currency || ''}`);
      
      // Check customer fields
      console.log(`\n👥 Customer Fields:`);
      console.log(`   Customer Name: ${email.customer_name || data.customer_name || 'NOT EXTRACTED'} ${(email.customer_name || data.customer_name) ? '✅' : '❌'}`);
      console.log(`   Customer Address: ${email.customer_address || data.customer_address || 'NOT EXTRACTED'} ${(email.customer_address || data.customer_address) ? '✅' : '❌'}`);
      
      // Check banking fields
      console.log(`\n🏦 Banking Fields:`);
      console.log(`   Bank: ${email.bank || data.bank || data.bank_name || 'N/A'}`);
      console.log(`   Account: ${email.account_number || data.account_number || data.bank_account_number || 'N/A'}`);
      console.log(`   Sort Code: ${email.sort_code || data.sort_code || 'N/A'}`);
      console.log(`   SWIFT: ${email.swift_code || data.swift_code || 'N/A'}`);
      
      // Check other new fields
      console.log(`\n📝 Additional Fields:`);
      console.log(`   Description: ${email.description || data.description || 'N/A'}`);
      console.log(`   Country: ${email.country || data.country || 'N/A'}`);
      
      console.log(`\n🎯 Confidence: ${email.confidence_score}%`);
      if (email.confidence_explanation) {
        console.log(`   Explanation: ${email.confidence_explanation}`);
      }
    } else {
      console.log('\n❌ No extracted data');
    }
  }
  
  // Summary
  console.log('\n' + '=' .repeat(60));
  console.log('SUMMARY');
  console.log('=' .repeat(60));
  
  const withCustomer = emails.filter(e => e.customer_name || e.extracted_data?.data?.customer_name);
  const withBanking = emails.filter(e => e.account_number || e.extracted_data?.data?.account_number);
  const multiInvoice = emails.filter(e => e.extracted_data?.multiple_invoices);
  
  console.log(`Total processed: ${emails.length}`);
  console.log(`With customer data: ${withCustomer.length} (${Math.round(withCustomer.length / emails.length * 100)}%)`);
  console.log(`With banking data: ${withBanking.length} (${Math.round(withBanking.length / emails.length * 100)}%)`);
  console.log(`Multi-invoice emails: ${multiInvoice.length}`);
}

checkReprocessed().catch(console.error);