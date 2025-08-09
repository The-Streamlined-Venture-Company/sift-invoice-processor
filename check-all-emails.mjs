import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkEverything() {
  // Get fresh count
  const { count: totalCount } = await supabase
    .from('processed_emails')
    .select('*', { count: 'exact', head: true });
  
  console.log('📊 Database Status:');
  console.log('==================');
  console.log('Total email count:', totalCount);
  
  // Get all emails with no limit
  const { data: allEmails, error } = await supabase
    .from('processed_emails')
    .select('*')
    .order('created_at', { ascending: false });
  
  if (error) {
    console.log('Error:', error);
    return;
  }
  
  console.log('Actual emails fetched:', allEmails?.length || 0);
  
  if (allEmails && allEmails.length > 0) {
    console.log('\n📧 ALL EMAILS (newest first):');
    console.log('==============================');
    
    allEmails.forEach((email, i) => {
      const time = new Date(email.created_at);
      const age = Math.round((Date.now() - time) / 1000 / 60);
      
      console.log(`\n${i+1}. [${time.toLocaleString()}] (${age} min ago)`);
      console.log(`   Subject: ${email.email_subject}`);
      console.log(`   From: ${email.email_from}`);
      console.log(`   To: ${email.email_to || 'not recorded'}`);
      console.log(`   Status: ${email.processing_status}`);
      console.log(`   ID: ${email.id}`);
    });
    
    // Check for new emails in last 10 minutes
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const recentEmails = allEmails.filter(e => e.created_at > tenMinAgo);
    
    console.log('\n⏰ Emails received in last 10 minutes:', recentEmails.length);
    if (recentEmails.length > 0) {
      recentEmails.forEach(e => {
        console.log(`   - "${e.email_subject}" at ${new Date(e.created_at).toLocaleTimeString()}`);
      });
    }
    
    // Check for any emails from real senders
    const realSenders = allEmails.filter(e => 
      e.email_from && 
      !e.email_from.includes('test') && 
      !e.email_from.includes('example.com') &&
      !e.email_from.includes('techcorp') &&
      !e.email_from.includes('acme')
    );
    
    console.log('\n🔍 Emails from real senders:', realSenders.length);
    if (realSenders.length > 0) {
      realSenders.forEach(e => {
        console.log(`   - "${e.email_subject}" from ${e.email_from}`);
      });
    }
  } else {
    console.log('\n❌ No emails found in database at all');
  }
  
  // Check for any new emails since we last checked
  console.log('\n🔄 Checking for brand new emails...');
  const oneMinAgo = new Date(Date.now() - 60 * 1000).toISOString();
  const { data: brandNew } = await supabase
    .from('processed_emails')
    .select('*')
    .gt('created_at', oneMinAgo);
  
  if (brandNew && brandNew.length > 0) {
    console.log('🆕 NEW EMAIL ARRIVED IN LAST MINUTE!');
    brandNew.forEach(e => {
      console.log(`   Subject: ${e.email_subject}`);
      console.log(`   From: ${e.email_from}`);
    });
  } else {
    console.log('No new emails in the last minute');
  }
}

checkEverything();