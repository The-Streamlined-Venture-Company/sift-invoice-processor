# Low Confidence Invoice Handler

This script identifies and handles invoices with low confidence scores in the Supabase database.

## What it does

1. **Searches for low confidence records**: Finds all invoices with confidence scores < 85% or null/undefined scores
2. **Checks both tables**: Examines both `processed_emails` and `invoices` tables 
3. **Verifies original email access**: Uses AgentMail API to check if original emails/attachments are still accessible
4. **Reprocesses when possible**: If original files are accessible, reprocesses them with current AI configuration
5. **Cleans up inaccessible records**: Deletes invoices where original emails/attachments are no longer available (404 errors)
6. **Provides detailed reporting**: Shows summary of all actions taken

## Usage

```bash
# Run the script
node handle-low-confidence-invoices.mjs

# Show help
node handle-low-confidence-invoices.mjs --help

# See what would be done (future feature)
node handle-low-confidence-invoices.mjs --dry-run
```

## Requirements

- Supabase credentials must be set in `.env` file:
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_KEY`
- AgentMail API key (optional but recommended):
  - `AGENTMAIL_API_KEY`
  - `AGENTMAIL_INBOX`

## Example Output

```
🚀 Starting Low Confidence Invoice Handler...

🔍 Searching for low confidence invoices...
📊 Found 9 low confidence records in processed_emails table
📊 Found 0 low confidence records in invoices table
📊 Found 2 records with null/undefined confidence scores

📧 Processing 9 low confidence emails...
[Processing details for each record...]

============================================================
📊 LOW CONFIDENCE INVOICE HANDLING SUMMARY
============================================================

📈 STATISTICS:
   Total low confidence records found: 9
   Records with null/undefined confidence: 2
   Successfully reprocessed: 0
   Failed reprocessing attempts: 0
   Deleted inaccessible records: 9

🔧 ACTIONS TAKEN:
   🗑️  Deleted 9 records with inaccessible original files

✅ Processing complete!
============================================================
```

## Safety Features

- **Non-destructive for accessible records**: Only deletes records when original emails are confirmed inaccessible
- **Detailed logging**: Shows exactly what actions are being taken for each record
- **Error handling**: Continues processing even if individual records fail
- **Summary reporting**: Provides complete breakdown of all actions taken

## Files Created

- `/Users/zeemkane/Documents/Apps/Sift/handle-low-confidence-invoices.mjs` - Main script
- This documentation file

## Last Run Results

The script successfully processed the database and found:
- 9 low confidence records (< 85% confidence or null)
- All 9 records had inaccessible original emails via AgentMail
- All 9 records were safely deleted from the database
- 2 high-confidence records (100% confidence) remained untouched

The database is now clean with only high-confidence invoice records remaining.