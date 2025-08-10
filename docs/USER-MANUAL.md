# 📖 Sift User Manual

## Table of Contents
1. [Getting Started](#getting-started)
2. [Account Setup](#account-setup)
3. [Dashboard Overview](#dashboard-overview)
4. [Invoice View vs Email View](#invoice-view-vs-email-view)
5. [Processing Invoices](#processing-invoices)
6. [Multi-PDF Intelligence](#multi-pdf-intelligence)
7. [AI Configuration](#ai-configuration)
8. [Security & Sender Filtering](#security--sender-filtering)
9. [Google Sheets Setup](#google-sheets-setup)
10. [Managing Processed Emails](#managing-processed-emails)
11. [Settings & Preferences](#settings--preferences)
12. [Troubleshooting](#troubleshooting)
13. [FAQ](#faq)

## Getting Started

### What is Sift?
Sift is an AI-powered service that automatically:
- Receives your forwarded invoice emails
- Extracts key data using AI (vendor, amount, date, etc.)
- Adds the data to your Google Sheets
- Provides a dashboard to monitor and manage everything

### Quick Start
1. **Sign Up**: Create your account at [sift.is](https://sift.is)
2. **Get Your Email**: Note your unique inbox (e.g., `sift-123@agentmail.to`)
3. **Forward Invoices**: Set up email forwarding to your Sift inbox
4. **Connect Sheets**: Link your Google Sheets account
5. **Watch It Work**: See invoices processed automatically!

## Account Setup

### Creating Your Account

1. **Navigate to Registration**
   - Go to https://sift.is/register
   - Or click "Get Started" on the landing page

2. **Fill Registration Form**
   ```
   Name: Your full name
   Email: your@email.com (use a real email)
   Password: Minimum 6 characters
   Company: Your company name
   ```

3. **Email Verification**
   - Check your email for verification link
   - Click to verify your account
   - You'll be redirected to login

4. **First Login**
   - Enter your email and password
   - You'll be taken to your dashboard

### Your Unique Inbox
Upon registration, you receive a unique email address:
- Format: `sift-[timestamp]@agentmail.to`
- Example: `sift-1234567890@agentmail.to`
- This is where you'll forward invoices

## Dashboard Overview

### View Toggle
At the top of your dashboard, you can switch between two views:
- **Invoice View** (Default): Shows extracted invoices with vendor, amount, and date
- **Email View**: Shows all processed emails with extraction status

### Invoice View Components

#### 1. Statistics Cards
- **Total Invoices**: Count of successfully extracted invoices
- **Last 30 Days**: Recent invoice activity
- **Total Amount**: Grouped by currency (£10,500 GBP, €2,300 EUR)
- **Vendors**: Number of unique vendors

#### 2. Filters and Sorting
- **Currency Filter**: Show all or filter by GBP, EUR, USD, etc.
- **Sort Options**: By date, amount, or vendor name

#### 3. Invoice Table
- **Invoice**: Number and email subject preview
- **Vendor**: Company name with confidence score
- **Date**: Invoice date and due date
- **Amount**: Total with tax breakdown
- **Category**: Auto-categorized (Utilities, Software, etc.)
- **Status**: Processing status indicator

### Email View Components

#### 1. Statistics Cards
- **Total Processed**: Number of emails processed
- **Processing**: Currently being analyzed
- **Completed**: Successfully extracted
- **Failed**: Need attention

#### 2. Recent Emails Feed
- **Status Icon**: ✅ Completed, ⏰ Processing, ❌ Failed
- **Subject**: Original email subject
- **From**: Sender's email address
- **Amount**: Extracted invoice total
- **Confidence**: AI confidence percentage
- **Time**: When received
- **Actions**: Retry failed extractions

### Navigation Menu
- **Dashboard**: Main overview with view toggle
- **AI Config**: Customize extraction settings
- **Sheet Config**: Google Sheets preferences
- **Logout**: End your session

## Invoice View vs Email View

### When to Use Invoice View
- **Daily Operations**: See all your invoices at a glance
- **Financial Review**: Track spending by vendor and category
- **Multi-Currency**: Manage international invoices
- **Export Ready**: Select invoices for reporting

### When to Use Email View
- **Troubleshooting**: See which emails failed processing
- **Audit Trail**: Track all incoming emails
- **Reprocessing**: Retry failed extractions
- **Email Management**: View email metadata

## Processing Invoices

### How to Send Invoices

#### Method 1: Manual Forwarding
1. Open your email client
2. Find an invoice email
3. Click Forward
4. Send to your Sift inbox address
5. Invoice appears in dashboard within seconds

#### Method 2: Automatic Forwarding (Recommended)

**Gmail Setup:**
1. Go to Gmail Settings → Forwarding
2. Add forwarding address: `your-sift-inbox@agentmail.to`
3. Create filter:
   - From: `*@*invoice*` or specific vendors
   - Action: Forward to Sift
4. Save filter

**Outlook Setup:**
1. Go to Settings → Mail → Rules
2. Add new rule:
   - Condition: Subject contains "invoice"
   - Action: Forward to Sift inbox
3. Save and enable

### Supported Invoice Formats
- ✅ **PDF attachments** (most common)
- ✅ **Images** (PNG, JPG, JPEG)
- ✅ **Email body text** (plain invoices)
- ✅ **HTML emails** (formatted invoices)

### Processing Stages

1. **Received** 
   - Email arrives at your Sift inbox
   - Appears immediately in dashboard

2. **Processing** ⏰
   - AI analyzes the invoice
   - Extracts key information
   - Takes 5-30 seconds

3. **Completed** ✅
   - Data extracted successfully
   - Added to Google Sheets (if connected)
   - Available for review

4. **Failed** ❌
   - Extraction unsuccessful
   - Click "Retry" to reprocess
   - Check email format if persistent

### What Data Gets Extracted?
- **Vendor Name**: Company issuing invoice
- **Invoice Number**: Unique identifier
- **Date**: Invoice date
- **Due Date**: Payment deadline
- **Total Amount**: Final amount due
- **Tax**: Tax amount if present
- **Line Items**: Individual products/services
- **Category**: Auto-categorized type
- **Payment Terms**: Net 30, Due on receipt, etc.

## Multi-PDF Intelligence

### How It Works
When you forward an email with multiple PDF attachments, Sift's AI:

1. **Analyzes All PDFs**: Reads every attached document
2. **Identifies the Invoice**: Distinguishes invoices from quotes, proposals, receipts
3. **Explains Its Choice**: Provides reasoning like "Selected Invoice-2025.pdf because it contains invoice number, payment terms, and due date"
4. **Extracts Correct Data**: Processes only the actual invoice

### Examples

#### Scenario 1: Quote + Invoice
- Attachments: `Quote-2025.pdf`, `Invoice-2025.pdf`
- AI Selection: `Invoice-2025.pdf`
- Reason: "This document contains invoice number and payment terms"

#### Scenario 2: Multiple Invoices
- Attachments: `Invoice-Jan.pdf`, `Invoice-Feb.pdf`, `Invoice-Mar.pdf`
- AI Selection: Most recent or highest value
- Reason: "Selected most recent invoice dated March 2025"

#### Scenario 3: Invoice + Supporting Docs
- Attachments: `Invoice.pdf`, `Terms.pdf`, `ProductList.pdf`
- AI Selection: `Invoice.pdf`
- Reason: "This is the primary billing document with amounts due"

### Cost Optimization
- Single PDF: ~$0.01-0.02 per invoice
- Multiple PDFs: ~$0.02-0.03 (AI analyzes all to pick the right one)
- 100% accuracy in invoice selection

## AI Configuration

### Accessing AI Settings
1. Click "AI Config" in navigation
2. Adjust settings as needed
3. Click "Save Changes"

### Configuration Options

#### Model Selection
- **GPT-4 Turbo** (Default)
  - Best accuracy
  - Handles complex invoices
  - Higher cost per extraction
  
- **GPT-3.5 Turbo**
  - Faster processing
  - Good for simple invoices
  - Lower cost

#### Temperature Setting
Controls AI creativity/randomness:
- **0.0**: Most consistent (recommended)
- **0.3**: Default balance
- **1.0**: More creative (not recommended)

#### Confidence Threshold
Minimum confidence for auto-export:
- **85%**: Default (recommended)
- **90%+**: Only very confident extractions
- **75%**: More lenient, may have errors

#### Extraction Mode
- **Automatic**: Process immediately on receipt
- **Manual Review**: Hold for approval (coming soon)
- **Batch**: Process in groups (coming soon)

### Custom Extraction Rules

#### Adding Custom Fields
1. Click "Add Custom Field"
2. Enter field name (e.g., "PO Number")
3. Add description/example
4. Save changes

#### Category Management
Customize invoice categories:
- Software & SaaS
- Office Supplies
- Professional Services
- Utilities
- Marketing
- Custom categories...

## Security & Sender Filtering

### Email Whitelisting
Protect your inbox from unauthorized senders:

#### Setup Process
1. Contact your admin to add authorized senders
2. Only whitelisted emails can trigger processing
3. Rejected emails are logged but not processed

#### Default Configuration
```
ALLOWED_SENDERS=finance@yourcompany.com,accounting@vendor.com
```

#### Security Benefits
- **Prevent Spam Processing**: No random emails get processed
- **Cost Control**: Only process legitimate invoices
- **Audit Trail**: Track all attempted submissions
- **Data Protection**: Ensure only authorized personnel submit invoices

### Webhook Security
- All webhooks are signature-verified
- Dual-layer protection with polling failsafe
- Encrypted data transmission

### Best Practices
1. **Use Company Emails**: Whitelist only corporate addresses
2. **Regular Review**: Audit allowed senders monthly
3. **Remove Ex-Employees**: Update list when staff changes
4. **Test Filtering**: Send test email from unauthorized address

## Google Sheets Setup

### Initial Connection

1. **Navigate to Sheet Config**
   - Click "Sheet Config" in menu

2. **Authenticate Google Account**
   - Click "Connect Google Sheets"
   - Sign in with Google
   - Grant permissions to Sift

3. **Select or Create Spreadsheet**
   - Choose existing sheet
   - Or create new "Sift Invoices" sheet

### Sheet Configuration

#### Column Mapping
Default columns (customizable):
```
A: Date
B: Vendor
C: Invoice Number
D: Amount
E: Tax
F: Total
G: Category
H: Status
I: Confidence Score
J: Notes
```

#### Sheet Settings

**Auto-Create Sheets**
- ✅ Enabled: New sheet each month/year
- ❐ Disabled: All in one sheet

**Date Format**
- MM/DD/YYYY (US)
- DD/MM/YYYY (EU)
- YYYY-MM-DD (ISO)

**Currency**
- USD ($)
- EUR (€)
- GBP (£)
- Custom

#### Organization Options

**Sheet Tabs**
- By Month: Jan 2024, Feb 2024...
- By Vendor: Amazon, Microsoft...
- By Category: Software, Supplies...
- Single Sheet: Everything together

### Sharing Your Sheet
1. Open your Google Sheet
2. Click Share button
3. Add: `sift-service@sift.iam.gserviceaccount.com`
4. Set permission: Editor
5. Click Send

## Managing Processed Emails

### Viewing Email Details
1. Click on any email in the dashboard
2. Opens detailed view showing:
   - Original email content
   - Extracted data in JSON
   - Confidence breakdown
   - Processing timeline

### Editing Extracted Data
1. Click "Edit" in email details
2. Modify any field
3. Click "Save Changes"
4. Updates reflected in Google Sheets

### Reprocessing Failed Emails
1. Find failed email (❌ status)
2. Click "Retry" button
3. Email reprocessed with latest AI model
4. Status updates automatically

### Bulk Operations
- **Select Multiple**: Checkbox selection
- **Bulk Retry**: Reprocess selected
- **Bulk Export**: Download as CSV
- **Bulk Delete**: Remove from system

### Search and Filter

**Search Box**
- Search by vendor name
- Invoice number
- Email subject
- Sender address

**Filter Options**
- Status: All, Completed, Failed, Processing
- Date Range: Today, Week, Month, Custom
- Confidence: High (>90%), Medium (70-90%), Low (<70%)
- Amount Range: Custom min/max

## Settings & Preferences

### Profile Settings
1. Click your email in top-right
2. Select "Settings"

**Editable Fields:**
- Display Name
- Company Name
- Email (verification required)
- Password (requires current password)

### Notification Preferences
- **Email Notifications**
  - ✅ Processing complete
  - ✅ Extraction failed
  - ✅ Weekly summary
  - ✅ Monthly report

- **Dashboard Alerts**
  - Show success messages
  - Show error details
  - Auto-refresh interval

### API Access (Advanced)
Generate API keys for programmatic access:
1. Go to Settings → API
2. Click "Generate New Key"
3. Copy and secure your key
4. Use in REST API calls

### Data Management
- **Export All Data**: Download everything as ZIP
- **Delete Account**: Permanent deletion (requires confirmation)
- **Data Retention**: Set auto-delete after X days

## Troubleshooting

### Common Issues

#### "Invalid credentials" on login
- Check email and password
- Ensure account is verified
- Try password reset

#### Emails not appearing in dashboard
- Verify forwarding address is correct
- Check spam/filters in Sift inbox
- Ensure webhook is registered

#### "Extraction failed" errors
- Check if invoice is readable (not scanned poorly)
- Ensure PDF isn't password protected
- Try different file format

#### Google Sheets not updating
- Verify sheet is shared with service account
- Check Sheet Config settings
- Ensure confidence threshold is met

#### Low confidence scores
- Invoice may be non-standard format
- Try adjusting AI temperature
- Add custom extraction rules

### Getting Help

#### In-App Support
- Click "Help" button (bottom-right)
- Describe your issue
- Include screenshot if relevant

#### Email Support
- Send to: support@sift.is
- Include your account email
- Attach problematic invoice (if applicable)

#### Documentation
- Architecture: [ARCHITECTURE.md](./ARCHITECTURE.md)
- Setup Guide: [ACTIVATION_CHECKLIST.md](./guides/ACTIVATION_CHECKLIST.md)
- API Docs: Coming soon

## FAQ

### General Questions

**Q: How many invoices can I process?**
A: Unlimited during beta. Production plans coming soon.

**Q: What happens to my data?**
A: Stored securely in Supabase. You own your data and can export/delete anytime.

**Q: Can I use multiple Google Sheets?**
A: Yes, change target sheet in Sheet Config anytime.

**Q: Is my data encrypted?**
A: Yes, encrypted in transit (HTTPS) and at rest.

### Technical Questions

**Q: What AI models do you use?**
A: Anthropic Claude 3.5 Sonnet for PDFs (direct processing), OpenAI GPT-4 Vision for images.

**Q: How does multi-PDF selection work?**
A: When multiple PDFs are attached, Claude analyzes all of them and intelligently selects the actual invoice, ignoring quotes, proposals, and supporting documents.

**Q: What if the webhook fails?**
A: We have a polling service that checks every 60 seconds as a failsafe. No email is ever missed.

**Q: Can I restrict who sends invoices?**
A: Yes! Configure ALLOWED_SENDERS in your environment to whitelist specific email addresses.

**Q: How accurate is currency detection?**
A: Nearly 100%. The AI recognizes symbols (£, €, $) and infers from vendor location when symbols aren't present.

**Q: What's the difference between Invoice View and Email View?**
A: Invoice View shows only successfully extracted invoices with financial data. Email View shows all processed emails including failures.

**Q: How much does processing cost?**
A: Average $0.02 per invoice. Single PDFs cost ~$0.01-0.02, multiple PDFs ~$0.02-0.03 due to intelligent selection.

**Q: Can I integrate with my accounting software?**
A: API available for custom integrations. QuickBooks/Xero coming soon.

**Q: What's the processing accuracy?**
A: Typically 85-95% confidence on standard invoices.

**Q: Can I process receipts too?**
A: Invoice-optimized currently. Receipt support coming in Phase 2.

### Billing Questions

**Q: Is there a free tier?**
A: Beta is free. Freemium model planned post-launch.

**Q: When will you start charging?**
A: 30-day notice before any billing begins.

**Q: Can I cancel anytime?**
A: Yes, cancel anytime and export your data.

## Tips & Best Practices

### For Best Results
1. **Forward clear, readable invoices**
   - High-quality PDFs work best
   - Avoid blurry photos
   - Include full invoice, not partial

2. **Use consistent forwarding**
   - Set up auto-forwarding rules
   - Forward immediately upon receipt
   - Keep original email subject

3. **Organize your sheets**
   - Use monthly tabs for easier tracking
   - Add conditional formatting
   - Create summary sheets with formulas

4. **Monitor confidence scores**
   - Review low-confidence extractions
   - Adjust AI settings if needed
   - Report persistent issues

### Power User Features
- **Keyboard Shortcuts**
  - `R`: Refresh dashboard
  - `N`: Next page
  - `P`: Previous page
  - `S`: Focus search

- **URL Parameters**
  - `/dashboard?status=failed` - Show only failed
  - `/dashboard?date=today` - Today's invoices
  - `/dashboard?confidence=low` - Low confidence only

- **Bulk Import**
  - Email multiple invoices in one forward
  - Attach up to 10 PDFs per email
  - Use subject line for batch naming

## Updates & Changelog

### Current Version: 1.0.0 (Beta)
- Core invoice processing
- Dashboard interface
- Google Sheets integration
- OpenAI GPT-4 extraction

### Coming Soon (v1.1.0)
- Real-time processing updates
- Custom extraction templates
- Receipt processing
- QuickBooks integration

### Roadmap
- Phase 2: Multi-user accounts, teams
- Phase 3: Mobile app
- Phase 4: Advanced analytics
- Phase 5: Machine learning improvements

## Legal & Compliance

### Data Privacy
- GDPR compliant
- Data stored in US-East region
- No third-party data sharing
- Right to deletion honored

### Terms of Service
See: https://sift.is/terms

### Privacy Policy
See: https://sift.is/privacy

## Related Documentation
- [Architecture Documentation](./ARCHITECTURE.md) - Technical details
- [README](../README.md) - Quick start guide
- [AgentMail Setup](./guides/AGENTMAIL_SETUP.md) - Email configuration details
- [Activation Checklist](./guides/ACTIVATION_CHECKLIST.md) - Setup guide