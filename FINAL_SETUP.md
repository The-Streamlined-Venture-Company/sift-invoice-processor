# 🚀 Final Setup - Make Sift Fully Functional

## What's Already Working ✅
- [x] Web app running at http://localhost:5174
- [x] User registration and login
- [x] Dashboard interface
- [x] OpenAI GPT-4 integration
- [x] Database connected

## What's Needed to Process Invoices 🔴

### 1. Register AgentMail Webhook (5 min)
```bash
# Option A: Local testing with ngrok
brew install ngrok
ngrok http 3001
# Copy the HTTPS URL

# Option B: Run registration script
python scripts/register-agentmail.py
# Enter your ngrok URL when prompted
```

### 2. Set Up Google Sheets (10 min)
Follow the guide: [docs/guides/GOOGLE_SHEETS_SETUP.md](./docs/guides/GOOGLE_SHEETS_SETUP.md)

Quick version:
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create project → Enable Sheets API
3. Create service account → Download JSON key
4. Save as `google-service-account.json` in project root
5. Share your Google Sheet with service account email

### 3. Test End-to-End Flow
```bash
# Start the app
npm run dev

# Send test email
# To: sift@agentmail.to
# Subject: Invoice Test
# Attach: Any PDF invoice

# Watch dashboard at http://localhost:5174
```

## Quick Test Without Full Setup

### Test AI Extraction Only:
```bash
node scripts/test-openai.js
```

### Test with Mock Data:
The dashboard already shows mock invoices - you can see the UI working without real emails.

## Environment Variables Status

```env
✅ CONFIGURED:
- SUPABASE_URL
- SUPABASE_ANON_KEY
- SUPABASE_SERVICE_KEY  
- OPENAI_API_KEY
- AGENTMAIL_API_KEY

❌ STILL NEEDED:
- GOOGLE_SERVICE_ACCOUNT_PATH (create via Google Cloud)
```

## Production Deployment

When ready for production:

1. **Deploy to Vercel:**
```bash
npm run build
vercel
```

2. **Update webhook URL:**
- Change from ngrok URL to production URL
- Re-register with AgentMail

3. **Add environment variables:**
- Add all `.env` variables to Vercel dashboard

## Troubleshooting

**Emails not arriving?**
- Check webhook is registered (step 1)
- Verify sift@agentmail.to exists
- Check ngrok is running for local testing

**Extraction failing?**
- Check OpenAI API key is valid
- Try with a clearer invoice PDF
- Check console logs for errors

**Sheets not updating?**
- Verify service account setup (step 2)
- Check sheet is shared with service account
- Ensure confidence threshold is met (default 85%)

## Support

- Architecture: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- User Manual: [docs/USER-MANUAL.md](./docs/USER-MANUAL.md)
- All Guides: [docs/guides/](./docs/guides/)

---

**Bottom Line:** Just need to:
1. Register AgentMail webhook (5 min)
2. Set up Google Sheets service account (10 min)

Then Sift is fully functional! 🎯