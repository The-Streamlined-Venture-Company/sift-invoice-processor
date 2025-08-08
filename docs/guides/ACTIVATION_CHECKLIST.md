# 🚀 Sift Activation Checklist

## Step 1: Add Anthropic API Key (2 min)
```bash
# Get your key from: https://console.anthropic.com/
# Add to .env:
ANTHROPIC_API_KEY=sk-ant-api03-xxxxx
```

## Step 2: Register AgentMail Webhook (5 min)
```python
# Install AgentMail Python SDK
pip install agentmail

# Run setup script
python scripts/setup_agentmail.py

# Or manually with your API key:
from agentmail import AgentMail
client = AgentMail(api_key="6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23")

# For local testing, use ngrok:
# ngrok http 3001
# Then use the ngrok URL for webhook

webhook = client.webhooks.create(
    inbox="sift",
    url="https://your-ngrok-url.ngrok.io/webhook/agentmail",  # or production URL
    events=["email.received"],
    secret="sift_webhook_secret_2025"
)
```

## Step 3: Google Sheets Setup (10 min)
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create new project or select existing
3. Enable Google Sheets API
4. Create Service Account:
   - IAM & Admin → Service Accounts → Create
   - Download JSON key
   - Save as `google-service-account.json` in project root
5. Share your Google Sheet with the service account email

## Step 4: Test End-to-End (2 min)
```bash
# Start the app
npm run dev

# Send test email to:
sift@agentmail.to

# Watch dashboard for processing
```

## Current Status Summary:
- ✅ Database: Live on Supabase
- ✅ Frontend: Complete with all pages
- ✅ Backend: All endpoints configured
- ✅ Authentication: Working
- 🟡 AgentMail: Needs webhook registration
- 🟡 AI Processing: Needs Anthropic API key
- 🟡 Google Sheets: Needs service account

## Production Deployment:
```bash
# Build for production
npm run build

# Deploy to Vercel (frontend + API)
vercel

# Or deploy separately:
# Frontend: Vercel/Netlify
# Backend: Railway/Render
```

## Environment Variables for Production:
All keys from .env need to be added to your hosting platform's environment variables.