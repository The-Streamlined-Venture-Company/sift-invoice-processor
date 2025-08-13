import fetch from 'node-fetch';
import dotenv from 'dotenv';
import { supabase } from '../src/utils/supabaseServer.js';
import { processWithMistralOCR } from '../src/services/mistralOCRService.js';
import { fetchAttachment } from '../src/services/agentmailService.js';

dotenv.config();

const INBOX_ID = 'siftmail@agentmail.to';

async function deleteAndReprocessRentokil() {
  try {
    console.log('🔍 Finding Rentokil email in database...');
    
    // Find the Rentokil email
    const { data: rentokilEmails, error: searchError } = await supabase
      .from('processed_emails')
      .select('*')
      .like('email_subject', '%Rentokil%')
      .order('created_at', { ascending: false });
      
    if (searchError) {
      console.error('Search error:', searchError);
      return;
    }
    
    if (!rentokilEmails || rentokilEmails.length === 0) {
      console.log('No Rentokil emails found');
      return;
    }
    
    console.log(`Found ${rentokilEmails.length} Rentokil email(s)`);
    const emailToReprocess = rentokilEmails[0];
    
    console.log('\n📧 Email to reprocess:');
    console.log('  ID:', emailToReprocess.id);
    console.log('  Subject:', emailToReprocess.email_subject);
    console.log('  Current bank:', emailToReprocess.bank || 'NULL');
    console.log('  Current account:', emailToReprocess.account_number || 'NULL');
    
    // Delete the email record
    console.log('\n🗑️ Deleting email record...');
    const { error: deleteError } = await supabase
      .from('processed_emails')
      .delete()
      .eq('id', emailToReprocess.id);
      
    if (deleteError) {
      console.error('Delete error:', deleteError);
      return;
    }
    console.log('✅ Email deleted');
    
    // Find and reprocess from AgentMail
    console.log('\n📥 Fetching from AgentMail...');
    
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
    
    // Process with Mistral OCR
    console.log('\n🤖 Processing with updated Mistral OCR...');
    const result = await processWithMistralOCR(attachmentData.buffer, attachment.filename);
    
    if (result.success && result.invoices && result.invoices.length > 0) {
      const invoice = result.invoices[0];
      
      console.log('\n✅ Processing complete!');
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
      
      // Check if we got bank details this time
      if (invoice.bank_account_number && invoice.bank_account_number !== '-' && invoice.bank_account_number !== 'NOTFOUND') {
        console.log('\n✅ SUCCESS: Bank details found!');
      } else {
        console.log('\n⚠️ Bank details not found in document');
      }
      
      // Save to database
      console.log('\n💾 Saving to database...');
      
      const { data: newRecord, error: insertError } = await supabase
        .from('processed_emails')
        .insert({
          client_id: emailToReprocess.client_id,
          email_subject: emailToReprocess.email_subject,
          email_from: emailToReprocess.email_from,
          email_message_id: emailToReprocess.email_message_id,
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
        console.error('Insert error:', insertError);
      } else {
        console.log('✅ Successfully saved to database');
        console.log('  New ID:', newRecord.id);
      }
      
    } else {
      console.log('❌ Processing failed or no invoices found');
    }
    
  } catch (error) {
    console.error('Error:', error);
  }
}

deleteAndReprocessRentokil().catch(console.error);