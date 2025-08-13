/**
 * Notification Service
 * Handles webhooks, alerts, and notifications
 */

import { logger } from './logger.js';
import { db } from '../repositories/database.repository.js';
import crypto from 'crypto';
import type { Client, Email, Invoice } from '../repositories/database.repository.js';

export interface WebhookPayload {
  event: string;
  timestamp: string;
  data: any;
  metadata?: Record<string, any>;
}

export interface NotificationOptions {
  retryCount?: number;
  retryDelay?: number;
  timeout?: number;
  includeRawData?: boolean;
}

export enum NotificationEvent {
  EMAIL_RECEIVED = 'email.received',
  EMAIL_PROCESSED = 'email.processed',
  EMAIL_FAILED = 'email.failed',
  DOCUMENT_EXTRACTED = 'document.extracted',
  EXTRACTION_FAILED = 'extraction.failed',
  EXPORT_COMPLETED = 'export.completed',
  EXPORT_FAILED = 'export.failed',
  WEBHOOK_FAILED = 'webhook.failed'
}

export class NotificationService {
  private readonly DEFAULT_TIMEOUT = 10000; // 10 seconds
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAYS = [1000, 3000, 5000]; // Progressive delays

  /**
   * Send webhook notification to client
   */
  async sendWebhook(
    client: Client,
    event: NotificationEvent,
    data: any,
    options?: NotificationOptions
  ): Promise<boolean> {
    if (!client.webhook_url) {
      logger.debug('Client has no webhook URL configured', { 
        clientId: client.id 
      });
      return false;
    }

    const opts = {
      retryCount: 0,
      retryDelay: this.RETRY_DELAYS[0],
      timeout: this.DEFAULT_TIMEOUT,
      includeRawData: false,
      ...options
    };

    const payload: WebhookPayload = {
      event,
      timestamp: new Date().toISOString(),
      data: this.formatWebhookData(event, data, opts.includeRawData),
      metadata: {
        client_id: client.id,
        environment: process.env.NODE_ENV || 'development'
      }
    };

    try {
      const signature = this.generateSignature(payload, client.webhook_secret);
      
      const response = await this.sendHttpRequest(
        client.webhook_url,
        payload,
        signature,
        opts.timeout
      );

      if (response.ok) {
        logger.info('Webhook sent successfully', {
          clientId: client.id,
          event,
          url: client.webhook_url,
          status: response.status
        });
        return true;
      }

      // Handle non-2xx responses
      if (opts.retryCount < this.MAX_RETRIES) {
        logger.warn('Webhook failed, retrying', {
          clientId: client.id,
          event,
          status: response.status,
          attempt: opts.retryCount + 1
        });

        // Retry with exponential backoff
        await this.delay(opts.retryDelay);
        
        return this.sendWebhook(client, event, data, {
          ...opts,
          retryCount: opts.retryCount + 1,
          retryDelay: this.RETRY_DELAYS[opts.retryCount + 1] || 10000
        });
      }

      logger.error('Webhook failed after retries', null, {
        clientId: client.id,
        event,
        status: response.status
      });

      // Log webhook failure
      await this.logWebhookFailure(client.id, event, response.status);
      
      return false;
    } catch (error) {
      logger.error('Webhook error', error, {
        clientId: client.id,
        event,
        url: client.webhook_url
      });

      // Retry on network errors
      if (opts.retryCount < this.MAX_RETRIES) {
        await this.delay(opts.retryDelay);
        
        return this.sendWebhook(client, event, data, {
          ...opts,
          retryCount: opts.retryCount + 1,
          retryDelay: this.RETRY_DELAYS[opts.retryCount + 1] || 10000
        });
      }

      await this.logWebhookFailure(client.id, event, 0);
      return false;
    }
  }

  /**
   * Send HTTP request with timeout
   */
  private async sendHttpRequest(
    url: string,
    payload: WebhookPayload,
    signature: string,
    timeout: number
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signature,
          'X-Webhook-Event': payload.event,
          'X-Webhook-Timestamp': payload.timestamp
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      return response;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Generate HMAC signature for webhook
   */
  private generateSignature(payload: WebhookPayload, secret?: string): string {
    if (!secret) {
      return '';
    }

    const data = JSON.stringify(payload);
    return crypto
      .createHmac('sha256', secret)
      .update(data)
      .digest('hex');
  }

  /**
   * Format webhook data based on event type
   */
  private formatWebhookData(
    event: NotificationEvent,
    data: any,
    includeRaw: boolean
  ): any {
    switch (event) {
      case NotificationEvent.EMAIL_RECEIVED:
        return {
          email_id: data.id,
          from: data.sender,
          subject: data.subject,
          attachment_count: data.attachments?.length || 0,
          raw: includeRaw ? data : undefined
        };

      case NotificationEvent.EMAIL_PROCESSED:
        return {
          email_id: data.email_id,
          document_count: data.document_count,
          document_types: data.document_types,
          processing_time: data.processing_time,
          invoices: data.invoices,
          raw: includeRaw ? data : undefined
        };

      case NotificationEvent.DOCUMENT_EXTRACTED:
        return {
          document_type: data.document_type,
          filename: data.filename,
          confidence: data.confidence,
          extracted_data: data.extracted_data,
          raw: includeRaw ? data : undefined
        };

      case NotificationEvent.EMAIL_FAILED:
      case NotificationEvent.EXTRACTION_FAILED:
        return {
          email_id: data.email_id,
          error: data.error,
          error_code: data.error_code,
          timestamp: data.timestamp,
          raw: includeRaw ? data : undefined
        };

      default:
        return data;
    }
  }

  /**
   * Log webhook failure for monitoring
   */
  private async logWebhookFailure(
    clientId: string,
    event: string,
    statusCode: number
  ): Promise<void> {
    try {
      await db.logs.logEvent(clientId, NotificationEvent.WEBHOOK_FAILED, {
        event,
        status_code: statusCode,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Failed to log webhook failure', error);
    }
  }

  /**
   * Send email notification
   */
  async sendEmailNotification(
    recipient: string,
    subject: string,
    body: string
  ): Promise<boolean> {
    // This would integrate with an email service like SendGrid
    // For now, just log it
    logger.info('Email notification (not implemented)', {
      recipient,
      subject,
      bodyLength: body.length
    });

    return true;
  }

  /**
   * Send processing complete notification
   */
  async notifyProcessingComplete(
    emailId: string,
    results: any
  ): Promise<void> {
    try {
      const email = await db.emails.findById(emailId);
      if (!email) {
        logger.warn('Email not found for notification', { emailId });
        return;
      }

      const client = await db.clients.findById(email.client_id);
      if (!client) {
        logger.warn('Client not found for notification', { 
          clientId: email.client_id 
        });
        return;
      }

      await this.sendWebhook(
        client,
        NotificationEvent.EMAIL_PROCESSED,
        {
          email_id: emailId,
          document_count: results.document_count || 0,
          document_types: results.document_types || [],
          processing_time: results.processing_time,
          invoices: results.invoices || []
        }
      );
    } catch (error) {
      logger.error('Failed to send processing complete notification', error, {
        emailId
      });
    }
  }

  /**
   * Send batch notifications
   */
  async sendBatchNotifications(
    clientId: string,
    events: Array<{ event: NotificationEvent; data: any }>
  ): Promise<{ sent: number; failed: number }> {
    const client = await db.clients.findById(clientId);
    if (!client || !client.webhook_url) {
      return { sent: 0, failed: events.length };
    }

    let sent = 0;
    let failed = 0;

    for (const { event, data } of events) {
      const success = await this.sendWebhook(client, event, data);
      if (success) {
        sent++;
      } else {
        failed++;
      }
    }

    return { sent, failed };
  }

  /**
   * Verify webhook endpoint is reachable
   */
  async verifyWebhookEndpoint(url: string): Promise<boolean> {
    try {
      const response = await fetch(url, {
        method: 'HEAD',
        timeout: 5000
      } as any);

      return response.ok;
    } catch (error) {
      logger.error('Webhook endpoint verification failed', error, { url });
      return false;
    }
  }

  /**
   * Get notification history for client
   */
  async getNotificationHistory(
    clientId: string,
    hours: number = 24
  ): Promise<any[]> {
    try {
      const logs = await db.logs.getRecentLogs(hours);
      
      return logs
        .filter(log => log.details?.client_id === clientId)
        .filter(log => log.event_type.includes('webhook') || log.event_type.includes('notification'))
        .map(log => ({
          event: log.event_type,
          timestamp: log.timestamp,
          success: !log.event_type.includes('failed'),
          details: log.details
        }));
    } catch (error) {
      logger.error('Failed to get notification history', error, { clientId });
      return [];
    }
  }

  /**
   * Utility: delay function for retries
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export singleton instance
export const notificationService = new NotificationService();

export default notificationService;