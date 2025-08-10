#!/usr/bin/env node

import axios from 'axios';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { extractInvoiceFromMultiplePDFs } from '../src/services/anthropicService.js';

dotenv.config();

const API_KEY = process.env.AGENTMAIL_API_KEY;
const INBOX_ID = 'siftmail@agentmail.to';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function reprocessCrownGas() {
  console.log('🔄 Reprocessing Crown Gas email with all 4 invoices...\n');
  
  try {
    // Get the most recent Crown Gas thread
    const response = await axios.get(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads`, {
      headers: {
        'Authorization': `Bearer ${API_KEY}`
      }
    });
    
    const threads = response.data.threads || [];
    const crownGasThread = threads.find(t => 
      t.subject && t.subject.includes('Crown Gas')
    );
    
    if (!crownGasThread) {
      console.log('❌ No Crown Gas email found');
      return;
    }
    
    console.log('📧 Found Crown Gas thread:', crownGasThread.subject);
    console.log('Thread ID:', crownGasThread.thread_id);
    
    // Get full thread details with attachments
    const threadDetailResponse = await axios.get(
      `https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads/${crownGasThread.thread_id}`,
      {
        headers: {
          'Authorization': `Bearer ${API_KEY}`
        }
      }
    );
    
    const threadDetail = threadDetailResponse.data;
    const attachments = threadDetail.attachments || threadDetail.messages?.[0]?.attachments || [];
    
    // Filter for PDF invoices only
    const pdfInvoices = attachments.filter(att => 
      att.content_type === 'application/pdf' && 
      att.filename.toLowerCase().includes('invoice')
    );
    
    console.log(`\n📎 Found ${pdfInvoices.length} PDF invoices to process:`);
    pdfInvoices.forEach((pdf, i) => {
      console.log(`   ${i+1}. ${pdf.filename}`);
    });
    
    if (pdfInvoices.length === 0) {
      console.log('❌ No PDF invoices found');
      return;
    }
    
    // Fetch all PDF attachments
    console.log('\n📥 Fetching PDF attachments...');
    const pdfAttachments = [];
    
    for (const pdf of pdfInvoices) {
      try {
        console.log(`   Fetching ${pdf.filename}...`);
        const attachmentResponse = await axios.get(
          `https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads/${crownGasThread.thread_id}/attachments/${pdf.attachment_id || pdf.id}`,
          {
            headers: {
              'Authorization': `Bearer ${API_KEY}`
            },
            responseType: 'arraybuffer'
          }
        );
        
        pdfAttachments.push({
          filename: pdf.filename,
          buffer: Buffer.from(attachmentResponse.data),
          mimetype: 'application/pdf'
        });
        
        console.log(`   ✅ Fetched (${attachmentResponse.data.byteLength} bytes)`);
      } catch (error) {
        console.error(`   ❌ Failed to fetch ${pdf.filename}:`, error.message);
      }
    }
    
    if (pdfAttachments.length === 0) {
      console.log('❌ Could not fetch any PDFs');
      return;
    }
    
    // Process with Anthropic
    console.log(`\n🤖 Processing ${pdfAttachments.length} PDFs with Anthropic...`);
    
    const result = await extractInvoiceFromMultiplePDFs(pdfAttachments, {
      model: 'claude-3-5-sonnet-20241022',
      temperature: 0.3
    });
    
    // Get client info
    const { data: client } = await supabase
      .from('clients')
      .select('*')
      .limit(1)
      .single();
    
    if (!client) {
      console.log('❌ No client found in database');
      return;
    }
    
    // Handle multiple invoices
    if (result.multiple_invoices) {
      console.log(`\n✅ Successfully extracted ${result.invoice_count} invoices!`);
      
      // Calculate total cost for this batch
      const totalCost = result.usage?.cost_usd || 0;
      const costPerInvoice = totalCost / result.invoice_count;
      
      console.log(`\n💰 Extraction Cost: $${totalCost.toFixed(4)} total ($${costPerInvoice.toFixed(4)} per invoice)`);
      
      for (const invoice of result.invoices) {
        console.log(`\n📄 Processing: ${invoice.filename}`);
        console.log(`   Vendor: ${invoice.data.vendor}`);
        console.log(`   Invoice #: ${invoice.data.invoice_number}`);
        console.log(`   Amount: ${invoice.data.currency} ${invoice.data.total}`);
        console.log(`   Project: ${invoice.data.project || 'Not specified'}`);
        console.log(`   Account #: ${invoice.data.account_number || 'Not specified'}`);
        console.log(`   Confidence: ${invoice.confidence}%`);
        if (invoice.confidence_explanation) {
          console.log(`   Explanation: ${invoice.confidence_explanation}`);
        }
        
        // Insert into database (only use fields that exist in schema)
        const { data: newEmail, error } = await supabase
          .from('processed_emails')
          .insert({
            client_id: client.id,
            email_subject: `Crown Gas & Power - ${invoice.filename}`,
            email_from: 'zee@thevinylfactory.com',
            email_to: 'siftmail@agentmail.to',
            processing_status: 'completed',
            extracted_data: invoice.data,
            confidence_score: invoice.confidence,
            error_message: invoice.confidence < 100 ? invoice.confidence_explanation : null,
            processed_at: new Date().toISOString()
          })
          .select()
          .single();
          
        if (error) {
          console.error(`   ❌ Failed to save to database:`, error.message);
        } else {
          console.log(`   ✅ Saved to database (ID: ${newEmail.id})`);
        }
      }
      
      console.log('\n🎉 All invoices processed successfully!');
      
    } else if (result.data) {
      // Single invoice fallback
      console.log('\n✅ Extracted single invoice');
      console.log(`   Vendor: ${result.data.vendor}`);
      console.log(`   Invoice #: ${result.data.invoice_number}`);
      console.log(`   Amount: ${result.data.total}`);
      
      const { data: newEmail, error } = await supabase
        .from('processed_emails')
        .insert({
          client_id: client.id,
          email_subject: `Crown Gas & Power - Reprocessed`,
          email_from: 'zee@thevinylfactory.com',
          email_to: 'siftmail@agentmail.to',
          processing_status: 'completed',
          extracted_data: result.data,
          confidence_score: result.confidence,
          processed_at: new Date().toISOString()
        })
        .select()
        .single();
        
      if (error) {
        console.error('❌ Failed to save to database:', error.message);
      } else {
        console.log(`✅ Saved to database (ID: ${newEmail.id})`);
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
  }
}

// Delete existing Crown Gas invoices first
async function deleteExistingCrownGas() {
  console.log('🗑️  Deleting existing Crown Gas invoices...');
  
  const { data, error } = await supabase
    .from('processed_emails')
    .delete()
    .like('email_subject', '%Crown Gas%')
    .select();
    
  if (error) {
    console.error('Error deleting:', error);
  } else {
    console.log(`   Deleted ${data?.length || 0} existing records\n`);
  }
}

// Run the full process
async function main() {
  await deleteExistingCrownGas();
  await reprocessCrownGas();
}

main();