# Sift User Manual

## Welcome to Sift

Sift is an intelligent invoice processing system that automatically extracts data from PDF invoices sent to your dedicated email address. This manual will guide you through using all features of the system.

## Getting Started

### Your Email Address
Send all invoices to: **siftmail@agentmail.to**

Sift will automatically:
- Process incoming emails within seconds
- Extract data from PDF attachments
- Group related invoices together
- Export to Google Sheets (if configured)

## Dashboard Overview

### Main Navigation
- **Dashboard** - Overview of your invoice statistics
- **Invoices** - Detailed list of all processed invoices
- **Activity Log** - Real-time processing status and history
- **Settings** - Configure your preferences
- **AI Config** - Customize AI processing settings

## Activity Log (Logs Page)

### Understanding the Display

#### Email Threads View
The default view shows email threads grouped together:
- **Thread Name** - The email subject without PDF filenames
- **PDF Count Badge** - Shows how many PDFs were in the email (e.g., "94 PDFs")
- **Status Indicator** - Green check for completed, spinner for processing
- **Timestamp** - When the email was received

#### Expanding Email Threads
Click on any email thread to see:

1. **Processing Timeline**
   - Step-by-step processing events
   - Timestamps for each action
   - Success/failure indicators

2. **Missing Fields Summary**
   - Shows which fields couldn't be extracted
   - Counts how many PDFs are missing each field
   - Example: "87 of 94 PDFs have missing data"

3. **PDF List**
   - All PDFs extracted from the email
   - Vendor and total amount for each
   - Quick overview of all invoices

#### Individual PDFs View
Toggle to "Individual PDFs" to see each PDF separately with:
- Extracted invoice data
- Confidence scores
- Individual processing status

### Status Indicators

- **Completed** (Green) - Successfully processed
- **Processing** (Blue, animated) - Currently being analyzed
- **Failed** (Red) - Error during processing
- **Just Arrived** (Gray) - Received but not yet started

## Invoices Page

### Features
- **Search** - Find invoices by vendor, amount, or invoice number
- **Filters** - Filter by date range, status, or confidence level
- **Export** - Download invoice data as CSV
- **Sorting** - Sort by any column

### Invoice Details
Each invoice shows:
- Vendor name and contact
- Invoice number and date
- Total amount and currency
- Bank details (if extracted)
- Confidence score
- Processing status

### Confidence Scores
- **95-100%** - High confidence, all fields extracted
- **85-94%** - Good confidence, minor fields missing
- **Below 85%** - Review recommended, several fields missing

## Settings

### Profile Settings
- Update your email address
- Change password
- Manage notification preferences

### Google Sheets Integration
1. Enable Google Sheets export
2. Provide your Google Sheet ID
3. Set confidence threshold (minimum score for auto-export)
4. Configure column mappings

### Custom Fields
Add custom fields for your specific invoice requirements:
- Field name
- Field type (text, number, date)
- Required/optional status

## AI Configuration

### Confidence Threshold
Set the minimum confidence score for:
- Automatic Google Sheets export
- Dashboard statistics
- Alert notifications

### Processing Options
- **Mistral OCR** - Advanced AI-powered text extraction
- **Fallback Options** - Secondary processing if primary fails
- **Retry Settings** - Automatic retry for failed processing

## Understanding Email Grouping

### How It Works
When you send an email with multiple PDF attachments:
1. AgentMail splits it into separate emails (one per PDF)
2. Sift groups them back together using the thread subject
3. You see one entry with a PDF count badge

### Example
Email: "AGC - South Site Invoices" with 100 PDFs
- Shows as: "AGC - South Site Invoices" with "100 PDFs" badge
- Expands to show all 100 individual invoices
- Processing timeline covers all PDFs

## Troubleshooting

### Common Issues

#### No Invoices Showing
- Check you're logged in (user email shown in header)
- Verify emails sent to correct address
- Wait 30 seconds for processing
- Check Activity Log for errors

#### Missing Fields
Common reasons for missing data:
- Non-standard invoice format
- Poor scan quality
- Handwritten invoices
- Missing information in original

#### Duplicate Entries
Sift automatically prevents duplicates, but if you see any:
- System will group them by thread subject
- Duplicate PDFs are detected and skipped
- Contact support if issue persists

### Processing Times
- **Email receipt** - Instant
- **PDF extraction** - 5-30 seconds per PDF
- **AI analysis** - 10-60 seconds per page
- **Google Sheets export** - 2-5 seconds

## Best Practices

### For Best Results
1. **Send clear PDF scans** - 300 DPI or higher
2. **Use standard formats** - Typed, not handwritten
3. **Include all pages** - Multi-page invoices as single PDF
4. **Batch similar invoices** - Send related invoices together

### Email Subject Lines
- Use descriptive subjects for easy identification
- Sift preserves your subject for thread grouping
- Avoid special characters that might cause issues

## Advanced Features

### Bulk Processing
- Send emails with multiple PDF attachments
- ZIP file support for large batches
- Automatic extraction and processing
- Progress tracking in Activity Log

### Data Export
- **CSV Export** - Download invoice data
- **Google Sheets** - Real-time synchronization
- **API Access** - Programmatic data retrieval

### Webhooks
Configure webhooks for:
- Processing completion notifications
- Error alerts
- Daily summaries

## Support

### Getting Help
- Check Activity Log for processing details
- Review error messages for specific issues
- Contact support with email subject and timestamp

### Providing Feedback
Help us improve Sift:
- Report bugs with screenshots
- Suggest new features
- Share invoice formats that need better support

## Related Documentation

- [Architecture Overview](./architecture.md) - Technical system design
- [Email Processing Details](./email-processing.md) - How emails are processed
- [API Documentation](./api-docs.md) - For developers

## Quick Reference

### Keyboard Shortcuts
- **R** - Refresh current page
- **L** - Go to Logs
- **I** - Go to Invoices
- **D** - Go to Dashboard
- **?** - Show help

### Status Colors
- 🟢 Green - Success/Completed
- 🔵 Blue - Processing/In Progress
- 🔴 Red - Error/Failed
- ⚫ Gray - Pending/Inactive
- 🟡 Yellow - Warning/Attention Needed