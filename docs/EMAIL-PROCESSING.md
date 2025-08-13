# Email Processing Technical Documentation

## Overview

This document provides a deep technical dive into Sift's email processing system, including thread grouping, duplicate prevention, and multi-PDF handling.

## Email Processing Pipeline

### 1. Email Reception
- Emails sent to `siftmail@agentmail.to`
- AgentMail receives and stores emails
- Polling service checks for new emails every 30 seconds

### 2. Thread Subject Extraction

When an email is received, the system extracts a clean thread subject for grouping:

```javascript
// Extract the base thread subject (without PDF filenames or invoice numbers)
let threadSubject = emailData.subject.replace(/^(fwd:\s*)+/gi, '');

// Remove everything after " - Invoice_" or similar patterns
threadSubject = threadSubject.replace(/ - (Invoice_|invoice_|INV-|Invoice |invoice ).*$/i, '');

// Remove everything after the last dash if it contains a file extension
threadSubject = threadSubject.replace(/ - [^-]*\.(pdf|xlsx|xls|doc|docx).*$/i, '');

threadSubject = threadSubject.trim();
```

### 3. Duplicate Prevention

The system prevents duplicate processing at multiple levels:

#### Email Level
```javascript
// Check if this email subject already exists
const { data: existingBySubject } = await supabase
  .from('processed_emails')
  .select('id')
  .eq('client_id', client.id)
  .eq('email_subject', emailData.subject)
  .single();

if (existingBySubject) {
  console.log(`⚠️ Email already processed: ${emailData.subject}`);
  return existingBySubject;
}
```

#### PDF Level
```javascript
// Check if this exact email+PDF combination already exists
const { data: existingEmail } = await supabase
  .from('processed_emails')
  .select('id')
  .eq('client_id', client.id)
  .eq('email_subject', subjectWithFile)
  .single();

if (existingEmail) {
  console.log(`⚠️ Skipping duplicate: ${subjectWithFile}`);
  continue;
}
```

## Multi-PDF Email Handling

### The Challenge
When an email contains multiple PDF attachments, AgentMail splits it into separate emails (one per PDF). This creates challenges:
- Multiple database records for a single email thread
- Confusing user experience with duplicate entries
- Difficulty tracking which PDFs belong together

### The Solution: Thread Grouping

#### Database Schema
```sql
-- processed_emails table includes:
email_subject TEXT,      -- Full subject including PDF filename
thread_subject TEXT,     -- Base subject for grouping
```

#### Frontend Grouping (Logs.tsx)
```typescript
// Group emails by thread_subject
const threadGroups = new Map<string, ProcessedEmail[]>();

emails.forEach(email => {
  const threadKey = email.thread_subject || email.email_subject;
  
  if (!threadGroups.has(threadKey)) {
    threadGroups.set(threadKey, []);
  }
  threadGroups.get(threadKey)!.push(email);
});

// Count unique PDFs by deduplicating filenames
const uniquePdfFilenames = new Set<string>();
threadEmails.forEach(email => {
  const match = email.email_subject.match(/([^-]+\.(pdf|xlsx|xls|doc|docx))$/i);
  if (match) {
    uniquePdfFilenames.add(match[1].trim());
  }
});
```

## Processing Status Management

### Status Values
- `processing` - Email received, processing started
- `completed` - Successfully extracted invoice data
- `failed` - Error during processing

### Event Logging
Every step is logged for transparency:

```javascript
await logProcessingEvent(
  emailId,
  EventTypes.EMAIL_RECEIVED,
  `Email received from ${emailData.from}`,
  { 
    subject: emailData.subject,
    attachments: emailData.attachments?.length || 0,
    inbox: agentmailInbox
  }
);
```

### Event Types
- `EMAIL_RECEIVED` - Initial email reception
- `PROCESSING_STARTED` - Processing begins
- `PDF_DETECTED` - PDF attachment found
- `AI_PROCESSING_STARTED` - OCR/extraction started
- `AI_PROCESSING_COMPLETED` - Extraction complete
- `PROCESSING_COMPLETED` - All processing done
- `PROCESSING_FAILED` - Error occurred
- `MULTIPLE_INVOICES_DETECTED` - Multiple invoices in single PDF

## Missing Fields Detection

### Field Tracking
The system tracks missing invoice fields to provide quality metrics:

```typescript
// Aggregate missing fields from all PDFs in thread
const fieldsMissing = new Map<string, number>();

uniquePDFs.forEach((threadEmail) => {
  if (!threadEmail.account_number) { 
    fieldsMissing.set('account number', 
      (fieldsMissing.get('account number') || 0) + 1); 
  }
  // ... check other fields
});
```

### Fields Monitored
- `account_number` - Bank account number
- `bank` - Bank name
- `sort_code` - UK sort code
- `swift_code` - SWIFT/BIC code
- `invoice_date` - Invoice date
- `due_date` - Payment due date
- `description` - Invoice description

## UI Components

### Logs Page Features

#### Thread View
- Groups emails by `thread_subject`
- Shows PDF count badge (e.g., "94 PDFs")
- Expands to show all PDFs in thread
- Aggregates processing timeline from all emails

#### Missing Fields Summary
```typescript
<div className="mb-4 bg-amber-50 rounded-lg p-4">
  <h4>Missing Fields Summary ({totalWithMissing} of {uniquePDFs.size} unique PDFs have missing data)</h4>
  <div className="space-y-1">
    {sortedMissing.map(([field, count]) => (
      <p>• {field}: missing in {count} PDFs</p>
    ))}
  </div>
</div>
```

#### Processing Timeline
- Shows all events for email thread
- Combines logs from all PDFs
- Sorted chronologically
- Visual indicators for event types

## Database Migrations

### Thread Subject Migration
```sql
-- Add thread_subject column
ALTER TABLE processed_emails 
ADD COLUMN IF NOT EXISTS thread_subject TEXT;

-- Populate thread_subject for existing records
UPDATE processed_emails
SET thread_subject = 
  CASE 
    WHEN email_subject ~ ' - (Invoice|invoice|INV-)' THEN
      REGEXP_REPLACE(email_subject, ' - (Invoice|invoice|INV-).*$', '', 'i')
    WHEN email_subject ~ '\.(pdf|xlsx|xls|doc|docx)' THEN
      REGEXP_REPLACE(email_subject, ' - [^-]*\.(pdf|xlsx|xls|doc|docx).*$', '', 'i')
    ELSE email_subject
  END;
```

### Duplicate Removal
```sql
-- Remove duplicates, keeping earliest
WITH records_to_keep AS (
  SELECT DISTINCT ON (email_subject) 
    id
  FROM processed_emails
  ORDER BY email_subject, created_at ASC
)
DELETE FROM processed_emails
WHERE id NOT IN (SELECT id FROM records_to_keep);
```

## Performance Optimizations

### Batch Processing
- Multiple PDFs processed in parallel
- Usage statistics aggregated across all PDFs
- Single database transaction for related emails

### Caching
- Thread groups cached in frontend
- Processing logs cached per session
- API responses cached for 3 seconds

### Efficient Queries
- Database indexes on `thread_subject`, `email_subject`
- Limit queries to 500 records by default
- Pagination for large result sets

## Error Handling

### Retry Logic
- Automatic retry for transient failures
- Exponential backoff for API limits
- Manual reprocessing via UI

### Error Reporting
- Detailed error messages stored
- Stack traces captured for debugging
- User-friendly error display

## Testing Scenarios

### Test Cases
1. Single email with one PDF
2. Single email with multiple PDFs
3. Duplicate email prevention
4. Thread grouping accuracy
5. Missing fields detection
6. ZIP file extraction
7. Non-invoice PDF handling

### Validation
- Confidence score thresholds
- Required field validation
- Data normalization checks

## Future Improvements

### Planned Features
- Real-time webhook processing (when AgentMail fixes API)
- Advanced duplicate detection using content hashing
- Machine learning for field extraction improvement
- Bulk operations UI

### Technical Debt
- Complete TypeScript migration
- Add comprehensive test suite
- Implement request rate limiting
- Add monitoring and alerting

## Related Documentation

- [Architecture Overview](./ARCHITECTURE.md) - System design
- [User Manual](./USER-MANUAL.md) - End-user guide
- [API Documentation](../api-docs.md) - API reference