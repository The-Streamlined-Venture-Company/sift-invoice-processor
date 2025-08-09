import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const AGENTMAIL_KEY = 'key_live_T8kC9DxP38Igu9DWE6IXlnkV';

async function reprocessEmails() {
  console.log('🔄 Fetching emails to reprocess...');
  
  // Get emails that need reprocessing (those with low confidence or missing amounts)
  const { data: emails, error } = await supabase
    .from('processed_emails')
    .select('*')
    .or('confidence_score.lt.50,extracted_data->total.is.null')
    .order('created_at', { ascending: false });
  
  if (error) {
    console.error('Error fetching emails:', error);
    return;
  }
  
  console.log(`Found ${emails.length} emails to reprocess\n`);
  
  // First, let's get the original messages from AgentMail
  console.log('📧 Fetching original messages from AgentMail...');
  
  const response = await fetch('https://api.agentmail.to/v1/inboxes/siftmail/messages', {
    headers: {
      'Authorization': `Bearer ${AGENTMAIL_KEY}`,
      'Content-Type': 'application/json'
    }
  });
  
  if (!response.ok) {
    // Try the alternative inbox name
    const response2 = await fetch('https://api.agentmail.to/v1/inboxes/sift/messages', {
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_KEY}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (!response2.ok) {
      console.log('Could not fetch messages from AgentMail. Will reprocess with existing data.');
    }
  }
  
  // For now, let's trigger reprocessing through the webhook
  for (const email of emails) {
    console.log(`\n📝 Reprocessing: ${email.email_subject}`);
    console.log(`   From: ${email.email_from}`);
    console.log(`   Current confidence: ${email.confidence_score}%`);
    console.log(`   Current total: ${email.extracted_data?.total || 'None'}`);
    
    // Create a test message to reprocess
    const testMessage = {
      id: email.id,
      subject: email.email_subject,
      from: email.email_from,
      to: email.email_to || 'siftmail@agentmail.to',
      body: email.email_body || email.email_subject,
      attachments: email.attachments || []
    };
    
    // Send to webhook for reprocessing
    const webhookResponse = await fetch('http://localhost:3001/webhook/agentmail/reprocess', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        event: 'message.reprocess',
        data: {
          message: testMessage,
          email_id: email.id
        }
      })
    });
    
    if (webhookResponse.ok) {
      const result = await webhookResponse.json();
      console.log(`   ✅ Reprocessed successfully`);
      if (result.extracted_data) {
        console.log(`   New total: ${result.extracted_data.total || 'None'}`);
        console.log(`   New confidence: ${result.confidence}%`);
      }
    } else {
      console.log(`   ❌ Failed to reprocess`);
    }
    
    // Wait between reprocessing
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  console.log('\n✅ Reprocessing complete!');
}

reprocessEmails().catch(console.error);