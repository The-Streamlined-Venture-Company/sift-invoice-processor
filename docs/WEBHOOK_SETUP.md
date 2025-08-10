# AgentMail Webhook Setup

## Current Webhook Configuration

We have an existing webhook configured with AgentMail:
- **Webhook ID**: `9a6c5d18-e4ca-42b0-9a9e-6aa61b514327`
- **Webhook Secret**: `whsec_/W2YOtkyXm43AwiHmIBdtvAmxMC4SgpP`
- **Inbox**: `siftmail@agentmail.to`

## Local Development Setup

### Quick Start (Automated) 🚀

The easiest way to test webhooks locally:

```bash
# Start everything with webhooks enabled
npm run dev:webhooks
```

This command will:
1. Start the backend server
2. Start the frontend
3. Automatically set up ngrok tunnel
4. Update AgentMail webhook URL
5. Show you the webhook URL for testing

### Manual Setup

If you prefer to set things up manually:

1. **Install ngrok**:
   ```bash
   brew install ngrok  # macOS
   # or download from https://ngrok.com/download
   ```

2. **Start your local server**:
   ```bash
   npm run server:dev  # Starts server on port 3001
   ```

3. **In a new terminal, run the webhook setup**:
   ```bash
   npm run webhooks:local
   ```
   
   Or manually:
   ```bash
   ngrok http 3001
   # Copy the URL (e.g., https://abc123.ngrok-free.app)
   npm run webhooks:update update https://abc123.ngrok-free.app/webhook/agentmail
   ```

### Webhook Management Commands

```bash
# Check current webhook status
npm run webhooks:info

# Update webhook URL manually
npm run webhooks:update update <new-url>

# List all webhooks (using the script directly)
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