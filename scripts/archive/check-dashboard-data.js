import { supabase } from '../src/utils/supabaseServer.js';

async function checkDashboardData() {
  console.log('🔍 Checking Dashboard Data\n');
  console.log('=' .repeat(60));
  
  // 1. Check for recent emails
  console.log('\n📧 RECENT PROCESSED EMAILS:');
  const { data: emails, error: emailError } = await supabase
    .from('processed_emails')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(5);
  
  if (emailError) {
    console.error('Error fetching emails:', emailError);
  } else {
    console.log(`Found ${emails.length} recent emails:\n`);
    emails.forEach((email, i) => {
      console.log(`${i + 1}. ${email.email_subject}`);
      console.log(`   ID: ${email.id}`);
      console.log(`   Status: ${email.processing_status}`);
      console.log(`   Confidence: ${email.confidence_score}%`);
      console.log(`   Created: ${email.created_at}`);
      console.log(`   Has Data: ${email.extracted_data ? 'Yes' : 'No'}`);
      if (email.extracted_data?.multiple_invoices) {
        console.log(`   Multiple Invoices: ${email.extracted_data.invoice_count}`);
      }
      console.log('');
    });
  }
  
  // 2. Check for invoices (completed emails with invoice data)
  console.log('=' .repeat(60));
  console.log('\n💼 INVOICES (Completed with Data):');
  const { data: invoices, error: invError } = await supabase
    .from('processed_emails')
    .select('*')
    .eq('processing_status', 'completed')
    .not('extracted_data', 'is', null)
    .order('created_at', { ascending: false })
    .limit(10);
  
  if (invError) {
    console.error('Error fetching invoices:', invError);
  } else {
    console.log(`Found ${invoices.length} invoices:\n`);
    invoices.forEach((inv, i) => {
      const data = inv.extracted_data?.data || inv.extracted_data;
      console.log(`${i + 1}. ${inv.email_subject}`);
      console.log(`   Invoice #: ${data?.invoice_number || 'N/A'}`);
      console.log(`   Vendor: ${data?.vendor_name || data?.vendor || 'N/A'}`);
      console.log(`   Total: ${data?.total_amount || data?.total || 'N/A'}`);
      console.log(`   Confidence: ${inv.confidence_score}%`);
      console.log('');
    });
  }
  
  // 3. Check clients table
  console.log('=' .repeat(60));
  console.log('\n👤 CLIENT CONFIGURATION:');
  const { data: clients, error: clientError } = await supabase
    .from('clients')
    .select('*')
    .limit(1);
  
  if (clientError) {
    console.error('Error fetching client:', clientError);
  } else if (clients && clients.length > 0) {
    const client = clients[0];
    console.log(`Client ID: ${client.id}`);
    console.log(`Name: ${client.name}`);
    console.log(`Email: ${client.email}`);
    console.log(`AgentMail Inbox: ${client.agentmail_inbox}`);
    console.log(`Custom Fields: ${client.custom_fields ? client.custom_fields.length : 0}`);
  }
  
  // 4. Check API endpoint directly
  console.log('\n=' .repeat(60));
  console.log('\n🌐 TESTING API ENDPOINTS:');
  
  try {
    // Test invoices endpoint
    const invoicesResponse = await fetch('http://localhost:3001/api/invoices', {
      headers: {
        'x-client-email': 'zee@thevinylfactory.com'
      }
    });
    
    if (invoicesResponse.ok) {
      const invoicesData = await invoicesResponse.json();
      console.log(`\n/api/invoices response:`);
      console.log(`   Status: ${invoicesResponse.status}`);
      console.log(`   Invoices returned: ${invoicesData.invoices?.length || 0}`);
      console.log(`   Total: ${invoicesData.total || 0}`);
      
      if (invoicesData.invoices && invoicesData.invoices.length > 0) {
        console.log('\n   First 3 invoices from API:');
        invoicesData.invoices.slice(0, 3).forEach((inv, i) => {
          console.log(`   ${i + 1}. ${inv.invoice_number || 'N/A'} - ${inv.vendor || 'N/A'}`);
        });
      }
    } else {
      console.log(`   API Error: ${invoicesResponse.status} ${invoicesResponse.statusText}`);
    }
    
    // Test timeline endpoint
    const timelineResponse = await fetch('http://localhost:3001/api/email-timeline', {
      headers: {
        'x-client-email': 'zee@thevinylfactory.com'
      }
    });
    
    if (timelineResponse.ok) {
      const timelineData = await timelineResponse.json();
      console.log(`\n/api/email-timeline response:`);
      console.log(`   Status: ${timelineResponse.status}`);
      console.log(`   Emails returned: ${timelineData.emails?.length || 0}`);
      
      if (timelineData.emails && timelineData.emails.length > 0) {
        console.log('\n   Recent emails from API:');
        timelineData.emails.slice(0, 3).forEach((email, i) => {
          console.log(`   ${i + 1}. ${email.subject || 'N/A'} - ${email.status}`);
        });
      }
    } else {
      console.log(`   API Error: ${timelineResponse.status} ${timelineResponse.statusText}`);
    }
  } catch (apiError) {
    console.error('API test error:', apiError.message);
  }
  
  console.log('\n=' .repeat(60));
  console.log('✅ Dashboard data check complete');
  console.log('   Check dashboard at: http://localhost:5173/dashboard');
  
  process.exit(0);
}

checkDashboardData().catch(console.error);