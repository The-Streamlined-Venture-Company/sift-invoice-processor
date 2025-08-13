#!/usr/bin/env node

/**
 * Comprehensive test script for all invoice processing scenarios
 * Tests: single PDF, multiple PDFs, ZIP files, multi-invoice PDFs
 */

import { supabase } from '../src/utils/supabaseServer.js';

const testScenarios = [
  {
    name: 'Single PDF with one invoice',
    example: 'FMI1258495.pdf',
    expected: {
      invoiceCount: 1,
      hasVendor: true,
      hasTotal: true,
      completionEvent: true
    }
  },
  {
    name: 'Multiple PDFs in one email',
    example: 'Hotel June Payments (28 PDFs)',
    expected: {
      invoiceCount: 28,
      multipleInvoices: true,
      hasVendor: true,
      hasTotal: true,
      completionEvent: true
    }
  },
  {
    name: 'ZIP file with multiple PDFs',
    example: 'outstanding invoices (Archive.zip)',
    expected: {
      invoiceCount: 8,
      fromZip: true,
      hasVendor: true,
      hasTotal: true,
      completionEvent: true
    }
  },
  {
    name: 'Single PDF with multiple invoices',
    example: 'DD156 Part 1 (84 pages, 24 invoices)',
    expected: {
      invoiceCount: 24,
      multipleInvoices: true,
      hasVendor: true,
      hasTotal: true,
      completionEvent: true
    }
  }
];

async function checkScenario(scenario) {
  console.log(`\n📋 Testing: ${scenario.name}`);
  console.log(`   Example: ${scenario.example}`);
  console.log('-'.repeat(60));
  
  // Find recent emails matching the scenario
  let query = supabase
    .from('processed_emails')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);
  
  // Add specific filters based on scenario
  if (scenario.example.includes('FMI1258495')) {
    query = query.like('email_subject', '%FMI1258495%');
  } else if (scenario.example.includes('Hotel June')) {
    query = query.like('email_subject', '%Hotel June%');
  } else if (scenario.example.includes('Archive.zip')) {
    query = query.like('email_subject', '%outstanding%');
  } else if (scenario.example.includes('DD156')) {
    query = query.or('email_subject.like.%DD156%,email_subject.like.%collage%,email_subject.like.%collate%');
  }
  
  const { data: emails, error } = await query;
  
  if (error) {
    console.log('   ❌ Error:', error.message);
    return false;
  }
  
  if (!emails || emails.length === 0) {
    console.log('   ⚠️  No matching emails found');
    return false;
  }
  
  // Check the most recent matching email
  const email = emails[0];
  const data = email.extracted_data;
  
  // Run checks
  const checks = [];
  
  // Check if it has vendor field (either vendor or vendor_name)
  const hasVendor = data?.data?.vendor || data?.data?.vendor_name || 
                     (data?.invoices && data.invoices[0]?.data?.vendor) ||
                     (data?.invoices && data.invoices[0]?.data?.vendor_name);
  checks.push({
    name: 'Has vendor field',
    expected: scenario.expected.hasVendor,
    actual: !!hasVendor,
    pass: !!hasVendor === scenario.expected.hasVendor
  });
  
  // Check if it has total field (either total or total_amount)
  const hasTotal = data?.data?.total || data?.data?.total_amount ||
                   (data?.invoices && data.invoices[0]?.data?.total) ||
                   (data?.invoices && data.invoices[0]?.data?.total_amount);
  checks.push({
    name: 'Has total field',
    expected: scenario.expected.hasTotal,
    actual: !!hasTotal,
    pass: !!hasTotal === scenario.expected.hasTotal
  });
  
  // Check processing status
  checks.push({
    name: 'Processing status',
    expected: 'completed',
    actual: email.processing_status,
    pass: email.processing_status === 'completed'
  });
  
  // Check confidence score
  const hasConfidence = email.confidence_score && email.confidence_score > 0;
  checks.push({
    name: 'Has confidence score',
    expected: true,
    actual: hasConfidence,
    pass: hasConfidence
  });
  
  // Check for multiple invoices flag if expected
  if (scenario.expected.multipleInvoices) {
    checks.push({
      name: 'Multiple invoices detected',
      expected: true,
      actual: data?.multiple_invoices === true,
      pass: data?.multiple_invoices === true
    });
  }
  
  // Check completion event in logs
  if (scenario.expected.completionEvent) {
    const { data: logs } = await supabase
      .from('processing_logs')
      .select('*')
      .eq('email_id', email.id)
      .eq('event_type', 'processing_completed')
      .limit(1);
    
    checks.push({
      name: 'Has completion event',
      expected: true,
      actual: logs && logs.length > 0,
      pass: logs && logs.length > 0
    });
  }
  
  // Display results
  let allPassed = true;
  checks.forEach(check => {
    const icon = check.pass ? '✅' : '❌';
    console.log(`   ${icon} ${check.name}: ${check.actual} (expected: ${check.expected})`);
    if (!check.pass) allPassed = false;
  });
  
  // Show sample data
  if (hasVendor || hasTotal) {
    console.log('\n   📊 Sample extracted data:');
    const sampleData = data?.data || (data?.invoices && data.invoices[0]?.data) || {};
    console.log(`      Vendor: ${sampleData.vendor || sampleData.vendor_name || 'N/A'}`);
    console.log(`      Total: ${sampleData.total || sampleData.total_amount || 'N/A'}`);
    console.log(`      Invoice #: ${sampleData.invoice_number || 'N/A'}`);
  }
  
  return allPassed;
}

async function runAllTests() {
  console.log('🧪 Comprehensive Invoice Processing Test Suite');
  console.log('='.repeat(60));
  
  const results = [];
  
  for (const scenario of testScenarios) {
    const passed = await checkScenario(scenario);
    results.push({ scenario: scenario.name, passed });
  }
  
  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 Test Summary:');
  console.log('-'.repeat(60));
  
  let allPassed = true;
  results.forEach(result => {
    const icon = result.passed ? '✅' : '❌';
    console.log(`${icon} ${result.scenario}`);
    if (!result.passed) allPassed = false;
  });
  
  console.log('\n' + '='.repeat(60));
  if (allPassed) {
    console.log('✨ All scenarios working correctly!');
  } else {
    console.log('⚠️  Some scenarios need attention. Check the details above.');
  }
  
  process.exit(allPassed ? 0 : 1);
}

runAllTests().catch(console.error);