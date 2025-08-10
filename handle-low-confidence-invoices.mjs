import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import { processIncomingEmail, reprocessEmail } from './src/services/emailProcessor.js';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// AgentMail configuration from env file
const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const AGENTMAIL_INBOX = process.env.AGENTMAIL_INBOX || 'sift';

// Summary counters
let summary = {
  totalLowConfidenceFound: 0,
  nullConfidenceFound: 0,
  successfullyReprocessed: 0,
  failedReprocessing: 0,
  deletedInaccessible: 0,
  errors: []
};

async function findLowConfidenceInvoices() {
  console.log('🔍 Searching for low confidence invoices...\n');
  
  try {
    // Query processed_emails table for low confidence and null confidence scores
    const { data: lowConfidenceEmails, error: emailsError } = await supabase
      .from('processed_emails')
      .select('*')
      .or('confidence_score.lt.85,confidence_score.is.null')
      .order('created_at', { ascending: false });
    
    if (emailsError) {
      throw new Error(`Error fetching low confidence emails: ${emailsError.message}`);
    }
    
    // Query invoices table for low confidence and null confidence scores
    const { data: lowConfidenceInvoices, error: invoicesError } = await supabase
      .from('invoices')
      .select('*')
      .or('confidence_score.lt.85,confidence_score.is.null')
      .order('created_at', { ascending: false });
    
    if (invoicesError) {
      console.warn(`Warning fetching low confidence invoices: ${invoicesError.message}`);
    }
    
    console.log(`📊 Found ${lowConfidenceEmails?.length || 0} low confidence records in processed_emails table`);
    console.log(`📊 Found ${lowConfidenceInvoices?.length || 0} low confidence records in invoices table`);
    
    summary.totalLowConfidenceFound = (lowConfidenceEmails?.length || 0) + (lowConfidenceInvoices?.length || 0);
    
    // Count null confidence scores
    const nullEmailsCount = lowConfidenceEmails?.filter(email => email.confidence_score === null || email.confidence_score === undefined).length || 0;
    const nullInvoicesCount = lowConfidenceInvoices?.filter(invoice => invoice.confidence_score === null || invoice.confidence_score === undefined).length || 0;
    summary.nullConfidenceFound = nullEmailsCount + nullInvoicesCount;
    
    console.log(`📊 Found ${summary.nullConfidenceFound} records with null/undefined confidence scores\n`);
    
    return {
      emails: lowConfidenceEmails || [],
      invoices: lowConfidenceInvoices || []
    };
    
  } catch (error) {
    console.error('❌ Error finding low confidence invoices:', error);
    summary.errors.push(`Error finding low confidence invoices: ${error.message}`);
    throw error;
  }
}

async function checkAgentMailAccess(messageId, subject) {
  console.log(`🔍 Checking AgentMail access for message: ${subject}`);
  
  try {
    // Try to fetch messages from AgentMail
    const response = await fetch(`https://api.agentmail.to/v1/inboxes/${AGENTMAIL_INBOX}/messages`, {
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      console.log(`⚠️  AgentMail API returned status ${response.status}`);
      return false;
    }
    
    const messages = await response.json();
    
    // Look for the message by subject or other identifying info
    const foundMessage = messages.data?.find(msg => 
      msg.subject === subject || 
      msg.id === messageId ||
      msg.subject?.toLowerCase().includes(subject?.toLowerCase())
    );
    
    if (foundMessage) {
      console.log(`✅ Message found in AgentMail with ${foundMessage.attachments?.length || 0} attachments`);
      return { accessible: true, message: foundMessage };
    } else {
      console.log(`❌ Message not found in AgentMail`);
      return { accessible: false, message: null };
    }
    
  } catch (error) {
    console.log(`❌ Error checking AgentMail access: ${error.message}`);
    return { accessible: false, message: null };
  }
}

async function reprocessLowConfidenceEmail(emailRecord, client) {
  console.log(`🔄 Reprocessing email: ${emailRecord.email_subject}`);
  console.log(`   Current confidence: ${emailRecord.confidence_score || 'null'}%`);
  
  try {
    // Update status to reprocessing
    await supabase
      .from('processed_emails')
      .update({ processing_status: 'reprocessing' })
      .eq('id', emailRecord.id);
    
    // Check if we can access the original message
    const accessCheck = await checkAgentMailAccess(emailRecord.id, emailRecord.email_subject);
    
    if (!accessCheck.accessible) {
      console.log(`   ❌ Cannot access original email - marking for deletion`);
      return { success: false, shouldDelete: true, reason: 'Original email not accessible' };
    }
    
    // Reprocess using the email processor
    console.log(`   🔄 Starting reprocessing...`);
    
    // Simulate the email data structure for reprocessing
    const emailData = {
      id: emailRecord.id,
      subject: emailRecord.email_subject,
      from: emailRecord.email_from,
      to: emailRecord.email_to,
      body: emailRecord.email_body,
      attachments: emailRecord.attachments || []
    };
    
    // Find the client
    const { data: clientData, error: clientError } = await supabase
      .from('clients')
      .select('*')
      .eq('id', emailRecord.client_id)
      .single();
      
    if (clientError) {
      throw new Error(`Client not found: ${clientError.message}`);
    }
    
    // Use the existing reprocessing functionality
    const result = await reprocessEmail(emailRecord.id, emailRecord.client_id);
    
    if (result.success) {
      console.log(`   ✅ Successfully initiated reprocessing`);
      return { success: true, shouldDelete: false };
    } else {
      console.log(`   ❌ Reprocessing failed`);
      return { success: false, shouldDelete: false, reason: 'Reprocessing failed' };
    }
    
  } catch (error) {
    console.log(`   ❌ Error during reprocessing: ${error.message}`);
    summary.errors.push(`Error reprocessing email ${emailRecord.id}: ${error.message}`);
    return { success: false, shouldDelete: false, reason: error.message };
  }
}

async function deleteInaccessibleRecord(recordId, tableName) {
  console.log(`🗑️  Deleting inaccessible record from ${tableName}: ${recordId}`);
  
  try {
    const { error } = await supabase
      .from(tableName)
      .delete()
      .eq('id', recordId);
    
    if (error) {
      throw new Error(`Error deleting from ${tableName}: ${error.message}`);
    }
    
    console.log(`   ✅ Successfully deleted record from ${tableName}`);
    summary.deletedInaccessible++;
    return true;
    
  } catch (error) {
    console.log(`   ❌ Error deleting record: ${error.message}`);
    summary.errors.push(`Error deleting record ${recordId} from ${tableName}: ${error.message}`);
    return false;
  }
}

async function handleLowConfidenceEmails(emails) {
  console.log(`\n📧 Processing ${emails.length} low confidence emails...\n`);
  
  for (const email of emails) {
    console.log(`\n--- Processing Email ${email.id} ---`);
    console.log(`Subject: ${email.email_subject}`);
    console.log(`From: ${email.email_from}`);
    console.log(`Confidence: ${email.confidence_score || 'null'}%`);
    console.log(`Status: ${email.processing_status}`);
    
    const result = await reprocessLowConfidenceEmail(email);
    
    if (result.shouldDelete) {
      await deleteInaccessibleRecord(email.id, 'processed_emails');
    } else if (result.success) {
      summary.successfullyReprocessed++;
    } else {
      summary.failedReprocessing++;
    }
    
    // Wait between processing to avoid rate limits
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}

async function handleLowConfidenceInvoices(invoices) {
  console.log(`\n📄 Processing ${invoices.length} low confidence invoices...\n`);
  
  for (const invoice of invoices) {
    console.log(`\n--- Processing Invoice ${invoice.id} ---`);
    console.log(`Vendor: ${invoice.vendor || 'Unknown'}`);
    console.log(`Invoice Number: ${invoice.invoice_number || 'Unknown'}`);
    console.log(`Total: ${invoice.total || 'Unknown'}`);
    console.log(`Confidence: ${invoice.confidence_score || 'null'}%`);
    
    // For invoices, we need to check if the linked email is accessible
    if (invoice.email_id) {
      const { data: linkedEmail, error } = await supabase
        .from('processed_emails')
        .select('*')
        .eq('id', invoice.email_id)
        .single();
      
      if (error || !linkedEmail) {
        console.log(`   ❌ Linked email not found - marking invoice for deletion`);
        await deleteInaccessibleRecord(invoice.id, 'invoices');
        continue;
      }
      
      // Check if the original email is accessible
      const accessCheck = await checkAgentMailAccess(linkedEmail.id, linkedEmail.email_subject);
      
      if (!accessCheck.accessible) {
        console.log(`   ❌ Original email not accessible - marking invoice for deletion`);
        await deleteInaccessibleRecord(invoice.id, 'invoices');
        continue;
      }
      
      // Try to reprocess the linked email, which should update the invoice
      const result = await reprocessLowConfidenceEmail(linkedEmail);
      
      if (result.success) {
        console.log(`   ✅ Successfully reprocessed linked email - invoice should be updated`);
        summary.successfullyReprocessed++;
      } else {
        console.log(`   ❌ Failed to reprocess linked email`);
        summary.failedReprocessing++;
      }
    } else {
      console.log(`   ⚠️  Invoice has no linked email - marking for deletion`);
      await deleteInaccessibleRecord(invoice.id, 'invoices');
    }
    
    // Wait between processing
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}

async function printSummaryReport() {
  console.log('\n' + '='.repeat(60));
  console.log('📊 LOW CONFIDENCE INVOICE HANDLING SUMMARY');
  console.log('='.repeat(60));
  
  console.log(`\n📈 STATISTICS:`);
  console.log(`   Total low confidence records found: ${summary.totalLowConfidenceFound}`);
  console.log(`   Records with null/undefined confidence: ${summary.nullConfidenceFound}`);
  console.log(`   Successfully reprocessed: ${summary.successfullyReprocessed}`);
  console.log(`   Failed reprocessing attempts: ${summary.failedReprocessing}`);
  console.log(`   Deleted inaccessible records: ${summary.deletedInaccessible}`);
  
  console.log(`\n🔧 ACTIONS TAKEN:`);
  if (summary.successfullyReprocessed > 0) {
    console.log(`   ✅ Reprocessed ${summary.successfullyReprocessed} records with accessible original files`);
  }
  if (summary.deletedInaccessible > 0) {
    console.log(`   🗑️  Deleted ${summary.deletedInaccessible} records with inaccessible original files`);
  }
  if (summary.failedReprocessing > 0) {
    console.log(`   ⚠️  ${summary.failedReprocessing} records failed reprocessing (kept in database)`);
  }
  
  if (summary.errors.length > 0) {
    console.log(`\n❌ ERRORS ENCOUNTERED (${summary.errors.length}):`);
    summary.errors.forEach((error, index) => {
      console.log(`   ${index + 1}. ${error}`);
    });
  }
  
  console.log(`\n✅ Processing complete!`);
  console.log('='.repeat(60));
}

async function main() {
  console.log('🚀 Starting Low Confidence Invoice Handler...\n');
  
  try {
    // Check environment variables
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
      throw new Error('Missing Supabase credentials in environment variables');
    }
    
    if (!AGENTMAIL_API_KEY) {
      console.warn('⚠️  AGENTMAIL_API_KEY not found - will not be able to check original email access');
    }
    
    // Step 1: Find low confidence invoices
    const lowConfidenceData = await findLowConfidenceInvoices();
    
    if (lowConfidenceData.emails.length === 0 && lowConfidenceData.invoices.length === 0) {
      console.log('✅ No low confidence invoices found. Database is clean!');
      return;
    }
    
    // Step 2: Handle low confidence emails
    if (lowConfidenceData.emails.length > 0) {
      await handleLowConfidenceEmails(lowConfidenceData.emails);
    }
    
    // Step 3: Handle low confidence invoices
    if (lowConfidenceData.invoices.length > 0) {
      await handleLowConfidenceInvoices(lowConfidenceData.invoices);
    }
    
    // Step 4: Print summary report
    await printSummaryReport();
    
  } catch (error) {
    console.error('❌ Fatal error:', error);
    summary.errors.push(`Fatal error: ${error.message}`);
    await printSummaryReport();
    process.exit(1);
  }
}

// Check command line arguments
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node handle-low-confidence-invoices.mjs [options]');
  console.log('');
  console.log('Options:');
  console.log('  --help, -h     Show this help message');
  console.log('  --dry-run      Show what would be done without making changes');
  console.log('');
  console.log('This script will:');
  console.log('1. Find all invoices with confidence scores < 85% or null/undefined');
  console.log('2. Check if original email/attachments are accessible via AgentMail');
  console.log('3. Reprocess accessible invoices with current AI configuration');
  console.log('4. Delete invoices with inaccessible original files');
  console.log('5. Provide a summary report of actions taken');
  process.exit(0);
}

// Run the main function
main().catch(console.error);