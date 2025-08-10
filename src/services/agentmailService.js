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
    
    console.log(`Fetching attachment: ${attachmentId} from thread: ${threadId}`);
    
    // Note: The API returns a 302 redirect to the actual file
    // node-fetch follows redirects by default
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
      },
      redirect: 'follow' // Explicitly follow redirects
    });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch attachment: ${response.status}`);
    }
    
    // Get the attachment as a buffer
    const buffer = await response.buffer();
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    
    console.log(`✅ Downloaded attachment: ${buffer.length} bytes, type: ${contentType}`);
    
    return {
      buffer,
      contentType,
      size: buffer.length
    };
  } catch (error) {
    console.error('Error fetching attachment:', error);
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
    
    for (const attachment of message.attachments) {
      try {
        // CRITICAL FIX: Use 'id' or 'attachment_id' field (webhook sends 'id')
        const attachmentId = attachment.id || attachment.attachment_id;
        
        if (!attachmentId) {
          console.error('❌ No attachment ID found for:', attachment.filename);
          console.error('   Attachment object:', JSON.stringify(attachment));
          continue;
        }
        
        console.log(`   Fetching ${attachment.filename} (ID: ${attachmentId})...`);
        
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
    from: message.from || 'unknown@email.com',
    to: message.to || `${inboxId}@agentmail.to`,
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