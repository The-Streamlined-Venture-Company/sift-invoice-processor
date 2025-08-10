#!/usr/bin/env node

import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const API_KEY = process.env.AGENTMAIL_API_KEY;
const INBOX_ID = 'siftmail@agentmail.to';

async function debugCrownGas() {
  console.log('🔍 Searching for Crown Gas email in AgentMail...\n');
  
  try {
    // Get recent threads
    const response = await axios.get(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads`, {
      headers: {
        'Authorization': `Bearer ${API_KEY}`
      }
    });
    
    const threads = response.data.threads || [];
    const crownGasThreads = threads.filter(t => 
      t.subject && t.subject.includes('Crown Gas')
    );
    
    if (crownGasThreads.length === 0) {
      console.log('❌ No Crown Gas emails found in AgentMail');
      return;
    }
    
    console.log(`Found ${crownGasThreads.length} Crown Gas thread(s)\n`);
    
    for (const thread of crownGasThreads) {
      console.log('📧 Thread Details:');
      console.log('   Subject:', thread.subject);
      console.log('   Thread ID:', thread.thread_id);
      console.log('   Created:', thread.created_at);
      console.log('   Has Attachments:', thread.has_attachments || false);
      console.log('   Attachment Count:', thread.attachment_count || 0);
      
      // Get full thread details
      const threadDetailResponse = await axios.get(
        `https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads/${thread.thread_id}`,
        {
          headers: {
            'Authorization': `Bearer ${API_KEY}`
          }
        }
      );
      
      const threadDetail = threadDetailResponse.data;
      console.log('\n📎 Attachments in thread:');
      
      if (threadDetail.attachments && threadDetail.attachments.length > 0) {
        threadDetail.attachments.forEach((att, i) => {
          console.log(`   ${i+1}. ${att.filename || 'Unknown'}`);
          console.log(`      - Type: ${att.content_type || 'Unknown'}`);
          console.log(`      - Size: ${att.size || 'Unknown'} bytes`);
          console.log(`      - ID: ${att.attachment_id || att.id}`);
        });
        
        console.log('\n🔄 Attempting to fetch each attachment...');
        
        for (const att of threadDetail.attachments) {
          try {
            const attachmentId = att.attachment_id || att.id;
            console.log(`\n   Fetching: ${att.filename}`);
            
            const attachmentResponse = await axios.get(
              `https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads/${thread.thread_id}/attachments/${attachmentId}`,
              {
                headers: {
                  'Authorization': `Bearer ${API_KEY}`
                },
                responseType: 'arraybuffer'
              }
            );
            
            console.log(`   ✅ Successfully fetched (${attachmentResponse.data.byteLength} bytes)`);
          } catch (fetchError) {
            console.log(`   ❌ Failed to fetch: ${fetchError.response?.status} ${fetchError.message}`);
          }
        }
      } else {
        console.log('   No attachments found in thread details');
      }
      
      // Check messages in thread
      if (threadDetail.messages && threadDetail.messages.length > 0) {
        console.log(`\n📨 Messages in thread: ${threadDetail.messages.length}`);
        threadDetail.messages.forEach((msg, i) => {
          console.log(`   Message ${i+1}:`);
          console.log(`      - ID: ${msg.id}`);
          console.log(`      - Has Attachments: ${msg.has_attachments || false}`);
          if (msg.attachments && msg.attachments.length > 0) {
            console.log(`      - Attachments: ${msg.attachments.length}`);
            msg.attachments.forEach(att => {
              console.log(`         • ${att.filename} (${att.content_type})`);
            });
          }
        });
      }
    }
    
  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
  }
}

debugCrownGas();