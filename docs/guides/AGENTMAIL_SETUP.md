# AgentMail Setup for Sift

## Your AgentMail Configuration

Your AgentMail inbox has been configured as:
- **Email**: `sift@agentmail.to`
- **Display Name**: Sift
- **Domain**: agentmail.to
- **API Key**: `6284e52b...` (stored in .env)

## Webhook Setup

1. **Webhook Endpoint**: Your webhook is available at:
   - Development: `http://localhost:3001/webhook/agentmail`
   - Production: `https://sift.is/webhook/agentmail`

2. **Configure AgentMail Webhook**:
   ```python
   from agentmail import AgentMail
   
   # Initialize client
   client = AgentMail(api_key="6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23")
   
   # Set up webhook for the inbox
   webhook = client.webhooks.create(
       inbox_id="sift",
       url="https://sift.is/webhook/agentmail",
       events=["email.received"],
       secret="sift_webhook_secret_2025"  # Already configured in .env
   )
   ```

3. **Environment Variables (Already Configured)**:
   - `AGENTMAIL_API_KEY`: Your AgentMail API key
   - `AGENTMAIL_WEBHOOK_SECRET`: Used to verify webhook signatures
   - `AGENTMAIL_INBOX`: The email address (sift@agentmail.to)

## How It Works

1. Emails sent to `sift@agentmail.to` trigger a webhook to your server
2. The webhook endpoint (`/webhook/agentmail`) receives the email data
3. Email is processed and invoice data is extracted using Mistral AI
4. Extracted data is saved to the database
5. If configured, data is automatically added to Google Sheets

## Testing

To test the integration:
1. Send a test email with an invoice attachment to `sift@agentmail.to`
2. Check the Dashboard to see the processed email
3. Verify the extracted data in the database

## Client Configuration

Each client in your system gets their own unique AgentMail inbox:
- Format: `sift-[timestamp]@agentmail.to`
- Created automatically when a new user registers
- Stored in the `clients` table as `agentmail_inbox`

## Security

- All webhooks are verified using HMAC signature validation
- The webhook secret must match between AgentMail and your server
- Webhook endpoint uses the `verifyWebhookSignature` middleware