# Export Documentation

## Overview

Sift provides comprehensive export functionality to extract your processed documents in multiple formats. The export system is built on a modular architecture that supports various output formats and destinations.

## Supported Export Formats

### Currently Available

#### 1. **Excel (.xlsx)**
- Full document data with all fields
- Formatted columns with appropriate widths
- Includes metadata (confidence scores, processing dates)
- Supports large datasets
- UTF-8 encoding for international characters

#### 2. **CSV (.csv)**
- Universal format compatible with all spreadsheet applications
- Proper escaping for special characters
- UTF-8 BOM for Excel compatibility
- Lightweight and fast
- Ideal for data analysis tools

#### 3. **JSON (.json)**
- Structured data with metadata wrapper
- Includes export timestamp and record count
- Machine-readable format
- Perfect for API integrations
- Preserves data types and nested structures

#### 4. **Google Sheets**
- Direct integration with Google Workspace
- Real-time updates
- Collaborative editing
- Automatic formatting
- Requires one-time setup

### Coming Soon

- **PDF** - Formatted reports with branding
- **QuickBooks** - Direct accounting integration
- **Xero** - Accounting software export
- **FreshBooks** - Invoice management integration

## Export Methods

### 1. Direct Download
Export files are generated on-demand and downloaded directly to your browser.

### 2. Cloud Storage
Export to Google Drive or other cloud storage providers (coming soon).

### 3. API Integration
Programmatic access to exports via REST API.

## API Endpoints

### Export to Excel
```http
POST /api/export/excel
Content-Type: application/json
X-API-Key: your-api-key

{
  "document_ids": ["id1", "id2"],  // Optional: specific documents
  "filters": {                      // Optional: filter criteria
    "document_type": "invoice",
    "date_range": {
      "start": "2025-01-01",
      "end": "2025-01-31"
    }
  },
  "filename": "custom_name.xlsx"    // Optional: custom filename
}
```

### Export to CSV
```http
POST /api/export/csv
Content-Type: application/json
X-API-Key: your-api-key

{
  "document_ids": ["id1", "id2"],
  "filters": { ... },
  "filename": "export.csv"
}
```

### Export to JSON
```http
POST /api/export/json
Content-Type: application/json
X-API-Key: your-api-key

{
  "document_ids": ["id1", "id2"],
  "filters": { ... },
  "filename": "data.json"
}
```

### Get Available Formats
```http
GET /api/export/formats
X-API-Key: your-api-key
```

Response:
```json
{
  "success": true,
  "formats": [
    {
      "format": "excel",
      "label": "Excel (.xlsx)",
      "available": true
    },
    {
      "format": "csv",
      "label": "CSV (.csv)",
      "available": true
    },
    {
      "format": "google_sheets",
      "label": "Google Sheets",
      "available": false  // Depends on configuration
    }
  ]
}
```

## Export Options

### Filtering
- **By Document Type**: Export only specific document types
- **By Date Range**: Export documents within a date range
- **By Status**: Export based on processing status
- **By Confidence**: Export only high-confidence extractions

### Field Selection (Coming Soon)
- Choose specific fields to include
- Reorder columns
- Apply custom field mappings

### Formatting Options (Coming Soon)
- Custom date formats
- Number formatting
- Currency conversion
- Custom headers

## File Structure

### Excel Export Structure
```
Documents_Export_2025-01-13.xlsx
├── Sheet: Documents
│   ├── Invoice Number
│   ├── Date
│   ├── Due Date
│   ├── Vendor
│   ├── Vendor Address
│   ├── Customer
│   ├── Customer Address
│   ├── Subtotal
│   ├── Tax
│   ├── Total
│   ├── Currency
│   ├── Payment Terms
│   ├── PO Number
│   ├── Description
│   ├── Line Items (JSON)
│   ├── Confidence Score
│   ├── Document Type
│   ├── Filename
│   └── Processed Date
```

### CSV Export Structure
- Headers in first row
- One document per row
- Comma-separated values
- Quoted strings for special characters
- UTF-8 encoded with BOM

### JSON Export Structure
```json
{
  "metadata": {
    "exportDate": "2025-01-13T10:00:00Z",
    "recordCount": 100,
    "format": "json",
    "version": "1.0"
  },
  "data": [
    {
      "invoice_number": "INV-001",
      "vendor": "Acme Corp",
      "total": 1000.00,
      // ... all document fields
    }
  ]
}
```

## UI Components

### Export Button
The export button is integrated into the InvoiceList component and displays:
- "Export All" when no documents are selected
- "Export X Selected" when specific documents are selected
- Located in the top-right corner of the invoice list
- Uses a download icon for easy recognition

### Export Modal
The export modal provides a user-friendly interface for:
- **Format Selection**: Visual cards for each export format with icons and descriptions
- **Availability Status**: Shows which formats are currently available
- **Custom Filename**: Option to specify a custom filename or use auto-generated names
- **Export Info**: Shows how many documents will be exported
- **Loading States**: Visual feedback during export processing
- **Error Handling**: Clear error messages if export fails

### Features
- **Smart Selection**: Automatically includes currently filtered documents
- **Format Detection**: Fetches available formats from the API
- **File Downloads**: Handles browser-based file downloads with correct MIME types
- **Responsive Design**: Works on all screen sizes
- **Keyboard Accessible**: Full keyboard navigation support

## Usage Examples

### Export All Documents
```javascript
// Export all documents to Excel
const response = await fetch('/api/export/excel', {
  method: 'POST',
  headers: {
    'X-API-Key': 'your-api-key',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({})
});

// File will download automatically
```

### Export Filtered Documents
```javascript
// Export January 2025 invoices to CSV
const response = await fetch('/api/export/csv', {
  method: 'POST',
  headers: {
    'X-API-Key': 'your-api-key',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    filters: {
      document_type: 'invoice',
      date_range: {
        start: '2025-01-01',
        end: '2025-01-31'
      }
    },
    filename: 'january_invoices.csv'
  })
});
```

### Export Specific Documents
```javascript
// Export selected documents to JSON
const response = await fetch('/api/export/json', {
  method: 'POST',
  headers: {
    'X-API-Key': 'your-api-key',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    document_ids: ['doc1', 'doc2', 'doc3'],
    filename: 'selected_documents.json'
  })
});
```

## Best Practices

1. **Large Exports**: For exports over 1000 documents, use pagination or date ranges
2. **Format Selection**: 
   - Use Excel for manual review and editing
   - Use CSV for data analysis tools
   - Use JSON for API integrations
3. **Scheduling**: Export during off-peak hours for large datasets
4. **Security**: Always use HTTPS and secure API keys
5. **Validation**: Verify export completeness with record counts

## Troubleshooting

### Common Issues

#### Export Fails
- Check API key permissions
- Verify document ownership
- Check file size limits

#### Missing Data
- Ensure documents are fully processed
- Check filter criteria
- Verify date ranges

#### Format Issues
- Excel: Ensure Excel 2007+ compatibility
- CSV: Check delimiter settings in your application
- JSON: Validate JSON structure

## UI Implementation Details

### Export Button Component
```typescript
// Located at: src/components/ExportButton.tsx
<ExportButton 
  onClick={handleExportClick}
  selectedCount={selectedDocuments.length}
  disabled={isExporting}
/>
```

### Export Modal Component
```typescript
// Located at: src/components/ExportModal.tsx
<ExportModal
  isOpen={showExportModal}
  onClose={() => setShowExportModal(false)}
  selectedDocumentIds={selectedIds}
  filters={activeFilters}
/>
```

### Integration in InvoiceList
The export functionality is seamlessly integrated into the invoice list:
1. Export button appears in the action bar
2. Clicking opens the modal with format options
3. Modal fetches available formats from `/api/export/formats`
4. User selects format and optional filename
5. Export request sent to appropriate endpoint
6. File downloads automatically or shows success message

## Future Enhancements

- **Scheduled Exports**: Automatic daily/weekly exports
- **Export Templates**: Save and reuse export configurations
- **Batch Operations**: Export multiple document types separately
- **Compression**: ZIP compression for large exports
- **Encryption**: Password-protected exports
- **Webhooks**: Notifications when exports complete
- **S3 Integration**: Direct upload to AWS S3
- **SFTP Support**: Automated delivery to SFTP servers