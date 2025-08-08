import express from 'express';
import multer from 'multer';
import { processIncomingEmail } from '../services/emailProcessor.js';
import { verifyWebhookSignature } from '../middleware/webhookAuth.js';

const router = express.Router();
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }
});

router.post('/agentmail', 
  verifyWebhookSignature,
  upload.any(),
  async (req, res) => {
    try {
      const emailData = {
        from: req.body.from,
        to: req.body.to,
        subject: req.body.subject,
        body: req.body.body,
        html: req.body.html,
        attachments: req.files || [],
        headers: req.body.headers,
        messageId: req.body.messageId
      };

      // Extract inbox from email address (e.g., 'sift' from 'sift@agentmail.to')
      const toEmail = req.body.to;
      const agentmailInbox = toEmail?.includes('@agentmail.to') 
        ? toEmail.split('@')[0] 
        : toEmail;
      
      const result = await processIncomingEmail(emailData, agentmailInbox);
      
      res.json({ 
        success: true, 
        processedId: result.id,
        message: 'Email received and queued for processing'
      });
    } catch (error) {
      console.error('Webhook processing error:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to process email' 
      });
    }
  }
);

export default router;