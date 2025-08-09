import fetch from 'node-fetch';

const AGENTMAIL_KEY = 'key_live_T8kC9DxP38Igu9DWE6IXlnkV';

async function processRemainingEmails() {
  // First, get the messages again
  const response = await fetch('https://api.agentmail.to/v1/inboxes/siftmail/messages', {
    headers: {
      'Authorization': `Bearer ${AGENTMAIL_KEY}`,
      'Content-Type': 'application/json'
    }
  });
  
  const data = await response.json();
  
  if (!data.messages) {
    console.log('No messages found. Response:', JSON.stringify(data, null, 2));
    return;
  }
  
  console.log('Found', data.messages.length, 'total messages in inbox');
  
  // We already processed 2 (indices 0 and 1), so process the rest
  const remainingMessages = data.messages.slice(2);
  console.log('Processing remaining', remainingMessages.length, 'messages...\n');
  
  for (let i = 0; i < remainingMessages.length; i++) {
    const msg = remainingMessages[i];
    console.log(`Processing message ${i+3}: ${msg.subject}`);
    console.log(`  From: ${msg.from}`);
    console.log(`  Date: ${msg.created_at}`);
    
    // Send to webhook
    const webhookResponse = await fetch('http://localhost:3001/webhook/agentmail/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        event: 'message.received',
        data: {
          message: msg
        }
      })
    });
    
    const result = await webhookResponse.json();
    console.log(`  Result: ${result.success ? '✅ Success' : '❌ Failed'}`);
    if (!result.success) {
      console.log('  Error:', result.error);
    }
    console.log('');
    
    // Wait a bit between messages
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  console.log('✅ All messages processed!');
}

processRemainingEmails().catch(console.error);