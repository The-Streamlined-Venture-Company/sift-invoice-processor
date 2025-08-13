import fetch from 'node-fetch';
import dotenv from 'dotenv';
import fs from 'fs/promises';
import { fetchAttachment } from '../src/services/agentmailService.js';

dotenv.config();

const INBOX_ID = 'siftmail@agentmail.to';

async function fetchRentokilPDF() {
  logger.info('Fetching Rentokil invoice PDF...');
  
  // Get all threads
  const response = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads`, {
    headers: {
      'Authorization': `Bearer ${process.env.AGENTMAIL_API_KEY}`,
      'Accept': 'application/json'
    }
  });
  
  const data = await response.json();
  const threads = data.threads || [];
  
  // Find Rentokil thread
  const rentokilThread = threads.find(t => 
    t.subject?.includes('Rentokil')
  );
  
  if (!rentokilThread) {
    logger.info('Rentokil thread not found');
    return;
  }
  
  console.log('Found thread:', rentokilThread.subject);
  
  // Get full thread
  const fullThreadResponse = await fetch(`https://api.agentmail.to/v0/inboxes/${INBOX_ID}/threads/${rentokilThread.thread_id}`, {
    headers: {
      'Authorization': `Bearer ${process.env.AGENTMAIL_API_KEY}`,
      'Accept': 'application/json'
    }
  });
  
  const fullThread = await fullThreadResponse.json();
  
  // Find message with attachment
  const messageWithAttachment = fullThread.messages?.find(m => m.attachments?.length > 0);
  
  if (messageWithAttachment && messageWithAttachment.attachments?.length > 0) {
    const attachment = messageWithAttachment.attachments[0];
    console.log('Found attachment:', attachment.filename);
    
    // Download attachment
    const attachmentData = await fetchAttachment(
      INBOX_ID,
      rentokilThread.thread_id,
      attachment.attachment_id
    );
    
    // Save PDF
    const pdfPath = `rentokil_invoice.pdf`;
    await fs.writeFile(pdfPath, attachmentData.buffer);
    logger.info(`✅ Saved PDF to: ${pdfPath}`);
    
    return pdfPath;
  }
}

fetchRentokilPDF().catch(console.error);