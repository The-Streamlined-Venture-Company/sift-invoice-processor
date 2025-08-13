/**
 * Email Processor - Refactored
 * Orchestrates email processing using modular services
 */

import { logger } from './logger.js';
import { db } from '../repositories/database.repository.js';
import { attachmentService } from './attachmentService.js';
import { threadingService } from './threadingService.js';
import { extractionService } from './extractionService.js';
import { notificationService, NotificationEvent } from './notificationService.js';
import { queueService, JobPriority } from './queueService.js';
import type { Email, Client } from '../repositories/database.repository.js';

export interface EmailData {
  from: string;
  to: string | string[];
  subject: string;
  body: string;
  html?: string;
  attachments?: any[];
  headers?: Record<string, any>;
  messageId?: string;
  threadId?: string;
  inReplyTo?: string;
  references?: string[];
}

export interface ProcessingResult {
  id: string;
  status: 'success' | 'failed' | 'partial';
  documentCount: number;
  documentTypes: string[];
  invoices?: any[];
  error?: string;
  processingTime: number;
}

export class EmailProcessor {
  /**
   * Process incoming email
   * This is the main entry point for email processing
   */
  async processIncomingEmail(
    emailData: EmailData,
    clientIdentifier: string,
    existingEmailId?: string
  ): Promise<ProcessingResult> {
    const startTime = Date.now();
    let email: Email | null = null;
    let client: Client | null = null;

    try {
      // 1. Identify client
      client = await this.identifyClient(clientIdentifier);
      if (!client) {
        throw new Error(`Client not found: ${clientIdentifier}`);
      }

      // 2. Create or update email record
      email = await this.createEmailRecord(emailData, client.id, existingEmailId);

      // 3. Identify thread
      const threadId = await threadingService.identifyThread({
        messageId: emailData.messageId || email.id,
        inReplyTo: emailData.inReplyTo,
        references: emailData.references,
        subject: emailData.subject,
        from: emailData.from,
        to: Array.isArray(emailData.to) ? emailData.to : [emailData.to],
        date: new Date(email.created_at)
      });

      // Update email with thread ID
      await db.emails.update(email.id, {
        thread_id: threadId,
        thread_subject: threadingService.normalizeSubject(emailData.subject)
      });

      // 4. Process attachments
      const attachments = await attachmentService.processAttachments(
        emailData.attachments || [],
        {
          extractZip: true,
          filterTypes: ['.pdf', '.doc', '.docx', '.xls', '.xlsx']
        }
      );

      logger.info('Attachments processed', {
        emailId: email.id,
        count: attachments.length,
        types: attachmentService.getMetadata(attachments).types
      });

      // 5. Extract documents
      const extractionResults = await extractionService.extractFromEmail(
        email.id,
        attachments,
        {
          minConfidence: 70,
          parallelProcessing: true
        }
      );

      // 6. Send notifications
      await this.sendNotifications(client, email, extractionResults);

      // 7. Mark as completed
      const processingTime = Date.now() - startTime;
      await db.emails.updateProcessingStatus(email.id, 'completed');

      const result: ProcessingResult = {
        id: email.id,
        status: 'success',
        documentCount: extractionResults.length,
        documentTypes: [...new Set(extractionResults.map(r => r.documentType))],
        invoices: extractionResults.map(r => r.data),
        processingTime
      };

      logger.info('Email processing completed', {
        emailId: email.id,
        clientId: client.id,
        processingTime,
        documentCount: result.documentCount
      });

      return result;

    } catch (error) {
      logger.error('Email processing failed', error, {
        clientId: client?.id,
        emailId: email?.id
      });

      // Update status if we have an email record
      if (email) {
        await db.emails.updateProcessingStatus(
          email.id,
          'failed',
          error instanceof Error ? error.message : 'Unknown error'
        );
      }

      // Send failure notification
      if (client && email) {
        await notificationService.sendWebhook(
          client,
          NotificationEvent.EMAIL_FAILED,
          {
            email_id: email.id,
            error: error instanceof Error ? error.message : 'Unknown error',
            timestamp: new Date().toISOString()
          }
        );
      }

      throw error;
    }
  }

  /**
   * Process email asynchronously using queue
   */
  async processEmailAsync(
    emailData: EmailData,
    clientIdentifier: string
  ): Promise<string> {
    // Add to processing queue
    const jobId = await queueService.addJob(
      'email',
      {
        emailData,
        clientIdentifier,
        timestamp: new Date().toISOString()
      },
      {
        priority: JobPriority.NORMAL,
        maxAttempts: 3
      }
    );

    logger.info('Email queued for processing', {
      jobId,
      from: emailData.from,
      subject: emailData.subject
    });

    return jobId;
  }

  /**
   * Identify client from identifier
   */
  private async identifyClient(identifier: string): Promise<Client | null> {
    // Check if it's an email address (agentmail inbox)
    if (identifier.includes('@')) {
      const clients = await db.clients.findAll({ agentmail_inbox: identifier });
      return clients[0] || null;
    }

    // Check if it's a client ID
    const clientById = await db.clients.findById(identifier);
    if (clientById) return clientById;

    // Check if it's an API key
    const clientByApiKey = await db.clients.findByApiKey(identifier);
    if (clientByApiKey) return clientByApiKey;

    return null;
  }

  /**
   * Create or update email record
   */
  private async createEmailRecord(
    emailData: EmailData,
    clientId: string,
    existingId?: string
  ): Promise<Email> {
    if (existingId) {
      // Update existing record
      return db.emails.update(existingId, {
        processing_status: 'processing',
        sender: emailData.from,
        recipient: Array.isArray(emailData.to) ? emailData.to[0] : emailData.to,
        subject: emailData.subject,
        body: emailData.body,
        attachments: emailData.attachments?.map(a => ({
          filename: a.filename,
          mimetype: a.mimetype,
          size: a.size || a.buffer?.length || 0
        }))
      });
    } else {
      // Create new record
      return db.emails.create({
        client_id: clientId,
        sender: emailData.from,
        recipient: Array.isArray(emailData.to) ? emailData.to[0] : emailData.to,
        subject: emailData.subject,
        body: emailData.body,
        processing_status: 'processing',
        agentmail_message_id: emailData.messageId,
        attachments: emailData.attachments?.map(a => ({
          filename: a.filename,
          mimetype: a.mimetype,
          size: a.size || a.buffer?.length || 0
        })),
        document_types: ['invoice'], // Default, will be updated after extraction
        document_count: 0
      });
    }
  }

  /**
   * Send notifications for processed email
   */
  private async sendNotifications(
    client: Client,
    email: Email,
    extractionResults: any[]
  ): Promise<void> {
    try {
      // Send webhook notification if configured
      if (client.webhook_url) {
        await notificationService.sendWebhook(
          client,
          NotificationEvent.EMAIL_PROCESSED,
          {
            email_id: email.id,
            document_count: extractionResults.length,
            document_types: [...new Set(extractionResults.map(r => r.documentType))],
            processing_time: Date.now() - new Date(email.created_at).getTime(),
            invoices: extractionResults.map(r => ({
              filename: r.filename,
              confidence: r.confidence,
              data: r.data
            }))
          }
        );
      }

      // Queue any additional notifications
      if (extractionResults.length > 0) {
        await queueService.addJob(
          'webhook',
          {
            clientId: client.id,
            event: NotificationEvent.DOCUMENT_EXTRACTED,
            payload: {
              email_id: email.id,
              documents: extractionResults
            }
          },
          {
            priority: JobPriority.LOW,
            delay: 5000 // Delay 5 seconds
          }
        );
      }
    } catch (error) {
      logger.error('Failed to send notifications', error, {
        clientId: client.id,
        emailId: email.id
      });
      // Don't throw - notifications are not critical
    }
  }

  /**
   * Reprocess failed email
   */
  async reprocessEmail(emailId: string): Promise<ProcessingResult> {
    const email = await db.emails.findById(emailId);
    if (!email) {
      throw new Error(`Email not found: ${emailId}`);
    }

    const client = await db.clients.findById(email.client_id);
    if (!client) {
      throw new Error(`Client not found: ${email.client_id}`);
    }

    // Reset status
    await db.emails.updateProcessingStatus(emailId, 'processing');

    // Reprocess attachments if available
    if (email.attachments && email.attachments.length > 0) {
      const attachments = await attachmentService.processAttachments(email.attachments);
      const results = await extractionService.reprocessFailed(emailId);

      await db.emails.updateProcessingStatus(emailId, 'completed');

      return {
        id: emailId,
        status: 'success',
        documentCount: results.length,
        documentTypes: [...new Set(results.map(r => r.documentType))],
        invoices: results.map(r => r.data),
        processingTime: 0
      };
    } else {
      throw new Error('No attachments to reprocess');
    }
  }

  /**
   * Get processing statistics
   */
  async getStatistics(clientId?: string): Promise<any> {
    const extractionStats = await extractionService.getStatistics(clientId);
    const queueStats = queueService.getStatistics();

    const filter = clientId ? { client_id: clientId } : {};
    const emails = await db.emails.findAll(filter);

    const statusCounts = {
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0
    };

    emails.forEach(email => {
      statusCounts[email.processing_status]++;
    });

    return {
      emails: {
        total: emails.length,
        ...statusCounts
      },
      extraction: extractionStats,
      queue: queueStats,
      averageProcessingTime: this.calculateAverageProcessingTime(emails)
    };
  }

  /**
   * Calculate average processing time
   */
  private calculateAverageProcessingTime(emails: Email[]): number {
    const completedEmails = emails.filter(e => 
      e.processing_status === 'completed' && e.processed_at
    );

    if (completedEmails.length === 0) return 0;

    const totalTime = completedEmails.reduce((sum, email) => {
      const processTime = new Date(email.processed_at!).getTime() - 
                         new Date(email.created_at).getTime();
      return sum + processTime;
    }, 0);

    return Math.round(totalTime / completedEmails.length);
  }
}

// Export singleton instance
export const emailProcessor = new EmailProcessor();

// Export for backward compatibility
export const processIncomingEmail = (
  emailData: EmailData,
  clientIdentifier: string,
  existingEmailId?: string
) => emailProcessor.processIncomingEmail(emailData, clientIdentifier, existingEmailId);

export const processEmailAsync = (
  emailData: EmailData,
  clientIdentifier: string
) => emailProcessor.processEmailAsync(emailData, clientIdentifier);

export const reprocessEmail = (
  emailId: string,
  clientId?: string
) => emailProcessor.reprocessEmail(emailId);

export default emailProcessor;