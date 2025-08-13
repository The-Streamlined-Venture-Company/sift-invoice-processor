import { supabase } from '../src/utils/supabaseServer.js';

async function checkResults() {
  console.log('Checking Mistral OCR processing results...\n');
  
  // Get the most recent collage email
  const { data: emails, error } = await supabase
    .from('processed_emails')
    .select('*')
    .like('email_subject', '%collage%')
    .order('created_at', { ascending: false })
    .limit(10);
  
  if (error) {
    console.error('Error:', error);
    return;
  }
  
  console.log(`Found ${emails.length} emails with "collage" in subject\n`);
  
  emails.forEach((email, index) => {
    console.log(`${index + 1}. ${email.email_subject}`);
    console.log(`   ID: ${email.id}`);
    console.log(`   Status: ${email.processing_status}`);
    console.log(`   Confidence: ${email.confidence_score}%`);
    console.log(`   Created: ${email.created_at}`);
    
    if (email.extracted_data) {
      const data = email.extracted_data.data || email.extracted_data;
      
      if (email.extracted_data.multiple_invoices) {
        console.log(`   Multiple Invoices: ${email.extracted_data.invoice_count}`);
        console.log(`   Processed: ${email.extracted_data.invoices_processed?.join(', ') || 'N/A'}`);
      } else if (data.invoice_number) {
        console.log(`   Invoice: ${data.invoice_number}`);
        console.log(`   Vendor: ${data.vendor_name || data.vendor}`);
        console.log(`   Total: ${data.currency || ''}${data.total_amount || data.total}`);
      }
      
      if (email.extracted_data.model) {
        console.log(`   Model: ${email.extracted_data.model}`);
        console.log(`   Method: ${email.extracted_data.method || 'standard'}`);
      }
    }
    
    console.log('');
  });
  
  process.exit(0);
}

checkResults().catch(console.error);