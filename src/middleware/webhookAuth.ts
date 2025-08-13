import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { logger } from '../services/logger.js';

interface WebhookRequest extends Request {
  headers: {
    'x-agentmail-signature'?: string;
    [key: string]: string | string[] | undefined;
  };
}

export const verifyWebhookSignature = (
  req: WebhookRequest, 
  res: Response, 
  next: NextFunction
): void | Response => {
  try {
    const webhookSecret = process.env.AGENTMAIL_WEBHOOK_SECRET;
    
    if (!webhookSecret) {
      logger.warn('No webhook secret configured, skipping verification');
      return next();
    }

    const signature = req.headers['x-agentmail-signature'];
    
    if (!signature) {
      return res.status(401).json({ error: 'No signature provided' });
    }

    const payload = JSON.stringify(req.body);
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(payload)
      .digest('hex');

    if (signature !== expectedSignature) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    next();
  } catch (error) {
    logger.error('Webhook verification error:', error);
    res.status(500).json({ error: 'Webhook verification failed' });
  }
};