import crypto from 'crypto';

export const verifyWebhookSignature = (req, res, next) => {
  try {
    const webhookSecret = process.env.AGENTMAIL_WEBHOOK_SECRET;
    
    if (!webhookSecret) {
      console.warn('No webhook secret configured, skipping verification');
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
    console.error('Webhook verification error:', error);
    res.status(500).json({ error: 'Webhook verification failed' });
  }
};