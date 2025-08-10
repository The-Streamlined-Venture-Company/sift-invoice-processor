# Testing Guide

## Quick Test: Real-Time Webhooks

### Step 1: Start Everything
```bash
npm run dev:webhooks
```

This command:
- ✅ Starts backend server (port 3001)
- ✅ Starts frontend app (port 5177)
- ✅ Creates ngrok tunnel automatically
- ✅ Updates AgentMail webhook
- ✅ Shows you the webhook URL

Wait for:
```
============================================================
📧 Send emails to: siftmail@agentmail.to
🔗 Webhook URL: https://xxx.ngrok-free.app/webhook/agentmail
📊 ngrok dashboard: http://localhost:4040
============================================================
```

### Step 2: Test the Webhook

**Option A: Send a Real Email (Recommended)**
1. Send an email to `siftmail@agentmail.to`
2. Attach a PDF invoice
3. Watch your terminal - webhook received instantly!
4. Check the app at `http://localhost:5177` - invoice appears

**Option B: Send a Test Webhook**
```bash
# In a new terminal:
npm run test:webhook local
```

**Option C: Check Webhook Status**
```bash
npm run webhooks:info
```

### Step 3: Monitor in Real-Time
- **Server logs**: Terminal shows incoming webhooks
- **ngrok dashboard**: `http://localhost:4040` shows all requests
- **App UI**: `http://localhost:5177` updates instantly

## Understanding the Architecture

```
[Email sent to siftmail@agentmail.to]
           ↓
    [AgentMail receives it]
           ↓
    [AgentMail sends webhook]
           ↓
     [ngrok.com tunnel]
           ↓
    [Your computer:3001]
           ↓
    [Process & Store in Supabase]
           ↓
    [Display in React App]
```

### Local Development:
- **Frontend**: Vite dev server (port 5177)
- **Backend**: Express server (port 3001)
- **Tunnel**: ngrok (forwards to port 3001)
- **Database**: Supabase (cloud)

### Production:
- **Frontend**: Static files served by backend
- **Backend**: Deployed to cloud (Vercel/Railway/etc)
- **No ngrok**: Direct webhook to your domain
- **Database**: Same Supabase instance

## Do You Need a Separate Server?

**Short answer: No!** 

In production, you deploy ONE server that:
1. Serves the React app (built files)
2. Handles API requests
3. Receives webhooks
4. Processes invoices

The current `server.js` already does all this - check lines 66-75 where it serves the React app in production mode.

## Troubleshooting

### Webhook not receiving emails?
```bash
# Check webhook status
npm run webhooks:info

# If URL is wrong, restart:
npm run dev:webhooks
```

### Server not running?
```bash
# Check if port 3001 is in use
lsof -i :3001

# Kill the process if needed
kill -9 <PID>
```

### ngrok not working?
```bash
# Install ngrok
brew install ngrok

# Or download from
# https://ngrok.com/download
```

## Recovery Testing

### Test Recovery System
```bash
# Check for missed emails and process them
npm run recover

# Run continuous monitoring (every 30 mins)
npm run recover:watch
```

This will:
1. Check webhook health
2. Find any unprocessed emails
3. Process them automatically
4. Show detailed status report

## Testing Checklist

### Initial Setup
- [ ] Run `npm run dev:webhooks`
- [ ] Wait for ngrok URL confirmation
- [ ] Server running on port 3001
- [ ] Frontend running on port 5177

### Webhook Testing
- [ ] Send email to siftmail@agentmail.to
- [ ] Attach PDF invoice
- [ ] Webhook received (check terminal)
- [ ] Invoice appears in dashboard
- [ ] Statistics update correctly
- [ ] Date filtering works

### Recovery Testing
- [ ] Stop ngrok (Ctrl+C)
- [ ] Send test email
- [ ] Run `npm run recover`
- [ ] Verify email gets processed

### Dashboard Testing
- [ ] Filter by "This Month" (default)
- [ ] Try month picker
- [ ] Test custom date range
- [ ] Filter by currency
- [ ] Check statistics update