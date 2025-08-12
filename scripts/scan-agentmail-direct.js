#!/usr/bin/env node

/**
 * Scan AgentMail directly to find emails with different attachment patterns
 */

import fetch from 'node-fetch';
import dotenv from 'dotenv';
import { supabase } from '../src/utils/supabaseServer.js';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY;
const AGENTMAIL_INBOX = 'siftmail@agentmail.to';

async function scanAgentMail() {
  console.log('🔍 Scanning AgentMail for all email patterns...\n');
  
  try {
    // Get all threads from AgentMail
    const response = await fetch(
      `https://api.agentmail.to/v0/inboxes/${AGENTMAIL_INBOX}/threads`,
      {
        headers: {
          'Authorization': `Bearer ${AGENTMAIL_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    if (!response.ok) {
      throw new Error(`AgentMail API error: ${response.status}`);
    }
    
    const data = await response.json();
    const threads = data.threads || [];
    
    console.log(`Found ${threads.length} threads in AgentMail\n`);
    
    // Check which ones are already processed
    const { data: processedEmails } = await supabase
      .from('processed_emails')
      .select('email_message_id, email_subject');
    
    const processedIds = new Set(processedEmails?.map(e => e.email_message_id) || []);
    
    // Analyze each thread
    const patterns = {
      unprocessed: [],
      multiplePDFs: [],
      zipFiles: [],
      mixedTypes: [],
      multipleInvoices: []
    };
    
    for (const thread of threads) {
      const isProcessed = processedIds.has(thread.id);
      
      // Get thread details
      const messages = thread.messages || [];
      const latestMessage = messages[messages.length - 1] || {};
      const attachments = latestMessage.attachments || [];
      
      if (!isProcessed) {
        patterns.unprocessed.push({
          id: thread.id,
          subject: thread.subject,
          from: latestMessage.from,
          attachmentCount: attachments.length,
          date: thread.created_at
        });
      }
      
      // Analyze attachment patterns
      const pdfCount = attachments.filter(a => 
        a.content_type === 'application/pdf' || 
        a.filename?.toLowerCase().endsWith('.pdf')
      ).length;
      
      const zipCount = attachments.filter(a => 
        a.content_type === 'application/zip' || 
        a.filename?.toLowerCase().endsWith('.zip')
      ).length;
      
      const imageCount = attachments.filter(a => 
        a.content_type?.startsWith('image/')
      ).length;
      
      if (pdfCount > 1) {
        patterns.multiplePDFs.push({
          id: thread.id,
          subject: thread.subject,
          pdfCount,
          processed: isProcessed
        });
      }
      
      if (zipCount > 0) {
        patterns.zipFiles.push({
          id: thread.id,
          subject: thread.subject,
          zipFiles: attachments.filter(a => a.filename?.endsWith('.zip')).map(a => a.filename),
          processed: isProcessed
        });
      }
      
      if (attachments.length > 1 && pdfCount > 0 && imageCount > 0) {
        patterns.mixedTypes.push({
          id: thread.id,
          subject: thread.subject,
          types: { pdf: pdfCount, image: imageCount },
          processed: isProcessed
        });
      }
      
      // Check for multi-invoice patterns in subject
      if (thread.subject?.match(/multiple|batch|bundle|monthly/i)) {
        patterns.multipleInvoices.push({
          id: thread.id,
          subject: thread.subject,
          processed: isProcessed
        });
      }
    }
    
    // Report findings
    console.log('=' .repeat(60));
    console.log('AGENTMAIL SCAN RESULTS');
    console.log('=' .repeat(60));
    
    console.log(`\n❌ UNPROCESSED EMAILS: ${patterns.unprocessed.length}`);
    if (patterns.unprocessed.length > 0) {
      patterns.unprocessed.slice(0, 5).forEach(e => {
        console.log(`   ID: ${e.id}`);
        console.log(`   Subject: ${e.subject}`);
        console.log(`   Attachments: ${e.attachmentCount}`);
        console.log(`   Date: ${e.date}`);
        console.log();
      });
    }
    
    console.log(`\n📑 MULTIPLE PDFs: ${patterns.multiplePDFs.length}`);
    patterns.multiplePDFs.forEach(e => {
      console.log(`   ${e.processed ? '✅' : '❌'} ${e.subject} (${e.pdfCount} PDFs)`);
    });
    
    console.log(`\n📦 ZIP FILES: ${patterns.zipFiles.length}`);
    patterns.zipFiles.forEach(e => {
      console.log(`   ${e.processed ? '✅' : '❌'} ${e.subject}`);
      console.log(`      Files: ${e.zipFiles.join(', ')}`);
    });
    
    console.log(`\n🎨 MIXED FILE TYPES: ${patterns.mixedTypes.length}`);
    patterns.mixedTypes.forEach(e => {
      console.log(`   ${e.processed ? '✅' : '❌'} ${e.subject}`);
      console.log(`      PDF: ${e.types.pdf}, Image: ${e.types.image}`);
    });
    
    return patterns;
    
  } catch (error) {
    console.error('Error scanning AgentMail:', error);
  }
}

scanAgentMail().catch(console.error);