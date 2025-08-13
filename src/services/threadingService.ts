/**
 * Threading Service
 * Handles email thread detection and grouping
 */

import { logger } from './logger.js';
import { db } from '../repositories/database.repository.js';
import crypto from 'crypto';

export interface ThreadInfo {
  threadId: string;
  threadSubject: string;
  messageCount: number;
  participants: string[];
  firstMessageDate: Date;
  lastMessageDate: Date;
  hasAttachments: boolean;
}

export interface EmailThreadData {
  messageId: string;
  inReplyTo?: string;
  references?: string[];
  subject: string;
  from: string;
  to: string[];
  date: Date;
}

export class ThreadingService {
  private readonly THREAD_TIMEOUT_HOURS = 72; // Group emails within 72 hours

  /**
   * Identify or create thread for an email
   */
  async identifyThread(emailData: EmailThreadData): Promise<string> {
    // Check for explicit thread references
    if (emailData.references?.length) {
      const existingThread = await this.findThreadByReferences(emailData.references);
      if (existingThread) {
        logger.debug('Found thread by references', { 
          threadId: existingThread,
          references: emailData.references 
        });
        return existingThread;
      }
    }

    // Check for In-Reply-To header
    if (emailData.inReplyTo) {
      const existingThread = await this.findThreadByMessageId(emailData.inReplyTo);
      if (existingThread) {
        logger.debug('Found thread by In-Reply-To', { 
          threadId: existingThread,
          inReplyTo: emailData.inReplyTo 
        });
        return existingThread;
      }
    }

    // Try subject-based threading
    const normalizedSubject = this.normalizeSubject(emailData.subject);
    const subjectThread = await this.findThreadBySubject(
      normalizedSubject,
      emailData.from,
      emailData.to,
      emailData.date
    );

    if (subjectThread) {
      logger.debug('Found thread by subject', { 
        threadId: subjectThread,
        subject: normalizedSubject 
      });
      return subjectThread;
    }

    // Create new thread
    const newThreadId = this.generateThreadId(emailData);
    logger.info('Created new thread', { 
      threadId: newThreadId,
      subject: emailData.subject 
    });
    
    return newThreadId;
  }

  /**
   * Find thread by message references
   */
  private async findThreadByReferences(references: string[]): Promise<string | null> {
    try {
      for (const ref of references) {
        const emails = await db.emails.findAll({
          agentmail_message_id: ref
        });

        if (emails.length > 0 && emails[0].thread_id) {
          return emails[0].thread_id;
        }
      }
    } catch (error) {
      logger.error('Error finding thread by references', error);
    }

    return null;
  }

  /**
   * Find thread by message ID
   */
  private async findThreadByMessageId(messageId: string): Promise<string | null> {
    try {
      const emails = await db.emails.findAll({
        agentmail_message_id: messageId
      });

      if (emails.length > 0 && emails[0].thread_id) {
        return emails[0].thread_id;
      }
    } catch (error) {
      logger.error('Error finding thread by message ID', error);
    }

    return null;
  }

  /**
   * Find thread by subject and participants
   */
  private async findThreadBySubject(
    subject: string,
    from: string,
    to: string[],
    date: Date
  ): Promise<string | null> {
    try {
      // Get recent emails with similar subject
      const cutoffDate = new Date(date.getTime() - this.THREAD_TIMEOUT_HOURS * 60 * 60 * 1000);
      
      const emails = await db.emails.findAll({
        thread_subject: subject
      });

      // Filter by date and participants
      for (const email of emails) {
        const emailDate = new Date(email.created_at);
        
        // Check if within time window
        if (emailDate < cutoffDate) continue;

        // Check if participants overlap
        const hasCommonParticipant = 
          email.sender === from || 
          email.recipient === from ||
          to.includes(email.sender) ||
          to.includes(email.recipient);

        if (hasCommonParticipant && email.thread_id) {
          return email.thread_id;
        }
      }
    } catch (error) {
      logger.error('Error finding thread by subject', error);
    }

    return null;
  }

  /**
   * Normalize subject for threading
   * Removes Re:, Fwd:, and other prefixes
   */
  normalizeSubject(subject: string): string {
    if (!subject) return '';

    // Remove common prefixes
    let normalized = subject
      .replace(/^(Re|RE|Fwd|FWD|Fw|FW):\s*/gi, '')
      .replace(/^(Re|RE|Fwd|FWD|Fw|FW)\[\d+\]:\s*/gi, '') // Re[2]:
      .trim();

    // Remove trailing spaces and normalize whitespace
    normalized = normalized.replace(/\s+/g, ' ').trim();

    return normalized;
  }

  /**
   * Generate a new thread ID
   */
  private generateThreadId(emailData: EmailThreadData): string {
    const data = `${emailData.subject}${emailData.from}${emailData.date.toISOString()}`;
    return crypto.createHash('sha256').update(data).digest('hex').substring(0, 16);
  }

  /**
   * Get thread information
   */
  async getThreadInfo(threadId: string): Promise<ThreadInfo | null> {
    try {
      const emails = await db.emails.findByThreadId(threadId);
      
      if (emails.length === 0) {
        return null;
      }

      const participants = new Set<string>();
      let hasAttachments = false;
      const dates: Date[] = [];

      for (const email of emails) {
        participants.add(email.sender);
        participants.add(email.recipient);
        
        if (email.attachments?.length > 0) {
          hasAttachments = true;
        }

        dates.push(new Date(email.created_at));
      }

      dates.sort((a, b) => a.getTime() - b.getTime());

      return {
        threadId,
        threadSubject: emails[0].thread_subject || emails[0].subject,
        messageCount: emails.length,
        participants: Array.from(participants),
        firstMessageDate: dates[0],
        lastMessageDate: dates[dates.length - 1],
        hasAttachments
      };
    } catch (error) {
      logger.error('Error getting thread info', error, { threadId });
      return null;
    }
  }

  /**
   * Merge threads (when we discover they're actually the same conversation)
   */
  async mergeThreads(primaryThreadId: string, secondaryThreadId: string): Promise<void> {
    try {
      logger.info('Merging threads', { 
        primary: primaryThreadId, 
        secondary: secondaryThreadId 
      });

      // Get all emails from secondary thread
      const secondaryEmails = await db.emails.findByThreadId(secondaryThreadId);

      // Update them to use primary thread ID
      for (const email of secondaryEmails) {
        await db.emails.update(email.id, {
          thread_id: primaryThreadId
        });
      }

      logger.info('Threads merged successfully', {
        primary: primaryThreadId,
        emailsMoved: secondaryEmails.length
      });
    } catch (error) {
      logger.error('Error merging threads', error, {
        primary: primaryThreadId,
        secondary: secondaryThreadId
      });
      throw error;
    }
  }

  /**
   * Check if email is part of a conversation
   */
  isReply(subject: string): boolean {
    const replyPrefixes = /^(Re|RE|Fwd|FWD|Fw|FW):/;
    return replyPrefixes.test(subject);
  }

  /**
   * Extract thread participants from email headers
   */
  extractParticipants(emailData: EmailThreadData): string[] {
    const participants = new Set<string>();
    
    participants.add(emailData.from);
    emailData.to.forEach(recipient => participants.add(recipient));

    return Array.from(participants);
  }

  /**
   * Get conversation history for a thread
   */
  async getConversationHistory(threadId: string): Promise<any[]> {
    try {
      const emails = await db.emails.findByThreadId(threadId);
      
      // Sort by date
      emails.sort((a, b) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );

      return emails.map(email => ({
        id: email.id,
        from: email.sender,
        to: email.recipient,
        subject: email.subject,
        date: email.created_at,
        body: email.body,
        hasAttachments: (email.attachments?.length || 0) > 0,
        documentCount: email.document_count || 0,
        documentTypes: email.document_types || []
      }));
    } catch (error) {
      logger.error('Error getting conversation history', error, { threadId });
      return [];
    }
  }

  /**
   * Clean up old threads (maintenance)
   */
  async cleanupOldThreads(daysOld: number = 90): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      logger.info('Cleaning up old threads', { 
        cutoffDate: cutoffDate.toISOString() 
      });

      // This would need to be implemented in the repository
      // For now, just return 0
      return 0;
    } catch (error) {
      logger.error('Error cleaning up old threads', error);
      return 0;
    }
  }
}

// Export singleton instance
export const threadingService = new ThreadingService();

export default threadingService;