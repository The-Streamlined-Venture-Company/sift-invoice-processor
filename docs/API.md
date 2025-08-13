# API Documentation

## Base URL
- Development: `http://localhost:3001/api`
- Production: `https://your-domain.com/api`

## Authentication
All API endpoints require authentication via API key in the header:
```
X-API-Key: your-api-key
```

## Document Endpoints

### List Documents
```http
GET /api/documents
```

Query Parameters:
- `document_type` (optional): Filter by document type (invoice, contract, receipt)
- `limit` (optional): Number of results (default: 100)
- `offset` (optional): Pagination offset (default: 0)

Response:
```json
{
  "success": true,
  "documents": [
    {
      "id": "uuid",
      "document_type": "invoice",
      "reference_number": "INV-001",
      "document_date": "2025-01-13",
      "parties": {
        "from": "Vendor Name",
        "to": "Customer Name"
      },
      "amount": 1000.00,
      "currency": "USD",
      "confidence": 95
    }
  ],
  "count": 100,
  "document_types": ["invoice"]
}
```

### Get Single Document
```http
GET /api/documents/:id
```

Response:
```json
{
  "success": true,
  "document": {
    "id": "uuid",
    "document_type": "invoice",
    "reference_number": "INV-001",
    "document_date": "2025-01-13",
    "parties": {
      "from": "Vendor Name",
      "to": "Customer Name"
    },
    "amount": 1000.00,
    "currency": "USD",
    "confidence": 95,
    "confidence_explanation": "All required fields found",
    "data": {
      // Full extracted data
    },
    "email": {
      "subject": "Invoice from Vendor",
      "from": "vendor@example.com",
      "created_at": "2025-01-13T10:00:00Z"
    }
  }
}
```

### Update Document Type
```http
PATCH /api/documents/:id/type
```

Request Body:
```json
{
  "document_type": "contract"
}
```

Response:
```json
{
  "success": true,
  "document": {
    "id": "uuid",
    "document_type": "contract"
  }
}
```

### Get Document Statistics
```http
GET /api/documents/stats/by-type
```

Query Parameters:
- `start_date` (optional): Start date for filtering
- `end_date` (optional): End date for filtering

Response:
```json
{
  "success": true,
  "stats": {
    "invoice": {
      "count": 150,
      "total_amount": 25000.00,
      "avg_confidence": 92.5
    },
    "contract": {
      "count": 10,
      "total_amount": 0,
      "avg_confidence": 88.0
    }
  },
  "total_documents": 160
}
```

## Invoice Endpoints (Legacy)

### List Invoices
```http
GET /api/invoices
```

Query Parameters:
- `limit` (optional): Number of results
- `offset` (optional): Pagination offset

Response:
```json
{
  "success": true,
  "invoices": [...],
  "count": 100
}
```

## Email Endpoints

### List Emails
```http
GET /api/emails
```

Query Parameters:
- `status` (optional): Filter by processing status (pending, processing, completed, failed)
- `limit` (optional): Number of results
- `offset` (optional): Pagination offset

### Reprocess Email
```http
POST /api/emails/:id/reprocess
```

Response:
```json
{
  "success": true,
  "message": "Email queued for reprocessing",
  "job_id": "job_123"
}
```

## Export Endpoints (Phase 2)

### Export to Excel
```http
POST /api/export/excel
```

Request Body:
```json
{
  "document_ids": ["id1", "id2"],
  "filters": {
    "document_type": "invoice",
    "date_range": {
      "start": "2025-01-01",
      "end": "2025-01-31"
    }
  }
}
```

### Export to CSV
```http
POST /api/export/csv
```

### Export to JSON
```http
POST /api/export/json
```

### Export to Google Sheets
```http
POST /api/export/google-sheets
```

Request Body:
```json
{
  "document_ids": ["id1", "id2"],
  "sheet_id": "google-sheet-id",
  "sheet_range": "A1"
}
```

## Webhook Endpoints

### AgentMail Webhook
```http
POST /api/webhook/agentmail
```

This endpoint receives webhooks from AgentMail when new emails arrive.

Headers:
- `X-Webhook-Signature`: HMAC signature for verification

## Client Endpoints

### Get Client Settings
```http
GET /api/clients/settings
```

### Update Client Settings
```http
PATCH /api/clients/settings
```

Request Body:
```json
{
  "webhook_url": "https://your-webhook.com",
  "enabled_document_types": ["invoice", "contract"],
  "custom_fields": {
    "department": "Finance"
  }
}
```

## Health Check

### System Health
```http
GET /api/health
```

Response:
```json
{
  "status": "healthy",
  "services": {
    "database": "connected",
    "email": "connected",
    "ocr": "available",
    "queue": "running"
  }
}
```

## Error Responses

All errors follow this format:
```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE",
  "details": {}
}
```

Common Error Codes:
- `UNAUTHORIZED` - Invalid or missing API key
- `NOT_FOUND` - Resource not found
- `VALIDATION_ERROR` - Invalid request data
- `RATE_LIMITED` - Too many requests
- `INTERNAL_ERROR` - Server error

## Rate Limiting

Default limits:
- 100 requests per minute for standard endpoints
- 10 requests per minute for export endpoints
- 1000 requests per hour total

Headers returned:
- `X-RateLimit-Limit`: Maximum requests allowed
- `X-RateLimit-Remaining`: Requests remaining
- `X-RateLimit-Reset`: Time when limit resets