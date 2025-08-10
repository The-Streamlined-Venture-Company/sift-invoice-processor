#!/usr/bin/env node

import axios from 'axios';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { extractInvoiceFromMultiplePDFs } from '../src/services/anthropicService.js';

dotenv.config();

const API_KEY = process.env.AGENTMAIL_API_KEY;
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function retryFailedEmails() {
  console.log('🔄 Finding failed emails to retry...\n');
  
  try {
    // Find emails that failed or have low confidence
    const { data: failedEmails } = await supabase
      .from('processed_emails')
      .select('*')
      .or('processing_status.eq.failed,confidence_score.lt.50')
      .order('created_at', { ascending: false });
    
    if (!failedEmails || failedEmails.length === 0) {
      console.log('✅ No failed emails to retry');
      return;
    }
    
    console.log(`Found ${failedEmails.length} failed/low-confidence emails to retry\n`);
    
    for (const email of failedEmails) {
      console.log(`\n📧 Retrying: ${email.email_subject}`);
      console.log(`   Status: ${email.processing_status}`);
      console.log(`   Confidence: ${email.confidence_score || 0}%`);
      console.log(`   Error: ${email.error_message || 'None'}`);
      
      // Try to get thread ID from AgentMail
      const inboxId = 'siftmail@agentmail.to';
      const response = await axios.get(`https://api.agentmail.to/v0/inboxes/${inboxId}/threads`, {
        headers: {
          'Authorization': `Bearer ${API_KEY}`
        }
      });
      
      const threads = response.data.threads || [];
      const matchingThread = threads.find(t => 
        t.subject && (
          t.subject === email.email_subject ||
          email.email_subject.includes(t.subject) ||
          t.subject.includes(email.email_subject.replace('Fwd: ', '').replace('Re: ', ''))
        )
      );
      
      if (!matchingThread) {
        console.log('   ❌ Could not find thread in AgentMail');
        continue;
      }
      
      console.log(`   ✅ Found thread: ${matchingThread.thread_id}`);
      
      // Get thread details with attachments
      const threadDetail = await axios.get(
        `https://api.agentmail.to/v0/inboxes/${inboxId}/threads/${matchingThread.thread_id}`,
        {
          headers: {
            'Authorization': `Bearer ${API_KEY}`
          }
        }
      );
      
      const attachments = threadDetail.data.attachments || threadDetail.data.messages?.[0]?.attachments || [];
      const pdfAttachments = attachments.filter(att => 
        att.content_type === 'application/pdf'
      );
      
      if (pdfAttachments.length === 0) {
        console.log('   ⚠️ No PDF attachments found');
        continue;
      }
      
      console.log(`   📎 Found ${pdfAttachments.length} PDF attachments`);
      
      // Fetch PDFs
      const pdfs = [];
      for (const pdf of pdfAttachments) {
        try {
          console.log(`   Fetching ${pdf.filename}...`);
          const attachmentResponse = await axios.get(
            `https://api.agentmail.to/v0/inboxes/${inboxId}/threads/${matchingThread.thread_id}/attachments/${pdf.attachment_id || pdf.id}`,
            {
              headers: {
                'Authorization': `Bearer ${API_KEY}`
              },
              responseType: 'arraybuffer'
            }
          );
          
          pdfs.push({
            filename: pdf.filename,
            buffer: Buffer.from(attachmentResponse.data),
            mimetype: 'application/pdf'
          });
          
          console.log(`   ✅ Fetched (${attachmentResponse.data.byteLength} bytes)`);
        } catch (error) {
          console.error(`   ❌ Failed to fetch ${pdf.filename}:`, error.message);
        }
      }
      
      if (pdfs.length === 0) {
        console.log('   ❌ Could not fetch any PDFs');
        continue;
      }
      
      // Process with Anthropic
      console.log(`   🤖 Processing ${pdfs.length} PDFs with Anthropic...`);
      
      try {
        const result = await extractInvoiceFromMultiplePDFs(pdfs, {
          model: 'claude-3-5-sonnet-20241022',
          temperature: 0.3
        });
        
        // Handle multiple invoices
        if (result.multiple_invoices) {
          console.log(`   ✅ Extracted ${result.invoice_count} invoices successfully!`);
          
          // Update the original email record
          await supabase
            .from('processed_emails')
            .update({
              processing_status: 'completed',
              confidence_score: result.invoices[0].confidence,
              extracted_data: result.invoices[0].data,
              error_message: result.invoices[0].confidence < 100 ? result.invoices[0].confidence_explanation : null
            })
            .eq('id', email.id);
            
          // Create additional records for other invoices if needed
          for (let i = 1; i < result.invoices.length; i++) {
            const invoice = result.invoices[i];
            await supabase
              .from('processed_emails')
              .insert({
                client_id: email.client_id,
                email_subject: `${email.email_subject} - ${invoice.filename}`,
                email_from: email.email_from,
                email_to: email.email_to,
                processing_status: 'completed',
                extracted_data: invoice.data,
                confidence_score: invoice.confidence,
                error_message: invoice.confidence < 100 ? invoice.confidence_explanation : null,
                processed_at: new Date().toISOString()
              });
          }
        } else if (result.data) {
          // Single invoice
          await supabase
            .from('processed_emails')
            .update({
              processing_status: 'completed',
              confidence_score: result.confidence,
              extracted_data: result.data,
              error_message: result.confidence < 100 ? result.confidence_explanation : null
            })
            .eq('id', email.id);
            
          console.log(`   ✅ Updated successfully with ${result.confidence}% confidence`);
        }
        
      } catch (error) {
        console.error(`   ❌ Processing failed:`, error.message);
        
        await supabase
          .from('processed_emails')
          .update({
            error_message: `Retry failed: ${error.message}`
          })
          .eq('id', email.id);
      }
    }
    
    console.log('\n✅ Retry process completed');
    
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

retryFailedEmails();