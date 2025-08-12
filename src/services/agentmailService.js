import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY || '6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23';
const AGENTMAIL_API_BASE = 'https://api.agentmail.to/v0';

/**
 * Fetch attachment data from AgentMail
 */
export const fetchAttachment = async (inboxId, threadId, attachmentId) => {
  try {
    // The API wants the FULL email address as the inbox_id
    const fullInboxId = inboxId.includes('@') ? inboxId : `${inboxId}@agentmail.to`;
    const url = `${AGENTMAIL_API_BASE}/inboxes/${fullInboxId}/threads/${threadId}/attachments/${attachmentId}`;
    
    console.log(`Fetching attachment from URL: ${url}`);
    console.log(`  Inbox: ${fullInboxId}`);
    console.log(`  Thread: ${threadId}`);
    console.log(`  Attachment: ${attachmentId}`);
    
    // Note: The API returns a 302 redirect to the actual file
    // node-fetch follows redirects by default
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
      },
      redirect: 'follow', // Explicitly follow redirects
      follow: 20 // Maximum number of redirects to follow
    });
    
    console.log(`  Response status: ${response.status}`);
    console.log(`  Response URL: ${response.url}`);
    
    if (!response.ok) {
      // Try to get error details
      let errorDetails = '';
      try {
        const text = await response.text();
        errorDetails = text.substring(0, 500);
      } catch (e) {
        errorDetails = 'Could not read response body';
      }
      
      console.error(`  Response headers:`, Object.fromEntries(response.headers.entries()));
      console.error(`  Response body: ${errorDetails}`);
      
      throw new Error(`Failed to fetch attachment: ${response.status} - ${errorDetails}`);
    }
    
    // Get the attachment as a buffer
    const buffer = await response.arrayBuffer(); // Use arrayBuffer() instead of deprecated buffer()
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    
    console.log(`✅ Downloaded attachment: ${buffer.byteLength} bytes, type: ${contentType}`);
    
    return {
      buffer: Buffer.from(buffer), // Convert ArrayBuffer to Buffer
      contentType,
      size: buffer.byteLength
    };
  } catch (error) {
    console.error('Error fetching attachment:', error.message);
    console.error('Full error:', error);
    throw error;
  }
};

/**
 * Process AgentMail message with attachments
 */
export const processAgentMailMessage = async (message, inboxId) => {
  const processedAttachments = [];
  
  // The API wants the FULL email address as the inbox_id
  const fullInboxId = inboxId.includes('@') ? inboxId : `${inboxId}@agentmail.to`;
  
  // Check if message has attachments
  if (message.attachments && message.attachments.length > 0) {
    console.log(`📎 Processing ${message.attachments.length} attachments from webhook`);
    console.log(`   Message ID: ${message.id || message.message_id}`);
    console.log(`   Thread ID: ${message.thread_id}`);
    
    for (let i = 0; i < message.attachments.length; i++) {
      const attachment = message.attachments[i];
      console.log(`\n   Attachment ${i + 1}/${message.attachments.length}:`);
      console.log(`   Raw attachment data:`, JSON.stringify(attachment, null, 2));
      
      try {
        // CRITICAL FIX: Use 'attachment_id' field (AgentMail uses attachment_id)
        const attachmentId = attachment.attachment_id || attachment.id;
        
        if (!attachmentId) {
          console.error('❌ No attachment ID found for:', attachment.filename || 'unknown');
          console.error('   Full attachment object:', JSON.stringify(attachment, null, 2));
          continue;
        }
        
        console.log(`   Fetching ${attachment.filename || 'unknown'} (ID: ${attachmentId})...`);
        
        // Fetch the actual attachment data
        const attachmentData = await fetchAttachment(
          fullInboxId,
          message.thread_id || message.id,
          attachmentId
        );
        
        processedAttachments.push({
          filename: attachment.filename,
          mimetype: attachment.content_type || attachmentData.contentType,
          size: attachment.size || attachmentData.size,
          buffer: attachmentData.buffer,
          attachment_id: attachmentId
        });
        
        console.log(`   ✅ Fetched: ${attachment.filename} (${attachmentData.size} bytes)`);
      } catch (error) {
        console.error(`   ❌ Failed to fetch attachment ${attachment.filename}:`, error.message);
        // Don't silently fail - this is critical!
        console.error(`   Full error:`, error);
      }
    }
    
    if (processedAttachments.length === 0 && message.attachments.length > 0) {
      console.error('⚠️ WARNING: Had attachments but failed to fetch any!');
    }
  }
  
  return {
    from: message.from?.[0]?.email || message.from || 'unknown@email.com',
    to: message.to?.[0]?.email || message.to || `${inboxId}@agentmail.to`,
    subject: message.subject || 'No subject',
    body: message.text || message.body || '',
    html: message.html || '',
    attachments: processedAttachments,
    headers: message.headers || {},
    messageId: message.id,
    threadId: message.thread_id
  };
};

export default {
  fetchAttachment,
  processAgentMailMessage
};