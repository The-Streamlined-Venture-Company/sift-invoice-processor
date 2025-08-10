#!/usr/bin/env node

import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { exec } from 'child_process';
import { promisify } from 'util';

dotenv.config();

const execAsync = promisify(exec);
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

console.log('🔥 COMPLETE SYSTEM RESET STARTING...\n');

// Step 1: Kill all running processes
async function killAllProcesses() {
  console.log('🛑 Step 1: Killing all server and monitor processes...');
  try {
    await execAsync('pkill -f "server.js" 2>/dev/null || true');
    await execAsync('pkill -f "smart-email-monitor.js" 2>/dev/null || true');
    await execAsync('pkill -f "nodemon" 2>/dev/null || true');
    console.log('   ✅ All processes killed\n');
  } catch (error) {
    console.log('   ⚠️ Some processes may not have been running\n');
  }
}

// Step 2: Delete all database records
async function deleteAllDatabaseRecords() {
  console.log('🗑️ Step 2: Deleting ALL database records...');
  
  try {
    // Delete in correct order due to foreign key constraints
    const tables = [
      'processing_logs',
      'processed_emails',
      'ai_configs',
      'clients'
    ];
    
    for (const table of tables) {
      const { error } = await supabase
        .from(table)
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all
      
      if (error) {
        console.log(`   ⚠️ Error deleting ${table}:`, error.message);
      } else {
        console.log(`   ✅ Deleted all records from ${table}`);
      }
    }
    
    // Recreate the client
    console.log('\n   🔄 Recreating client record...');
    const { data: newClient, error: clientError } = await supabase
      .from('clients')
      .insert({
        name: 'Default Client',
        agentmail_inbox: 'siftmail@agentmail.to',
        authorized_senders: ['zee@thevinylfactory.com'],
        custom_fields: [{
          id: 'field_1754806309392',
          name: 'Country',
          type: 'text',
          enabled: true,
          required: false,
          description: 'Extract the country the business invoicing is based in'
        }]
      })
      .select()
      .single();
    
    if (clientError) {
      console.error('   ❌ Error creating client:', clientError);
    } else {
      console.log('   ✅ Client recreated with ID:', newClient.id);
      
      // Create AI config for the client
      const { error: aiError } = await supabase
        .from('ai_configs')
        .insert({
          client_id: newClient.id,
          provider: 'anthropic',
          model: 'claude-3-5-sonnet-20241022',
          confidence_threshold: 85
        });
      
      if (!aiError) {
        console.log('   ✅ AI config created');
      }
    }
  } catch (error) {
    console.error('   ❌ Database error:', error);
  }
  
  console.log();
}

// Step 3: Delete all AgentMail emails (using threads endpoint)
async function deleteAllAgentMailEmails() {
  console.log('📧 Step 3: Deleting ALL emails from AgentMail...');
  
  try {
    // First try to get threads
    const threadsResponse = await fetch('https://api.agentmail.to/v0/inboxes/siftmail@agentmail.to/threads', {
      headers: {
        'x-api-key': process.env.AGENTMAIL_API_KEY
      }
    });
    
    if (threadsResponse.ok) {
      const threads = await threadsResponse.json();
      
      if (Array.isArray(threads) && threads.length > 0) {
        console.log(`   Found ${threads.length} threads to delete`);
        
        for (const thread of threads) {
          const threadId = thread.thread_id || thread.id;
          
          // Delete all messages in the thread
          const messagesResponse = await fetch(`https://api.agentmail.to/v0/inboxes/siftmail@agentmail.to/threads/${threadId}/messages`, {
            headers: {
              'x-api-key': process.env.AGENTMAIL_API_KEY
            }
          });
          
          if (messagesResponse.ok) {
            const messages = await messagesResponse.json();
            
            for (const message of messages || []) {
              const messageId = message.message_id || message.id;
              const deleteResponse = await fetch(`https://api.agentmail.to/v0/inboxes/siftmail@agentmail.to/messages/${messageId}`, {
                method: 'DELETE',
                headers: {
                  'x-api-key': process.env.AGENTMAIL_API_KEY
                }
              });
              
              if (deleteResponse.ok) {
                console.log(`   ✅ Deleted message: ${message.subject || messageId}`);
              }
            }
          }
          
          // Try to delete the thread itself
          const deleteThreadResponse = await fetch(`https://api.agentmail.to/v0/inboxes/siftmail@agentmail.to/threads/${threadId}`, {
            method: 'DELETE',
            headers: {
              'x-api-key': process.env.AGENTMAIL_API_KEY
            }
          });
          
          if (deleteThreadResponse.ok) {
            console.log(`   ✅ Deleted thread: ${threadId}`);
          }
        }
      } else {
        console.log('   ✅ No threads found in AgentMail');
      }
    }
    
    // Also try the emails endpoint
    const emailsResponse = await fetch('https://api.agentmail.to/api/emails/siftmail@agentmail.to', {
      headers: {
        'x-api-key': process.env.AGENTMAIL_API_KEY
      }
    });
    
    if (emailsResponse.ok) {
      const emailsData = await emailsResponse.json();
      const emails = Array.isArray(emailsData) ? emailsData : (emailsData.emails || []);
      
      if (emails.length > 0) {
        console.log(`   Found ${emails.length} additional emails to delete`);
        
        for (const email of emails) {
          const messageId = email.message_id || email.id;
          const deleteResponse = await fetch(`https://api.agentmail.to/api/emails/siftmail@agentmail.to/${messageId}`, {
            method: 'DELETE',
            headers: {
              'x-api-key': process.env.AGENTMAIL_API_KEY
            }
          });
          
          if (deleteResponse.ok) {
            console.log(`   ✅ Deleted email: ${email.subject || messageId}`);
          }
        }
      }
    }
    
    console.log('   ✅ AgentMail inbox cleared\n');
  } catch (error) {
    console.error('   ❌ Error clearing AgentMail:', error.message);
    console.log();
  }
}

// Step 4: Clear all log files
async function clearLogFiles() {
  console.log('📝 Step 4: Clearing all log files...');
  try {
    await execAsync('rm -f /tmp/server.log /tmp/monitor.log /tmp/fresh-monitor.log 2>/dev/null || true');
    console.log('   ✅ Log files cleared\n');
  } catch (error) {
    console.log('   ⚠️ Some log files may not have existed\n');
  }
}

// Step 5: Verify everything is clean
async function verifyClean() {
  console.log('✅ Step 5: Verifying everything is clean...');
  
  let allClean = true;
  
  // Check database
  const { data: emails } = await supabase
    .from('processed_emails')
    .select('id');
  
  if (emails && emails.length > 0) {
    console.log(`   ⚠️ Found ${emails.length} emails still in database`);
    allClean = false;
  } else {
    console.log('   ✅ Database is clean');
  }
  
  // Check AgentMail
  try {
    const response = await fetch('https://api.agentmail.to/v0/inboxes/siftmail@agentmail.to/threads', {
      headers: {
        'x-api-key': process.env.AGENTMAIL_API_KEY
      }
    });
    
    if (response.ok) {
      const threads = await response.json();
      if (Array.isArray(threads) && threads.length > 0) {
        console.log(`   ⚠️ Found ${threads.length} threads still in AgentMail`);
        allClean = false;
      } else {
        console.log('   ✅ AgentMail is clean');
      }
    }
  } catch (error) {
    console.log('   ⚠️ Could not verify AgentMail status');
  }
  
  // Check for running processes
  try {
    const { stdout } = await execAsync('ps aux | grep -E "(server.js|smart-email-monitor)" | grep -v grep | wc -l');
    const processCount = parseInt(stdout.trim());
    if (processCount > 0) {
      console.log(`   ⚠️ Found ${processCount} processes still running`);
      allClean = false;
    } else {
      console.log('   ✅ No processes running');
    }
  } catch (error) {
    console.log('   ✅ No processes running');
  }
  
  console.log();
  
  if (allClean) {
    console.log('🎉 SYSTEM COMPLETELY RESET AND CLEAN!');
    console.log('\nYou can now:');
    console.log('1. Run: npm run dev');
    console.log('2. Run: node scripts/smart-email-monitor.js');
    console.log('3. Send fresh test emails to siftmail@agentmail.to\n');
  } else {
    console.log('⚠️ SOME ITEMS MAY STILL NEED CLEANUP');
    console.log('Run this script again or manually check the items above.\n');
  }
}

// Run all steps
async function main() {
  await killAllProcesses();
  await deleteAllDatabaseRecords();
  await deleteAllAgentMailEmails();
  await clearLogFiles();
  await verifyClean();
  
  process.exit(0);
}

main().catch(console.error);