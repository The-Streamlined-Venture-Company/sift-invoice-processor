import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

const AGENTMAIL_API_KEY = '6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23';

async function processRentokilEmails() {
  console.log('📧 Fetching threads from siftmail@agentmail.to...\n');
  
  // Get all threads
  const response = await fetch('https://api.agentmail.to/v0/inboxes/siftmail@agentmail.to/threads', {
    headers: {
      'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
      'Content-Type': 'application/json'
    }
  });
  
  const data = await response.json();
  console.log(`Found ${data.threads.length} threads\n`);
  
  // Find Rentokil emails
  const rentokilThreads = data.threads.filter(t => 
    t.subject && t.subject.toLowerCase().includes('rentokil')
  );
  
  console.log(`Found ${rentokilThreads.length} Rentokil email(s)\n`);
  
  for (const thread of rentokilThreads) {
    console.log(`Processing: ${thread.subject}`);
    console.log(`  Thread ID: ${thread.thread_id}`);
    console.log(`  Attachments: ${thread.attachments?.length || 0}`);
    
    // Send to webhook
    const webhookResponse = await fetch('http://localhost:3001/webhook/agentmail', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        event: 'message.received',
        data: {
          id: thread.thread_id,
          thread_id: thread.thread_id,
          subject: thread.subject,
          from: thread.from_email || 'zee@thevinylfactory.com',
          to: 'siftmail@agentmail.to',
          text: thread.body || thread.subject,
          body: thread.body || thread.subject,
          attachments: thread.attachments || [],
          headers: {}
        }
      })
    });
    
    const result = await webhookResponse.json();
    console.log(`  Result: ${result.success ? '✅ Success' : '❌ Failed'}`);
    if (result.processedId) {
      console.log(`  Processed ID: ${result.processedId}`);
    }
    if (!result.success && result.error) {
      console.log(`  Error: ${result.error}`);
    }
    console.log('');
  }
  
  console.log('✅ Processing complete!');
  console.log('\n📊 Check dashboard at http://localhost:5174');
}

processRentokilEmails().catch(console.error);