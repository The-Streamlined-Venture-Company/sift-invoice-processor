#!/usr/bin/env node
import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

const AGENTMAIL_API_KEY = "6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23";

async function checkEmails() {
  console.log('📧 Checking AgentMail inbox: sift@agentmail.to');
  
  // Try different possible endpoints
  const endpoints = [
    'https://api.agentmail.to/messages/list',
    'https://api.agentmail.to/v1/messages',
    'https://api.agentmail.to/inboxes/sift/messages',
    'https://api.agentmail.to/threads/list'
  ];
  
  for (const url of endpoints) {
    console.log(`\nTrying: ${url}`);
    
    try {
      // Try Bearer auth
      const response1 = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
        }
      });
      
      console.log(`Bearer Auth - Status: ${response1.status}`);
      if (response1.ok) {
        const data = await response1.json();
        console.log('Success with Bearer auth!');
        console.log(JSON.stringify(data, null, 2));
        return data;
      } else {
        const text = await response1.text();
        console.log(`Response: ${text}`);
      }
      
      // Try X-API-Key
      const response2 = await fetch(url, {
        headers: {
          'X-API-Key': AGENTMAIL_API_KEY
        }
      });
      
      console.log(`X-API-Key - Status: ${response2.status}`);
      if (response2.ok) {
        const data = await response2.json();
        console.log('Success with X-API-Key!');
        console.log(JSON.stringify(data, null, 2));
        return data;
      } else {
        const text = await response2.text();
        console.log(`Response: ${text}`);
      }
      
    } catch (error) {
      console.log(`Error: ${error.message}`);
    }
  }
  
  console.log('\n❌ Could not retrieve emails');
  console.log('The AgentMail API might require:');
  console.log('1. Different authentication format');
  console.log('2. Additional parameters (inbox_id, etc)');
  console.log('3. Manual webhook setup through their dashboard');
  console.log('\nContact support@agentmail.to for assistance');
}

// Run the check
checkEmails().catch(console.error);