import fetch from 'node-fetch';
import dotenv from 'dotenv';
import { supabase } from '../src/utils/supabaseServer.js';
import { processWithMistralOCR } from '../src/services/mistralOCRService.js';
import { fetchAttachment } from '../src/services/agentmailService.js';

dotenv.config();

const INBOX_ID = 'siftmail@agentmail.to';

async function processRentokilFresh() {
  try {
    console.log('📥 Fetching Rentokil invoice from AgentMail...\n');
    
    const response = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads`, {
      headers: {
        'Authorization': `Bearer ${process.env.AGENTMAIL_API_KEY}`,
        'Accept': 'application/json'
      }
    });
    
    const data = await response.json();
    const threads = data.threads || [];
    
    const rentokilThread = threads.find(t => 
      t.subject?.includes('Rentokil')
    );
    
    if (!rentokilThread) {
      console.log('❌ Rentokil thread not found in AgentMail');
      return;
    }
    
    console.log('Found thread:', rentokilThread.subject);
    console.log('Thread ID:', rentokilThread.thread_id);
    
    // Get full thread
    const fullThreadResponse = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads/${rentokilThread.thread_id}`, {
      headers: {
        'Authorization': `Bearer ${process.env.AGENTMAIL_API_KEY}`,
        'Accept': 'application/json'
      }
    });
    
    const fullThread = await fullThreadResponse.json();
    const messageWithAttachment = fullThread.messages?.find(m => m.attachments?.length > 0);
    
    if (!messageWithAttachment || !messageWithAttachment.attachments?.length) {
      console.log('❌ No attachments found');
      return;
    }
    
    const attachment = messageWithAttachment.attachments[0];
    console.log('Found attachment:', attachment.filename);
    
    // Download attachment
    console.log('\n📄 Downloading PDF...');
    const attachmentData = await fetchAttachment(
      INBOX_ID,
      rentokilThread.thread_id,
      attachment.attachment_id
    );
    
    console.log('✅ Downloaded:', attachmentData.buffer.length, 'bytes');
    
    // Process with Mistral OCR
    console.log('\n🤖 Processing with Mistral OCR (with fallback)...');
    const result = await processWithMistralOCR(attachmentData.buffer, attachment.filename);
    
    if (result.success && result.invoices && result.invoices.length > 0) {
      const invoice = result.invoices[0];
      
      console.log('\n✅ Processing complete!');
      console.log('  Method used:', result.method || 'ocr');
      console.log('  Model:', result.model);
      if (result.fallbackReason) {
        console.log('  Fallback reason:', result.fallbackReason);
      }
      
      console.log('\n📊 Extracted Invoice Details:');
      console.log('  Vendor:', invoice.vendor_name || invoice.vendor || 'Missing');
      console.log('  Invoice #:', invoice.invoice_number || 'Missing');
      console.log('  Total:', invoice.total_amount || invoice.total || 'Missing');
      console.log('  Date:', invoice.invoice_date || 'Missing');
      console.log('  🏦 Bank Account:', invoice.bank_account_number || '-');
      console.log('  🏦 Bank Name:', invoice.bank_name || '-');
      console.log('  Sort Code:', invoice.sort_code || '-');
      console.log('  SWIFT:', invoice.swift_code || '-');
      console.log('  Description:', invoice.description || 'Missing');
      
      // Check if we got bank details
      if (invoice.bank_account_number && invoice.bank_account_number !== '-' && invoice.bank_account_number !== 'NOTFOUND') {
        console.log('\n✅ SUCCESS: Bank details extracted!');
      } else {
        console.log('\n⚠️ Bank details not found in document');
      }
      
      // Get client info
      const { data: client } = await supabase
        .from('clients')
        .select('id')
        .eq('agentmail_inbox', INBOX_ID)
        .single();
      
      if (!client) {
        console.error('❌ Client not found for inbox:', INBOX_ID);
        return;
      }
      
      // Save to database
      console.log('\n💾 Saving to database...');
      
      const { data: newRecord, error: insertError } = await supabase
        .from('processed_emails')
        .insert({
          client_id: client.id,
          email_subject: rentokilThread.subject,
          email_from: messageWithAttachment.from || 'unknown@example.com',
          email_message_id: messageWithAttachment.id || rentokilThread.thread_id,
          processing_status: 'completed',
          extracted_data: {
            data: invoice,
            confidence: 95,
            model: result.model,
            method: result.method
          },
          confidence_score: 95,
          vendor: invoice.vendor_name || invoice.vendor,
          total: invoice.total_amount || invoice.total,
          currency: invoice.currency,
          invoice_number: invoice.invoice_number,
          invoice_date: invoice.invoice_date,
          account_number: (invoice.bank_account_number && invoice.bank_account_number !== '-' && invoice.bank_account_number !== 'NOTFOUND') ? invoice.bank_account_number : null,
          bank: (invoice.bank_name && invoice.bank_name !== '-' && invoice.bank_name !== 'NOTFOUND') ? invoice.bank_name : null,
          sort_code: invoice.sort_code || null,
          swift_code: invoice.swift_code || null,
          country: invoice.country || null,
          description: invoice.description || null
        })
        .select()
        .single();
        
      if (insertError) {
        console.error('❌ Insert error:', insertError);
      } else {
        console.log('✅ Successfully saved to database');
        console.log('  New ID:', newRecord.id);
        console.log('\n📋 Database Record Summary:');
        console.log('  Vendor:', newRecord.vendor);
        console.log('  Invoice #:', newRecord.invoice_number);
        console.log('  Total:', newRecord.total);
        console.log('  Account Number:', newRecord.account_number || 'NULL ❌');
        console.log('  Bank:', newRecord.bank || 'NULL ❌');
        console.log('  Sort Code:', newRecord.sort_code || 'NULL');
      }
      
    } else {
      console.log('❌ Processing failed or no invoices found');
      console.log('Error:', result.error);
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

processRentokilFresh().catch(console.error);