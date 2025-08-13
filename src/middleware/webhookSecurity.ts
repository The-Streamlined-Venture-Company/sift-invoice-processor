/**
 * Webhook Security Middleware
 * Verifies webhook signatures and prevents replay attacks
 */

import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { logger } from '../services/logger.js';
import { db } from '../repositories/database.repository.js';

interface WebhookSecurityOptions {
  algorithm?: 'sha256' | 'sha512';
  timestampTolerance?: number; // seconds
  replayProtection?: boolean;
  signatureHeader?: string;
  timestampHeader?: string;
  secretProvider?: (req: Request) => Promise<string | null>;
}

// Store for replay protection (in production, use Redis)
const replayStore = new Map<string, number>();

// Cleanup old replay entries periodically
setInterval(() => {
  const now = Date.now();
  const tolerance = 300000; // 5 minutes
  
  for (const [key, timestamp] of replayStore.entries()) {
    if (now - timestamp > tolerance) {
      replayStore.delete(key);
    }
  }
}, 60000); // Clean every minute

/**
 * Generate webhook signature
 */
export function generateWebhookSignature(
  payload: string | Buffer,
  secret: string,
  algorithm: 'sha256' | 'sha512' = 'sha256'
): string {
  const hmac = crypto.createHmac(algorithm, secret);
  hmac.update(payload);
  return hmac.digest('hex');
}

/**
 * Verify webhook signature
 */
export function verifyWebhookSignature(
  payload: string | Buffer,
  signature: string,
  secret: string,
  algorithm: 'sha256' | 'sha512' = 'sha256'
): boolean {
  const expectedSignature = generateWebhookSignature(payload, secret, algorithm);
  
  // Use timing-safe comparison to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

/**
 * Main webhook security middleware
 */
export function webhookSecurity(options: WebhookSecurityOptions = {}) {
  const {
    algorithm = 'sha256',
    timestampTolerance = 300, // 5 minutes default
    replayProtection = true,
    signatureHeader = 'x-webhook-signature',
    timestampHeader = 'x-webhook-timestamp',
    secretProvider = async (req: Request) => {
      // Default: Get secret from authenticated client
      const clientId = (req as any).clientId;
      if (!clientId) return null;
      
      const client = await db.clients.findById(clientId);
      return client?.webhook_secret || null;
    }
  } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Get signature and timestamp from headers
      const signature = req.headers[signatureHeader] as string;
      const timestamp = req.headers[timestampHeader] as string;

      if (!signature) {
        logger.warn('Webhook request missing signature', {
          path: req.path,
          ip: req.ip,
          headers: Object.keys(req.headers)
        });
        return res.status(401).json({ error: 'Missing webhook signature' });
      }

      // Verify timestamp to prevent replay attacks
      if (timestampTolerance > 0) {
        if (!timestamp) {
          logger.warn('Webhook request missing timestamp', {
            path: req.path,
            ip: req.ip
          });
          return res.status(401).json({ error: 'Missing webhook timestamp' });
        }

        const requestTime = parseInt(timestamp, 10);
        const currentTime = Math.floor(Date.now() / 1000);
        const timeDiff = Math.abs(currentTime - requestTime);

        if (isNaN(requestTime) || timeDiff > timestampTolerance) {
          logger.warn('Webhook timestamp outside tolerance', {
            path: req.path,
            timeDiff,
            tolerance: timestampTolerance,
            ip: req.ip
          });
          return res.status(401).json({ error: 'Webhook timestamp expired' });
        }
      }

      // Get webhook secret
      const secret = await secretProvider(req);
      if (!secret) {
        logger.error('No webhook secret found for request', {
          path: req.path,
          ip: req.ip
        });
        return res.status(401).json({ error: 'Webhook not configured' });
      }

      // Reconstruct the payload
      const payload = timestamp 
        ? `${timestamp}.${JSON.stringify(req.body)}`
        : JSON.stringify(req.body);

      // Verify signature
      const isValid = verifyWebhookSignature(payload, signature, secret, algorithm);

      if (!isValid) {
        logger.warn('Invalid webhook signature', {
          path: req.path,
          ip: req.ip,
          providedSignature: signature.substring(0, 10) + '...'
        });
        return res.status(401).json({ error: 'Invalid webhook signature' });
      }

      // Check for replay attacks
      if (replayProtection) {
        const replayKey = `${signature}-${timestamp}`;
        
        if (replayStore.has(replayKey)) {
          logger.warn('Webhook replay detected', {
            path: req.path,
            ip: req.ip,
            signature: signature.substring(0, 10) + '...'
          });
          return res.status(401).json({ error: 'Webhook replay detected' });
        }

        // Store the request to prevent replay
        replayStore.set(replayKey, Date.now());
      }

      // Add webhook metadata to request
      (req as any).webhookMetadata = {
        verified: true,
        timestamp: timestamp ? parseInt(timestamp, 10) : undefined,
        algorithm
      };

      logger.info('Webhook signature verified', {
        path: req.path,
        ip: req.ip
      });

      next();
    } catch (error) {
      logger.error('Webhook security error:', error as Error, {
        path: req.path,
        ip: req.ip
      });
      res.status(500).json({ error: 'Webhook verification failed' });
    }
  };
}

/**
 * Generate webhook secret for a client
 */
export function generateWebhookSecret(length: number = 64): string {
  return crypto.randomBytes(length).toString('hex');
}

/**
 * Webhook endpoint protection for specific providers
 */
export const webhookProviders = {
  // AgentMail webhook security
  agentmail: webhookSecurity({
    signatureHeader: 'x-agentmail-signature',
    timestampHeader: 'x-agentmail-timestamp',
    algorithm: 'sha256',
    secretProvider: async () => {
      // AgentMail uses a shared secret from env
      return process.env.AGENTMAIL_WEBHOOK_SECRET || null;
    }
  }),

  // Stripe webhook security
  stripe: webhookSecurity({
    signatureHeader: 'stripe-signature',
    algorithm: 'sha256',
    timestampTolerance: 300,
    secretProvider: async () => {
      return process.env.STRIPE_WEBHOOK_SECRET || null;
    }
  }),

  // GitHub webhook security
  github: webhookSecurity({
    signatureHeader: 'x-hub-signature-256',
    algorithm: 'sha256',
    timestampTolerance: 0, // GitHub doesn't use timestamps
    replayProtection: false,
    secretProvider: async () => {
      return process.env.GITHUB_WEBHOOK_SECRET || null;
    }
  }),

  // Custom webhook security (for client webhooks)
  custom: webhookSecurity({
    signatureHeader: 'x-sift-signature',
    timestampHeader: 'x-sift-timestamp',
    algorithm: 'sha256'
  })
};

/**
 * Webhook event logger
 */
export function logWebhookEvent(eventType: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const metadata = (req as any).webhookMetadata || {};
    
    await logger.info('Webhook event received', {
      eventType,
      path: req.path,
      verified: metadata.verified,
      timestamp: metadata.timestamp,
      ip: req.ip,
      userAgent: req.headers['user-agent']
    });

    next();
  };
}

/**
 * Webhook retry handler
 */
export class WebhookRetryHandler {
  private retryQueue: Map<string, { attempts: number; lastAttempt: number }> = new Map();
  private maxRetries: number;
  private retryDelay: number;

  constructor(maxRetries: number = 3, retryDelay: number = 1000) {
    this.maxRetries = maxRetries;
    this.retryDelay = retryDelay;
  }

  async sendWebhook(
    url: string,
    payload: any,
    secret: string,
    options: { timeout?: number } = {}
  ): Promise<{ success: boolean; response?: any; error?: string }> {
    const timestamp = Math.floor(Date.now() / 1000);
    const payloadStr = JSON.stringify(payload);
    const signaturePayload = `${timestamp}.${payloadStr}`;
    const signature = generateWebhookSignature(signaturePayload, secret);

    const webhookId = crypto.randomBytes(16).toString('hex');
    let attempts = 0;

    while (attempts < this.maxRetries) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), options.timeout || 30000);

        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Sift-Signature': signature,
            'X-Sift-Timestamp': timestamp.toString(),
            'X-Sift-Webhook-Id': webhookId,
            'X-Sift-Attempt': (attempts + 1).toString()
          },
          body: payloadStr,
          signal: controller.signal
        });

        clearTimeout(timeout);

        if (response.ok) {
          logger.info('Webhook sent successfully', {
            url,
            webhookId,
            attempts: attempts + 1,
            status: response.status
          });

          return {
            success: true,
            response: await response.text()
          };
        }

        // Don't retry on client errors (4xx)
        if (response.status >= 400 && response.status < 500) {
          logger.error('Webhook failed with client error', null, {
            url,
            webhookId,
            status: response.status,
            statusText: response.statusText
          });

          return {
            success: false,
            error: `Client error: ${response.status} ${response.statusText}`
          };
        }

        throw new Error(`Server error: ${response.status} ${response.statusText}`);
      } catch (error) {
        attempts++;
        
        if (attempts >= this.maxRetries) {
          logger.error('Webhook failed after max retries', error as Error, {
            url,
            webhookId,
            attempts
          });

          return {
            success: false,
            error: (error as Error).message
          };
        }

        // Exponential backoff
        const delay = this.retryDelay * Math.pow(2, attempts - 1);
        
        logger.warn('Webhook failed, retrying', {
          url,
          webhookId,
          attempt: attempts,
          nextRetryIn: delay,
          error: (error as Error).message
        });

        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    return {
      success: false,
      error: 'Max retries exceeded'
    };
  }
}

export default {
  generateWebhookSignature,
  verifyWebhookSignature,
  webhookSecurity,
  generateWebhookSecret,
  webhookProviders,
  logWebhookEvent,
  WebhookRetryHandler
};