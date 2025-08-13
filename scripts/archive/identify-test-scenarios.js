#!/usr/bin/env node

/**
 * Identify examples of each invoice scenario in the database
 */

import { supabase } from '../src/utils/supabaseServer.js';

async function identifyScenarios() {
  console.log('🔍 Identifying invoice scenarios in database...\n');
  
  // Get all processed emails with their extracted data
  const { data: emails, error } = await supabase
    .from('processed_emails')
    .select('*')
    .not('extracted_data', 'is', null)
    .order('created_at', { ascending: false });
    
  if (error) {
    console.error('Error fetching emails:', error);
    return;
  }
  
  console.log(`Found ${emails.length} processed emails\n`);
  
  const scenarios = {
    single_pdf_single: [],    // Single PDF with one invoice
    single_pdf_multi: [],     // Single PDF with multiple invoices (like DD156)
    multi_pdf_email: [],      // Email with multiple PDF attachments
    zip_file: [],             // ZIP file with invoices
    mixed_files: []           // Email with mixed file types
  };
  
  // Analyze each email
  for (const email of emails) {
    const attachments = email.attachments || [];
    const extractedData = email.extracted_data;
    
    // Skip failed or error emails
    if (email.processing_status === 'failed' || extractedData?.error) {
      continue;
    }
    
    // Check for multiple invoices in single document
    if (extractedData?.multiple_invoices) {
      scenarios.single_pdf_multi.push({
        id: email.id,
        subject: email.email_subject,
        invoice_count: extractedData.invoice_count,
        files: extractedData.invoices_processed || []
      });
      continue;
    }
    
    // Check for ZIP files
    const hasZip = attachments.some(a => 
      a.mimetype === 'application/zip' || 
      a.filename?.toLowerCase().endsWith('.zip')
    );
    
    if (hasZip) {
      scenarios.zip_file.push({
        id: email.id,
        subject: email.email_subject,
        filename: attachments.find(a => a.filename?.endsWith('.zip'))?.filename
      });
      continue;
    }
    
    // Check for multiple PDFs
    const pdfCount = attachments.filter(a => 
      a.mimetype === 'application/pdf'
    ).length;
    
    if (pdfCount > 1) {
      scenarios.multi_pdf_email.push({
        id: email.id,
        subject: email.email_subject,
        pdf_count: pdfCount,
        files: attachments.map(a => a.filename)
      });
      continue;
    }
    
    // Check for mixed file types
    const fileTypes = new Set(attachments.map(a => a.mimetype));
    if (fileTypes.size > 1) {
      scenarios.mixed_files.push({
        id: email.id,
        subject: email.email_subject,
        types: Array.from(fileTypes),
        files: attachments.map(a => `${a.filename} (${a.mimetype})`)
      });
      continue;
    }
    
    // Single PDF with single invoice
    if (pdfCount === 1 && extractedData?.data) {
      scenarios.single_pdf_single.push({
        id: email.id,
        subject: email.email_subject,
        vendor: extractedData.data.vendor || extractedData.data.vendor_name,
        filename: attachments[0]?.filename
      });
    }
  }
  
  // Display results
  console.log('=' .repeat(60));
  console.log('SCENARIO ANALYSIS RESULTS');
  console.log('=' .repeat(60));
  
  console.log('\n1️⃣ SINGLE PDF WITH ONE INVOICE:', scenarios.single_pdf_single.length);
  if (scenarios.single_pdf_single.length > 0) {
    console.log('   Example:', scenarios.single_pdf_single[0]);
  }
  
  console.log('\n2️⃣ SINGLE PDF WITH MULTIPLE INVOICES:', scenarios.single_pdf_multi.length);
  if (scenarios.single_pdf_multi.length > 0) {
    console.log('   Example:', scenarios.single_pdf_multi[0]);
  }
  
  console.log('\n3️⃣ EMAIL WITH MULTIPLE PDFS:', scenarios.multi_pdf_email.length);
  if (scenarios.multi_pdf_email.length > 0) {
    console.log('   Example:', scenarios.multi_pdf_email[0]);
  }
  
  console.log('\n4️⃣ ZIP FILE WITH INVOICES:', scenarios.zip_file.length);
  if (scenarios.zip_file.length > 0) {
    console.log('   Example:', scenarios.zip_file[0]);
  }
  
  console.log('\n5️⃣ EMAIL WITH MIXED FILE TYPES:', scenarios.mixed_files.length);
  if (scenarios.mixed_files.length > 0) {
    console.log('   Example:', scenarios.mixed_files[0]);
  }
  
  // Return for testing
  return scenarios;
}

// Run the identification
identifyScenarios().catch(console.error);