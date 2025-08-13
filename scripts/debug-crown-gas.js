#!/usr/bin/env node

import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const API_KEY = process.env.AGENTMAIL_API_KEY;
const INBOX_ID = 'siftmail@agentmail.to';

async function debugCrownGas() {
  logger.info('🔍 Searching for Crown Gas email in AgentMail...\n');
  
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
      logger.info('❌ No Crown Gas emails found in AgentMail');
      return;
    }
    
    logger.info(`Found ${crownGasThreads.length} Crown Gas thread(s)\n`);
    
    for (const thread of crownGasThreads) {
      logger.info('📧 Thread Details:');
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
      logger.info('\n📎 Attachments in thread:');
      
      if (threadDetail.attachments && threadDetail.attachments.length > 0) {
        threadDetail.attachments.forEach((att, i) => {
          logger.info(`   ${i+1}. ${att.filename || 'Unknown'}`);
          logger.info(`      - Type: ${att.content_type || 'Unknown'}`);
          logger.info(`      - Size: ${att.size || 'Unknown'} bytes`);
          logger.info(`      - ID: ${att.attachment_id || att.id}`);
        });
        
        logger.info('\n🔄 Attempting to fetch each attachment...');
        
        for (const att of threadDetail.attachments) {
          try {
            const attachmentId = att.attachment_id || att.id;
            logger.info(`\n   Fetching: ${att.filename}`);
            
            const attachmentResponse = await axios.get(
              `https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads/${thread.thread_id}/attachments/${attachmentId}`,
              {
                headers: {
                  'Authorization': `Bearer ${API_KEY}`
                },
                responseType: 'arraybuffer'
              }
            );
            
            logger.info(`   ✅ Successfully fetched (${attachmentResponse.data.byteLength} bytes)`);
          } catch (fetchError) {
            logger.info(`   ❌ Failed to fetch: ${fetchError.response?.status} ${fetchError.message}`);
          }
        }
      } else {
        logger.info('   No attachments found in thread details');
      }
      
      // Check messages in thread
      if (threadDetail.messages && threadDetail.messages.length > 0) {
        logger.info(`\n📨 Messages in thread: ${threadDetail.messages.length}`);
        threadDetail.messages.forEach((msg, i) => {
          logger.info(`   Message ${i+1}:`);
          logger.info(`      - ID: ${msg.id}`);
          logger.info(`      - Has Attachments: ${msg.has_attachments || false}`);
          if (msg.attachments && msg.attachments.length > 0) {
            logger.info(`      - Attachments: ${msg.attachments.length}`);
            msg.attachments.forEach(att => {
              logger.info(`         • ${att.filename} (${att.content_type})`);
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