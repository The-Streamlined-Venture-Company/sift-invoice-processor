import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function deleteAllEmails() {
  try {
    // First get all emails from AgentMail
    const response = await fetch('https://api.agentmail.to/api/emails/siftmail@agentmail.to', {
      headers: {
        'x-api-key': process.env.AGENTMAIL_API_KEY
      }
    });
    
    const data = await response.json();
    const emails = Array.isArray(data) ? data : (data.emails || data.messages || []);
    
    console.log(`📧 Found ${emails.length} emails in AgentMail`);
    
    if (emails.length === 0) {
      console.log('   No emails to delete');
      return;
    }
    
    // Delete each email from AgentMail
    for (const email of emails) {
      const messageId = email.message_id || email.id;
      const deleteResponse = await fetch(`https://api.agentmail.to/api/emails/siftmail@agentmail.to/${messageId}`, {
        method: 'DELETE',
        headers: {
          'x-api-key': process.env.AGENTMAIL_API_KEY
        }
      });
      
      if (deleteResponse.ok) {
        console.log(`   ✅ Deleted: ${email.subject || messageId}`);
      } else {
        console.log(`   ❌ Failed to delete: ${messageId}`);
      }
    }
    
    console.log('✅ All emails deleted from AgentMail\n');
  } catch (error) {
    console.error('❌ Error deleting AgentMail emails:', error.message);
  }
}

async function deleteAllDatabaseData() {
  try {
    // Delete processing logs first (due to foreign key constraint)
    const { error: logsError } = await supabase
      .from('processing_logs')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all
    
    if (logsError) {
      console.error('Error deleting logs:', logsError);
    } else {
      console.log('✅ Deleted all processing logs');
    }
    
    // Delete all processed emails
    const { error: emailsError } = await supabase
      .from('processed_emails')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all
    
    if (emailsError) {
      console.error('Error deleting emails:', emailsError);
    } else {
      console.log('✅ Deleted all processed emails');
    }
    
    console.log('\n🎯 Complete cleanup done!');
  } catch (error) {
    console.error('❌ Error deleting database data:', error);
  }
}

async function main() {
  console.log('🧹 Starting complete data cleanup...\n');
  
  // Delete from AgentMail first
  await deleteAllEmails();
  
  // Then delete from database
  await deleteAllDatabaseData();
  
  console.log('\n✨ Ready for fresh testing!');
  process.exit(0);
}

main();