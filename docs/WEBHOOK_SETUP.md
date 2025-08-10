# AgentMail Webhook Setup

## Current Webhook Configuration

We have an existing webhook configured with AgentMail:
- **Webhook ID**: `9a6c5d18-e4ca-42b0-9a9e-6aa61b514327`
- **Webhook Secret**: `whsec_/W2YOtkyXm43AwiHmIBdtvAmxMC4SgpP`
- **Inbox**: `siftmail@agentmail.to`

## Local Development Setup

For local development, you need to expose your local server to the internet so AgentMail can send webhooks to it.

### Using ngrok (Recommended)

1. **Install ngrok**:
   ```bash
   brew install ngrok  # macOS
   # or download from https://ngrok.com/download
   ```

2. **Start your local server**:
   ```bash
   npm run dev:server  # Starts server on port 3001
   ```

3. **Start ngrok tunnel**:
   ```bash
   ngrok http 3001
   ```
   This will give you a URL like: `https://abc123.ngrok-free.app`

4. **Update the webhook URL**:
   ```bash
   node scripts/update-agentmail-webhook.js update https://abc123.ngrok-free.app/webhook/agentmail
   ```

### Using the Webhook Manager Script

The `scripts/update-agentmail-webhook.js` script helps manage the webhook:

```bash
# Get current webhook info
node scripts/update-agentmail-webhook.js info

# Update webhook URL (for ngrok or production)
node scripts/update-agentmail-webhook.js update <new-url>

# List all webhooks
node scripts/update-agentmail-webhook.js list
```

## Production Setup

For production, update the webhook to point to your production URL:

```bash
node scripts/update-agentmail-webhook.js update https://yourdomain.com/webhook/agentmail
```

## Webhook Endpoint

The webhook endpoint is at `/webhook/agentmail` and handles:
1. Receiving email notifications from AgentMail
2. Validating the webhook signature
3. Processing email attachments (PDFs)
4. Storing extracted invoice data in Supabase

## Fallback: Polling

If webhooks aren't working, we have a polling fallback:

```bash
# Start the polling monitor
node scripts/poll-agentmail.js
```

This checks for new emails every 30 seconds and processes them.

## Testing Webhooks

To test if webhooks are working:

1. Send an email with a PDF attachment to `siftmail@agentmail.to`
2. Check the server logs for webhook receipt
3. Check the database for the processed invoice

## Troubleshooting

### Webhook not receiving emails
1. Check webhook info: `node scripts/update-agentmail-webhook.js info`
2. Ensure ngrok is running (for local dev)
3. Verify the webhook URL is accessible
4. Check server logs for errors

### Signature validation failing
- Ensure `AGENTMAIL_WEBHOOK_SECRET` in `.env` matches the actual webhook secret
- Current secret: `whsec_/W2YOtkyXm43AwiHmIBdtvAmxMC4SgpP`

### ngrok URL expired
- Restart ngrok: `ngrok http 3001`
- Update webhook with new URL: `node scripts/update-agentmail-webhook.js update <new-ngrok-url>/webhook/agentmail`