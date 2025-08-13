# 📖 Sift User Manual

## Table of Contents
1. [Getting Started](#getting-started)
2. [Account Setup](#account-setup)
3. [Dashboard Overview](#dashboard-overview)
4. [Invoice View vs Email View](#invoice-view-vs-email-view)
5. [Processing Invoices](#processing-invoices)
6. [ZIP File Support](#zip-file-support)
7. [Multi-PDF Intelligence](#multi-pdf-intelligence)
8. [AI Configuration](#ai-configuration)
9. [Custom Fields](#custom-fields)
10. [Security & Sender Filtering](#security--sender-filtering)
11. [Google Sheets Setup](#google-sheets-setup)
12. [Managing Processed Emails](#managing-processed-emails)
13. [Settings & Preferences](#settings--preferences)
14. [Troubleshooting](#troubleshooting)
15. [FAQ](#faq)

## Running the System

### Starting All Services
The system requires three components to run:

#### 1. Backend Server (Terminal 1)
```bash
node server.js
# Runs on http://localhost:3001
# Handles webhook processing and API
```

#### 2. Frontend Dashboard (Terminal 2)
```bash
npm run dev
# Runs on http://localhost:5177
# Access the dashboard here
```

#### 3. Email Monitor (Terminal 3 - Optional)
```bash
node scripts/smart-email-monitor.js
# Polls AgentMail every 30 seconds
# Only needed if webhooks are not working
```

### Running Tests
```bash
npm test              # Run all tests
npm run test:coverage # See test coverage report
```

### Verification
- Check server logs: `/tmp/server.log`
- Check monitor logs: `/tmp/monitor.log`
- Dashboard should show real-time updates
- Run tests to verify system integrity

### Resetting the System
To start fresh with no data:
```bash
node scripts/complete-reset.js
```
This will:
- Stop all running processes
- Clear database records
- Delete AgentMail emails
- Clear log files

## Getting Started

### What is Sift?
Sift is an AI-powered service that automatically:
- Receives your forwarded invoice emails at `siftmail@agentmail.to`
- Processes PDF attachments using advanced AI (Mistral OCR)
- Intelligently identifies which PDFs are actual invoices
- Extracts comprehensive data including banking details
- Generates AI descriptions of invoice contents
- Stores data in a database with full audit trail
- Optionally exports to Google Sheets
- Provides a real-time dashboard to monitor everything

### Extracted Invoice Fields

#### Core Invoice Data
- **Vendor Name**: Supplier/company issuing the invoice
- **Invoice Number**: Unique reference number
- **Invoice Date**: Date the invoice was issued
- **Due Date**: Payment due date
- **Total Amount**: Full invoice amount including tax
- **Currency**: Automatically detected (GBP, EUR, USD, etc.)
- **Tax/VAT**: Tax amount and rate
- **Subtotal**: Amount before tax

#### Banking Information (NEW)
- **Account Number**: Vendor's 8-digit bank account number
- **Bank Name**: Name of the vendor's bank
- **Sort Code**: UK sort code (XX-XX-XX format)
- **SWIFT/BIC Code**: International banking code
- **Country**: Extracted from address information

#### Enhanced Fields
- **Description**: AI-generated summary of what the invoice is for
- **Line Items**: Individual products/services with amounts
- **Payment Terms**: Net 30, Due on receipt, etc.
- **Customer Reference**: Your account number with the vendor
- **Customer Name**: Billing recipient (when available)
- **Customer Address**: Billing address (when available)

#### Confidence & Explanations
- **Confidence Score**: 0-100% accuracy rating
- **Missing Field Explanations**: Clear reasons why certain fields couldn't be extracted
- **Processing Notes**: Helpful context for incomplete extractions

### Current System Status
✅ **Webhook Support**: The system supports webhooks for instant processing. For local development, use ngrok or the polling monitor.

### Quick Start
1. **System is Pre-configured**: Using shared inbox `siftmail@agentmail.to`
2. **Forward Invoices**: Send invoice emails to this address
3. **Monitor Processing**: View at http://localhost:5177
4. **AI Processing**: Automatic extraction with 95%+ accuracy
5. **Multi-Invoice Support**: Handles multiple PDFs intelligently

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
- ✅ **ZIP archives** (containing PDFs/images)
- ✅ **Email body text** (plain invoices)
- ✅ **HTML emails** (formatted invoices)

### Common Invoice Receipt Scenarios

Sift handles all the ways you typically receive invoices:

#### 1. Single Invoice per Email (Most Common)
- **Example**: Monthly utility bill, single vendor invoice
- **Processing**: Direct extraction, one record created
- **Time**: 5-10 seconds

#### 2. Multiple Invoices in One PDF
- **Example**: Consolidated monthly statement with 20+ invoices
- **Processing**: AI detects invoice boundaries and splits automatically
- **Result**: Separate record for each invoice found
- **Time**: 10-30 seconds depending on document length

#### 3. Multiple PDF Attachments
- **Example**: Accountant forwards 5 different vendor invoices
- **Processing**: Each PDF processed in parallel
- **Result**: All invoices linked to original email
- **Time**: 10-20 seconds for all

#### 4. ZIP Archive of Invoices
- **Example**: Month-end invoice bundle from bookkeeper
- **Processing**: Automatic extraction and processing of all contents
- **Supports**: Nested folders, mixed file types
- **Filters**: Ignores non-invoice files (contracts, readme, etc.)
- **Time**: 15-45 seconds depending on size

#### 5. Mixed Attachments
- **Example**: Email with invoice PDF, receipt image, and contract document
- **Processing**: Intelligent filtering processes only invoice-containing files
- **Supported**: PDFs, JPG/PNG images
- **Ignored**: DOCX, TXT, non-invoice files
- **Time**: 10-20 seconds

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
- **Payment Terms**: Net 30, Due on receipt, etc.
- **Customer Name**: Company/person being billed
- **Customer Address**: Billing address
- **Bank Details**: Account number, bank name, sort code
- **Description**: Brief summary of invoice contents

## ZIP File Support

### Automatic Extraction
Sift automatically handles ZIP files containing invoices:

1. **Detection**: Recognizes ZIP attachments automatically
2. **Extraction**: Unpacks all PDFs and images
3. **Processing**: Each invoice processed separately
4. **Organization**: Creates individual records per invoice

### What Gets Extracted
- ✅ PDF files (.pdf)
- ✅ Images (.png, .jpg, .jpeg)
- ✅ Nested folders within ZIPs
- ❌ System files (.DS_Store, __MACOSX) - automatically filtered
- ❌ Non-invoice files (.txt, .doc) - ignored

### Example Scenarios

#### Monthly Invoice Bundle
- **File**: `invoices-january-2025.zip`
- **Contents**: 15 PDF invoices from different vendors
- **Result**: 15 separate invoice records created
- **Time**: ~30 seconds total processing

#### Accounting Export
- **File**: `Q1-2025-invoices.zip`
- **Contents**: 
  - `/paid/` - 20 invoices
  - `/pending/` - 10 invoices
  - `/receipts/` - 5 receipts
- **Result**: 30 invoice records (receipts ignored)

#### Mixed Documents
- **File**: `documents.zip`
- **Contents**: Invoices, quotes, contracts, images
- **Result**: Only invoices extracted and processed

### Performance
- ZIP extraction: <1 second for most files
- Processing time: Same as individual PDFs
- File size limit: 50MB per ZIP
- Max files: No hard limit (tested with 100+ files)

### Best Practices
1. **Organize by Period**: `invoices-2025-01.zip`
2. **Include Vendor Names**: `utilities-invoices.zip`
3. **Avoid Duplicates**: Don't include same invoice twice
4. **Clean Archives**: Remove non-invoice files before zipping

## Multi-Invoice Detection

### Single PDF with Multiple Invoices
Sift can automatically detect when a single PDF contains multiple invoices concatenated together:

1. **Page Analysis**: AI examines each page for invoice boundaries
2. **Invoice Splitting**: Identifies where one invoice ends and another begins
3. **Separate Records**: Creates individual records for each invoice found
4. **Page Tracking**: Notes which pages belong to each invoice

### Detection Signals
- Page numbering resets (e.g., "Page 1 of 2" then "Page 1 of 3")
- Different invoice numbers on different pages
- Multiple payment/total sections
- Different vendor or customer information
- Clear document boundaries (remittance slips, new headers)

### Example Scenarios

#### Utility Bill Bundle
- **File**: `utilities-august-2025.pdf`
- **Contents**: Electric bill (pages 1-2), Gas bill (pages 3-4), Water bill (page 5)
- **Result**: 3 separate invoice records created

#### Accounting System Export
- **File**: `monthly-invoices.pdf`
- **Contents**: 10 invoices exported from accounting software
- **Result**: 10 individual records with page ranges noted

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

### Current AI Setup
The system uses Mistral AI for all processing:

#### Mistral OCR (Primary)
- **High-Accuracy OCR**: Processes up to 1000 pages with premium OCR
- **Cost-Effective**: ~$0.001 per page
- **Accuracy**: 95-100% confidence typical
- **Multi-Invoice Detection**: Automatically detects multiple invoices in single PDFs

#### Mistral Vision (For Images)
- **Pixtral Model**: Handles scanned documents and images
- **Privacy-Aware**: Works with masked/redacted content
- **Direct Processing**: No intermediate text extraction needed

#### Temperature Setting
Currently set to 0.1 for maximum consistency

#### Confidence Threshold
Minimum confidence for auto-export:
- **85%**: Default (recommended)
- **90%+**: Only very confident extractions
- **75%**: More lenient, may have errors

#### Extraction Mode
- **Automatic**: Process immediately on receipt
- **Manual Review**: Hold for approval (coming soon)
- **Batch**: Process in groups (coming soon)

## Custom Fields

### Overview
Sift allows you to define custom fields to extract specific data points from your invoices. This replaces the fixed category system with flexible, user-defined fields.

### Adding Custom Fields

#### Step-by-Step Guide
1. Navigate to **Settings → Custom Fields**
2. Click **"Add Custom Field"**
3. Configure field properties:
   - **Field Name**: Display name (e.g., "PO Number", "Category")
   - **Field Type**: Text, Number, Date, Currency, or Boolean
   - **Description**: Help text for AI extraction
   - **Examples**: Sample values to improve accuracy
4. Toggle **"Enable"** to activate
5. Click **"Save Changes"**

#### Available Field Types
- **Text**: General text values (default)
- **Number**: Numeric values only
- **Date**: Date values (formatted as YYYY-MM-DD)
- **Currency**: Monetary amounts
- **Boolean**: Yes/No or True/False values

### Creating a Category Field
To replace the old category system:
1. Add a custom field named "Category"
2. Set type to "Text"
3. Add description: "Categorize this invoice (e.g., Software, Marketing, Utilities)"
4. Provide examples: "Software & SaaS, Office Supplies, Professional Services"
5. Save and enable

### Default Extracted Fields
These fields are always extracted:
- Vendor Name & Address
- Customer Name & Address (NEW)
- Invoice Number & Date
- Due Date
- Total Amount & Currency
- Tax Amount
- Line Items
- Payment Terms
- Bank Details (Account, Bank Name, Sort Code)
- Description (Brief summary)

### Managing Custom Fields
- **Edit**: Click field name to modify
- **Delete**: Click trash icon (data preserved)
- **Reorder**: Drag fields to change display order
- **Toggle**: Enable/disable without deleting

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

#### Emails not appearing in dashboard
- **Check monitor is running**: Should see "Checking for new emails" in monitor log
- **Verify sender is authorized**: Only `zee@thevinylfactory.com` currently whitelisted
- **Email may take up to 30 seconds**: Due to polling interval
- **Check server is running**: Must be on port 3001

#### Dashboard widgets showing incorrect counts (RESOLVED)
- **Previously**: Statistics showed 0 for all counts
- **Fixed**: Updated to handle nested data structure
- **Status**: ✅ Resolved - widgets now show correct statistics

#### "Your credit balance is too low" error
- **Cause**: Mistral API credits exhausted
- **Solution**: Check your Mistral API credit balance
- **Note**: Mistral OCR is very cost-effective (~$0.001 per page)

#### Multiple processing of same email
- **Cause**: Monitor cache resets on restart
- **Solution**: Avoid restarting monitor unnecessarily
- **Note**: Duplicate detection works within session

#### Server connection errors
- **Ensure port 3001 is free**: `lsof -i :3001`
- **Kill existing process**: `pkill -f "server.js"`
- **Restart server**: `node server.js`

#### Low confidence scores
- **With Mistral OCR**: Rare, usually 95-100%
- **Common causes**: Poor scan quality, handwritten invoices
- **Solution**: Ensure PDF quality is good (300 DPI or higher)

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
A: Mistral OCR for PDF text extraction and Mistral Vision (Pixtral) for image processing.

**Q: How does multi-PDF selection work?**
A: When multiple PDFs are attached, Mistral AI analyzes all of them and intelligently processes each invoice separately, creating individual records for each.

**Q: What if the webhook fails?**
A: The system has a polling monitor backup that checks every 30 seconds. Both webhook and polling methods are supported.

**Q: Can I restrict who sends invoices?**
A: Yes! Currently only `zee@thevinylfactory.com` is authorized. Additional senders can be added in the database client configuration.

**Q: Why does processing sometimes take up to 30 seconds?**
A: If using the polling monitor instead of webhooks, it checks every 30 seconds. With webhooks enabled, processing is instant.

**Q: How accurate is Mistral OCR?**
A: Mistral OCR provides 95-100% accuracy for standard invoices and is very cost-effective at ~$0.001 per page.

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
- Mistral OCR extraction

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