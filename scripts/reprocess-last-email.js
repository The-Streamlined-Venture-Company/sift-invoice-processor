import fetch from 'node-fetch';
import dotenv from 'dotenv';
import { supabase } from '../src/utils/supabaseServer.js';
import { processWithMistralOCR } from '../src/services/mistralOCRService.js';
import { fetchAttachment } from '../src/services/agentmailService.js';

dotenv.config();

const INBOX_ID = 'siftmail@agentmail.to';

async function reprocessLastEmail() {
  console.log('Finding last processed email...');
  
  // Get the last email from database
  const { data: lastEmail, error } = await supabase
    .from('processed_emails')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
    
  if (error || !lastEmail) {
    console.error('Failed to get last email:', error);
    return;
  }
  
  console.log('Last email:', lastEmail.email_subject);
  console.log('Status:', lastEmail.processing_status);
  console.log('Current account_number:', lastEmail.account_number || 'NULL');
  console.log('Current bank:', lastEmail.bank || 'NULL');
  
  // Find the thread in AgentMail
  const response = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads`, {
    headers: {
      'Authorization': `Bearer ${process.env.AGENTMAIL_API_KEY}`,
      'Accept': 'application/json'
    }
  });
  
  const data = await response.json();
  const threads = data.threads || [];
  
  // Find the matching thread
  const targetThread = threads.find(t => 
    t.subject === lastEmail.email_subject ||
    t.subject?.includes('Rentokil')
  );
  
  if (!targetThread) {
    console.log('Thread not found in AgentMail');
    return;
  }
  
  console.log('\nFound thread:', targetThread.subject);
  console.log('Thread ID:', targetThread.thread_id);
  
  // Get full thread with messages
  const fullThreadResponse = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads/${targetThread.thread_id}`, {
    headers: {
      'Authorization': `Bearer ${process.env.AGENTMAIL_API_KEY}`,
      'Accept': 'application/json'
    }
  });
  
  const fullThread = await fullThreadResponse.json();
  
  // Get the first message with attachments
  const messageWithAttachment = fullThread.messages?.find(m => m.attachments?.length > 0);
  
  if (messageWithAttachment && messageWithAttachment.attachments?.length > 0) {
    const attachment = messageWithAttachment.attachments[0];
    console.log('Found attachment:', attachment.filename, '(' + (attachment.size / 1024 / 1024).toFixed(2) + ' MB)');
    
    // Download the attachment
    console.log('Downloading attachment...');
    const attachmentData = await fetchAttachment(
      INBOX_ID,
      targetThread.thread_id,
      attachment.attachment_id
    );
    
    const buffer = attachmentData.buffer;
    
    // Process with updated Mistral OCR
    console.log('\n=== Reprocessing with Updated Mistral OCR ===');
    
    const result = await processWithMistralOCR(buffer, attachment.filename);
    
    // Save raw OCR text for examination
    if (result.rawText) {
      await import('fs/promises').then(async fs => {
        await fs.default.writeFile('rentokil_ocr_text.txt', result.rawText);
        console.log('Saved OCR text to rentokil_ocr_text.txt');
      });
    }
    
    console.log('\nResult summary:');
    console.log('Success:', result.success);
    console.log('Invoices found:', result.invoices?.length || 0);
    
    if (result.invoices && result.invoices.length > 0) {
      console.log('\n📊 Invoice details with NEW prompts:');
      result.invoices.forEach((inv, i) => {
        console.log(`\nInvoice ${i + 1}:`);
        console.log('  Vendor:', inv.vendor_name || inv.vendor || 'MISSING');
        console.log('  Invoice #:', inv.invoice_number || 'MISSING');
        console.log('  Total:', inv.total_amount || inv.total || 'MISSING');
        console.log('  Date:', inv.invoice_date || 'MISSING');
        console.log('  🏦 BANK ACCOUNT:', inv.bank_account_number || inv.account_number || 'MISSING');
        console.log('  Bank Name:', inv.bank_name || 'MISSING');
        console.log('  Sort Code:', inv.sort_code || 'NULL');
        console.log('  SWIFT:', inv.swift_code || 'NULL');
        console.log('  Description:', inv.description || 'MISSING');
        
        // Check if we found the bank account this time
        if (inv.bank_account_number && inv.bank_account_number !== 'NOTFOUND') {
          console.log('  ✅ SUCCESS: Found bank account number!');
        } else if (!lastEmail.account_number && inv.bank_account_number === 'NOTFOUND') {
          console.log('  ⚠️ Still no bank account found - may not be present in document');
        }
      });
      
      // Update the database with new results if we found bank account
      if (result.invoices[0]?.bank_account_number && result.invoices[0].bank_account_number !== 'NOTFOUND') {
        console.log('\n📝 Updating database with new bank account information...');
        
        const { error: updateError } = await supabase
          .from('processed_emails')
          .update({
            account_number: result.invoices[0].bank_account_number,
            bank: result.invoices[0].bank_name !== 'NOTFOUND' ? result.invoices[0].bank_name : lastEmail.bank,
            sort_code: result.invoices[0].sort_code,
            swift_code: result.invoices[0].swift_code,
            description: result.invoices[0].description
          })
          .eq('id', lastEmail.id);
          
        if (updateError) {
          console.error('Failed to update database:', updateError);
        } else {
          console.log('✅ Database updated successfully!');
        }
      }
    }
  } else {
    console.log('No attachments found in thread');
  }
}

reprocessLastEmail().catch(console.error);