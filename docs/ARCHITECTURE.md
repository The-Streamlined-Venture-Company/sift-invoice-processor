# 🏗️ Sift Architecture Documentation

## Table of Contents
1. [System Overview](#system-overview)
2. [Technology Stack](#technology-stack)
3. [Current Implementation Status](#current-implementation-status)
4. [Project Structure](#project-structure)
5. [Core Components](#core-components)
6. [Data Flow](#data-flow)
7. [API Endpoints](#api-endpoints)
8. [Database Schema](#database-schema)
9. [External Integrations](#external-integrations)
10. [Security Architecture](#security-architecture)
11. [Deployment Architecture](#deployment-architecture)

## System Overview

Sift is an AI-powered invoice processing platform that automatically extracts structured data from forwarded emails and processes PDF attachments to identify and extract invoice information.

### Key Features
- **Email Thread Grouping**: Automatically groups multi-PDF emails into single threads
- **Duplicate Prevention**: Intelligent duplicate detection at email and PDF levels
- **TypeScript Migration**: Gradual migration from JavaScript to TypeScript for type safety
- **Missing Fields Detection**: Tracks and reports missing invoice fields across PDFs
- **Real-time Processing**: Live status updates and processing timeline

For detailed email processing information, see [Email Processing Documentation](./EMAIL-PROCESSING.md).

```mermaid
graph TD
    A[Email Sender] -->|Forwards Invoice| B[siftmail@agentmail.to]
    B -->|Webhook/Polling| C[Sift Backend]
    C -->|OCR Extract| D[Mistral OCR]
    C -->|Store| G[Supabase DB]
    C -->|Export| H[Google Sheets]
    I[User Dashboard] -->|Monitor| G
    D -->|Extracted Text| C
```

## Current Implementation Status

⚠️ **Important Note**: The system supports both webhook and polling-based email processing. Webhooks are configured but may require ngrok for local development. The polling monitor is available as a backup method.

## Technology Stack

### Frontend
- **Framework**: React 18.2 with Vite 7.1
- **Language**: TypeScript (100% for pages and components)
- **Routing**: React Router v6
- **Styling**: Tailwind CSS 3.4
- **Icons**: Lucide React
- **State Management**: React Hooks + Context
- **Date Handling**: date-fns
- **Type Definitions**: Comprehensive types in `src/types/` directory

### Backend
- **Runtime**: Node.js 18+ with ES Modules
- **Framework**: Express.js 5.1
- **Language**: TypeScript/JavaScript (70% migrated)
- **Architecture**: Service-oriented with modular components
- **Database**: Supabase (PostgreSQL) with Repository Pattern
- **Authentication**: JWT-ready with client-based authorization
- **Testing**: Jest with 100+ test cases
- **Logging**: Production-ready structured logging with context tracking
- **Queue System**: Priority-based job processing with retry logic
- **AI Processing**: 
  - Mistral OCR (mistral-ocr-latest for high-accuracy text extraction)
  - Mistral Vision (pixtral-latest for image processing)
  - Mistral Small (mistral-small-latest for text processing)
- **Email Reception**: 
  - AgentMail API (polling-based via monitor script)
  - Webhook endpoint ready (awaiting AgentMail fix)
- **File Processing**: 
  - Direct PDF handling via AI
  - ZIP file extraction (adm-zip)
  - Automatic processing of multiple invoices
- **Security**: 
  - Rate limiting (per-endpoint and tier-based)
  - Input validation and sanitization
  - Security headers (CSP, HSTS, X-Frame-Options)
  - HMAC webhook signature verification
  - SQL injection and XSS prevention
  - Security monitoring and alerting
- **Configuration**: Centralized TypeScript config service

### Infrastructure
- **Development**: Vite dev server with proxy
- **Database**: Supabase hosted PostgreSQL
- **File Storage**: Supabase Storage (planned)
- **Deployment**: Vercel/Railway/Render ready

## Project Structure

```
sift/
├── src/                        # Application source code
│   ├── api/                    # Backend API routes (mixed TS/JS)
│   │   ├── auth.ts            # Authentication endpoints (TypeScript)
│   │   ├── clients.js         # Client management
│   │   ├── emails.ts          # Email retrieval (TypeScript)
│   │   ├── invoices.ts        # Invoice management (TypeScript)
│   │   ├── logs.ts            # Processing logs (TypeScript)
│   │   └── webhook.js         # AgentMail webhook handler
│   ├── services/              # Business logic services (70% TypeScript)
│   │   ├── emailProcessor.ts  # Main orchestrator (TypeScript)
│   │   ├── attachmentService.ts # File handling & ZIP extraction
│   │   ├── threadingService.ts # Email conversation threading
│   │   ├── extractionService.ts # Document extraction orchestration
│   │   ├── notificationService.ts # Webhooks & alerts
│   │   ├── queueService.ts    # Job queue management
│   │   ├── documentService.ts # Document type routing
│   │   ├── documentProcessor.ts # Base processor class
│   │   ├── invoiceProcessor.ts # Invoice-specific processor
│   │   ├── exportService.ts   # Multi-format export (Phase 2)
│   │   ├── mistralOCRService.ts # Mistral OCR processing
│   │   ├── googleSheetsService.ts # Sheets integration
│   │   ├── loggingService.js  # Event logging
│   │   └── logger.ts          # Structured logging service
│   ├── repositories/          # Database repository pattern
│   │   └── database.repository.ts # Type-safe DB operations
│   ├── middleware/            # Express middleware (TypeScript)
│   │   ├── rateLimiter.ts     # Rate limiting protection
│   │   ├── validation.ts      # Input validation schemas
│   │   ├── securityHeaders.ts # HTTP security headers
│   │   ├── webhookSecurity.ts # Webhook signature verification
│   │   └── security.ts        # Combined security configuration
│   │   └── config/            # Configuration service (TypeScript)
│   ├── middleware/            # Express middleware
│   │   ├── auth.js           # JWT authentication
│   │   └── webhookAuth.js    # Webhook signature verification
│   ├── utils/                 # Utility functions (mixed JS/TS)
│   │   ├── api.js            # Frontend API client
│   │   ├── supabaseClient.ts # Frontend Supabase client
│   │   ├── supabaseServer.js # Backend Supabase client
│   │   ├── invoiceProcessor.js # Invoice normalization
│   │   └── zipHandler.js     # ZIP file extraction utility
│   ├── pages/                 # React page components (TypeScript)
│   │   ├── Dashboard.tsx     # Main dashboard
│   │   ├── Login.tsx         # Authentication pages
│   │   ├── Logs.tsx          # Activity log with thread grouping
│   │   ├── Settings.tsx      # User settings
│   │   └── AIConfig.tsx      # AI configuration
│   ├── components/            # Reusable React components (100% TypeScript)
│   │   ├── Layout.tsx        # App layout wrapper
│   │   ├── InvoiceList.tsx  # Invoice listing
│   │   └── EmailFeed.tsx     # Email list component
│   └── types/                 # TypeScript definitions
│       ├── api.ts            # API request/response types
│       ├── email.ts          # Email processing types
│       ├── mistral.ts        # OCR service types
│       ├── googleSheets.ts   # Sheets integration types
│       └── webhook.ts        # Webhook payload types
│       └── index.ts          # Core type definitions
├── tests/                     # Test files (Jest)
│   ├── services/             # Service tests
│   │   ├── emailProcessor.test.js
│   │   ├── mistralOCRService.test.ts
│   │   └── googleSheetsService.test.ts
│   └── api/                  # API integration tests
│       └── emails.test.ts
├── scripts/                   # Utility scripts
│   ├── archive/              # Archived scripts (40+)
│   ├── init-db.js            # Database initialization
│   ├── test-zip.js           # ZIP extraction testing
│   └── smart-email-monitor.js # Email polling service
├── server.js                  # Express server entry point
├── jest.config.js            # Jest test configuration
├── jest.setup.js             # Test environment setup
├── vite.config.js            # Vite configuration
├── tailwind.config.js        # Tailwind CSS config
├── tsconfig.json             # TypeScript config
├── package.json              # Dependencies & scripts
└── .env                      # Environment variables
```

## Core Components

### 1. Email Monitor Service
**File**: `scripts/smart-email-monitor.js`
- Polls AgentMail API every 30 seconds
- Detects new emails vs already processed
- Maintains in-memory cache of processed IDs
- Sends webhook notifications to backend
- Handles connection failures gracefully

### 2. Email Reception Pipeline
**File**: `server.js` (webhook endpoint)
- Receives POST requests from email monitor
- Validates authorized senders
- Fetches attachments from AgentMail
- Triggers processing pipeline
- Returns success/rejection status

### 3. AI Extraction Services
**Files**: 
- `src/services/mistralOCRService.js` - Premium OCR extraction
- `src/services/mistralService.js` - Mistral vision processing

Features:
- **Mistral OCR** - Process up to 1000 pages with high accuracy
- Direct PDF processing with Mistral
- **Multi-invoice detection in single PDFs**
  - Page-by-page analysis
  - Invoice boundary detection
  - Automatic splitting and separate processing
- **Enhanced field extraction**:
  - Vendor bank account numbers (8-digit)
  - Sort codes (XX-XX-XX format)
  - SWIFT/BIC codes
  - AI-generated invoice descriptions
- Multi-document invoice selection
- Structured data extraction
- Custom field extraction
- Confidence scoring with explanations
- Token usage and cost tracking

### 4. Email Processor
**File**: `src/services/emailProcessor.js`
- Orchestrates the processing pipeline
- Handles attachment fetching
- **ZIP file extraction and processing**
- Manages AI service selection
- Processes multiple invoices per email
- Updates database records
- Implements retry logic

### 5. ZIP File Handler
**File**: `src/utils/zipHandler.js`
- Extracts PDFs and images from ZIP archives
- Handles nested folders within ZIPs
- Filters out system files (.DS_Store, __MACOSX)
- Provides detailed extraction logging
- Supports all major archive formats

### 6. Authentication System
**Files**: `src/middleware/auth.js`, `src/api/auth.js`
- JWT-based authentication
- Supabase Auth integration
- Session management
- Protected route handling

### 7. Dashboard Interface
**File**: `src/pages/Dashboard.jsx`
- Dual view modes: Invoice-centric and Email-centric
- Real-time statistics widgets
- Processing status indicators
- Responsive design

### 8. Invoice List Component
**File**: `src/components/InvoiceList.jsx`
- Invoice statistics dashboard
- Configurable table view
- Currency formatting
- Custom field display

## Data Flow

### Invoice Receipt Scenarios

The system is designed to handle invoices in all common formats:

1. **Single PDF with One Invoice** (Most Common)
   - Standard email with single PDF attachment
   - Direct extraction and processing
   - One invoice record created

2. **Single PDF with Multiple Invoices** (Long Documents)
   - Concatenated invoices in one PDF (e.g., monthly statements)
   - Mistral OCR detects page boundaries and invoice changes
   - Creates separate records for each detected invoice

3. **Email with Multiple PDF Attachments**
   - Multiple separate PDF files in one email
   - Each PDF processed independently
   - Parallel processing for efficiency
   - All invoices linked to same email record

4. **ZIP Archive with Multiple Files**
   - Automatic extraction of ZIP contents
   - Processes all PDFs and images found
   - Handles nested folders within ZIPs
   - Filters out non-invoice files automatically

5. **Email with Mixed File Types**
   - Combination of PDFs, images, and other documents
   - Intelligent filtering to process only invoice-containing files
   - Skips contracts, readme files, etc.
   - Supports JPG/PNG receipt images

### Unified Processing Pipeline

All scenarios use the same core processing utilities (`src/utils/invoiceProcessor.js`):
- `normalizeInvoiceData()` - Standardizes field names and formats
- `createInvoiceRecord()` - Creates consistent database records
- `processMultipleInvoices()` - Handles batch processing
- `isValidInvoice()` - Validates extracted data
- `createInvoiceSummary()` - Generates statistics

This ensures that improvements to invoice extraction benefit all scenarios equally.

### Invoice Processing Flow
1. **Email Reception**
   - Email forwarded to `siftmail@agentmail.to`
   - Monitor polls AgentMail every 30 seconds
   - New emails detected and deduplicated
   - Monitor sends webhook to `http://localhost:3001/webhook/agentmail`

2. **Validation & Fetching**
   - Backend validates sender against authorized list
   - Creates database record for tracking
   - Fetches all attachments from AgentMail S3
   - **Extracts files from ZIP archives if present**
   - Identifies PDF files for processing

3. **AI Processing**
   - PDFs sent to Mistral OCR for text extraction
   - Uses Mistral Vision for image processing
   - Mistral Small for text analysis
   - AI identifies which PDFs are actual invoices
   - Extracts structured data including:
     - Vendor bank account numbers (8-digit)
     - Sort codes and SWIFT/BIC codes
     - AI-generated invoice descriptions
   - **Processes all invoices from ZIP files separately**
   - Generates confidence explanations for missing fields

4. **Data Storage**
   - Extracted data saved to `processed_emails` table
   - Processing logs created for audit trail
   - Confidence scores and costs recorded
   - Custom fields populated

5. **Sheet Export** (if configured)
   - Google Sheets API authenticated
   - New row added with extracted data
   - Formatting applied based on settings

### Authentication Flow
1. User registers/logs in via Supabase Auth
2. JWT token stored in localStorage
3. Token included in API request headers
4. Backend validates token with Supabase
5. User context available in protected routes

## API Endpoints

### Invoice Management
```
GET    /api/invoices          - List extracted invoices
GET    /api/invoices/stats    - Get invoice statistics
GET    /api/invoices/:id      - Get invoice details
```

### Email Management
```
GET    /api/emails            - List processed emails
GET    /api/emails/all        - List all emails (no auth)
```

### Settings & Configuration
```
GET    /api/settings/custom-fields  - Get custom field definitions
POST   /api/settings/custom-fields  - Update custom fields
```

### Webhooks
```
POST   /webhook/agentmail     - Receive email notifications (from monitor)
```

## Database Schema

### Tables

#### `clients`
```sql
- id (UUID, PK)              - Client ID
- company_name (TEXT)        - Company name
- email (TEXT)               - Primary email
- agentmail_inbox (TEXT)     - AgentMail inbox address
- custom_fields (JSONB)      - Custom field definitions
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

#### `processed_emails`
```sql
- id (UUID, PK)                    - Email record ID
- client_id (UUID, FK)             - Owner client
- email_message_id (TEXT)          - AgentMail message ID
- email_thread_id (TEXT)           - AgentMail thread ID
- email_from (TEXT)                - Sender email address
- email_subject (TEXT)             - Email subject
- email_body (TEXT)                - Email body content
- attachments (JSONB)              - Attachment metadata
- extracted_data (JSONB)           - Extracted invoice data
- processing_status (TEXT)         - pending/processing/completed/failed
- confidence_score (INT)           - Extraction confidence (0-100)
- error_message (TEXT)             - Error details (only for failures)
- confidence_explanation (TEXT)    - Why certain fields weren't extracted
- processed_at (TIMESTAMP)         - When processing completed

-- Invoice Fields (extracted from AI)
- vendor (TEXT)                    - Vendor/supplier name
- total (DECIMAL)                  - Invoice total amount
- currency (TEXT)                  - Currency code (GBP, USD, EUR)
- invoice_number (TEXT)            - Invoice number/reference
- invoice_date (DATE)              - Invoice date
- due_date (DATE)                  - Payment due date
- description (TEXT)               - AI-generated invoice description

-- Banking Fields
- account_number (TEXT)            - Vendor's bank account number
- bank (TEXT)                      - Bank name
- sort_code (TEXT)                 - UK sort code (XX-XX-XX)
- swift_code (TEXT)                - SWIFT/BIC code
- country (TEXT)                   - Country from address

-- Customer Fields
- customer_name (TEXT)             - Customer/recipient name (extracted if present)
- customer_address (TEXT)          - Customer billing address (extracted if present)

- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

#### `processing_logs`
```sql
- id (UUID, PK)              - Log entry ID
- email_id (UUID, FK)        - Related email
- event_type (TEXT)          - Event category
- event_data (JSONB)         - Event details
- created_at (TIMESTAMP)     - When event occurred
```

### Row Level Security (RLS)
- All tables have RLS enabled
- Users can only access their own data
- Service role bypasses RLS for system operations

## External Integrations

### 1. AgentMail Integration
**Documentation**: [AGENTMAIL_SETUP.md](./guides/AGENTMAIL_SETUP.md)
- **Current Implementation**: Polling-based monitor script
- **API Endpoints Used**:
  - `/v0/inboxes/{inbox}/messages` - Fetch messages
  - `/v0/inboxes/{inbox}/threads/{thread}/attachments/{id}` - Fetch attachments
- **Authentication**: Bearer token (Authorization header)
- **Polling Interval**: 30 seconds
- **Issue**: Webhook API endpoints documented but non-functional
- **Status**: Awaiting response from AgentMail support

### 2. Mistral Integration
- **Models**: 
  - mistral-ocr-latest (OCR extraction)
  - mistral-small-latest (text processing)
  - pixtral-latest (vision processing)
- **Features**:
  - Premium OCR with 1000-page support
  - Bank detail extraction (account numbers, sort codes, SWIFT)
  - Invoice description generation
  - Cost-effective processing (~$0.001 per page)
- **Cost**: $1 per 1000 pages for OCR

### 3. Google Sheets Integration
- **Authentication**: Service Account JSON key
- **Permissions**: Sheet must be shared with service account
- **Operations**: Create sheets, add rows, format cells
- **Batch Updates**: Efficient bulk operations

### 4. Supabase Integration
- **Authentication**: JWT-based auth
- **Database**: PostgreSQL with RLS
- **Real-time**: Subscriptions (future)
- **Storage**: File uploads (future)

## Security Architecture

### Authentication & Authorization
- JWT tokens with expiration
- Refresh token rotation
- Role-based access control (future)
- Session management

### Data Security
- All API endpoints require authentication
- Row Level Security on database
- Environment variables for secrets
- HTTPS only in production

### Webhook Security
- HMAC signature verification
- Timestamp validation (planned)
- IP allowlisting (optional)

### Rate Limiting
- API endpoints: 100 requests/15 minutes
- Webhook endpoint: No limit (trusted source)
- Per-user quotas (planned)

## Deployment Architecture

### Development Setup
```bash
# Terminal 1: Backend server
node server.js
# Runs on port 3001

# Terminal 2: Frontend dev server  
npm run dev
# Runs on port 5177 (or next available)

# Terminal 3: Email monitor
node scripts/smart-email-monitor.js
# Polls AgentMail every 30 seconds
```

### Service Dependencies
- Backend must run on port 3001 (monitor expects this)
- Frontend can run on any port (5177 default)
- Monitor can run independently

### Production Options

#### Option 1: Unified Deployment (Vercel)
```
npm run build
vercel
- Single deployment
- Serverless functions for API
- Static hosting for frontend
```

#### Option 2: Separated Services
```
Frontend: Vercel/Netlify
- Static site hosting
- CDN distribution
- Environment variables

Backend: Railway/Render
- Node.js application
- Persistent connections
- Background jobs
```

### Environment Variables
**Required for Production**:
```
SUPABASE_URL              - Database URL
SUPABASE_ANON_KEY         - Public API key
SUPABASE_SERVICE_KEY      - Backend API key
MISTRAL_API_KEY           - AI processing
AGENTMAIL_API_KEY         - Email reception
AGENTMAIL_WEBHOOK_SECRET  - Security
GOOGLE_SERVICE_ACCOUNT    - Sheets access
JWT_SECRET                - Token signing
```

## Performance Considerations

### Frontend Optimization
- Code splitting with React.lazy
- Image optimization
- Tailwind CSS purging
- Vite build optimization

### Backend Optimization
- Async processing for emails
- Database connection pooling
- Caching strategies (planned)
- Queue system (future)

### Scalability
- Horizontal scaling ready
- Database indexes optimized
- Stateless architecture
- CDN for static assets

## Monitoring & Logging

### Current Implementation
- Console logging for debugging
- Error boundaries in React
- Try-catch blocks for async operations

### Future Enhancements
- Structured logging (Winston/Pino)
- Error tracking (Sentry)
- Performance monitoring (APM)
- Analytics dashboard

## Development Workflow

### Local Development
1. Clone repository
2. Install dependencies: `npm install`
3. Configure `.env` file
4. Run database migrations
5. Start dev server: `npm run dev`

### Testing
- Unit tests: `npm test` (to be implemented)
- Integration tests: API endpoint testing
- E2E tests: Cypress (planned)

### Code Quality
- ESLint configuration
- Prettier formatting
- Git hooks (planned)
- CI/CD pipeline (future)

## Known Issues & Troubleshooting

### 1. AgentMail Webhook Issue
**Problem**: Webhook endpoints return 404/Unauthorized
**Current Workaround**: Using polling monitor script
**Status**: Awaiting AgentMail support response

### 2. Dashboard Widget Stats (RESOLVED)
**Problem**: Dashboard widgets were showing 0 for all statistics
**Cause**: Stats endpoint wasn't handling nested data structure (extracted_data.data.vendor)
**Solution**: Updated `/api/invoices/stats` to handle both old and new data structures
**Status**: ✅ Fixed - widgets now display correct counts

### 3. Duplicate Processing
**Problem**: Monitor may process same email multiple times
**Solution**: Monitor maintains in-memory cache of processed IDs
**Note**: Cache resets on monitor restart

### 4. AI Credit Management
**Symptom**: "Your credit balance is too low"
**Solution**: Check Mistral API credit balance
**Note**: Mistral OCR is very cost-effective (~$0.001 per page)

## Performance Metrics

### Current Performance
- Email detection: 0-30 seconds (polling interval)
- PDF processing: 5-15 seconds per document
- Multi-invoice processing: 10-20 seconds
- **ZIP extraction: <1 second for most archives**
- **ZIP with multiple PDFs: 15-30 seconds total**
- Dashboard load: <1 second
- AI costs: $0.01-0.10 per email (depending on attachments)

## Future Architecture Plans

### Immediate Priorities
1. Fix AgentMail webhook integration (pending their fix)
2. ~~Resolve dashboard widget statistics issue~~ ✅ Completed
3. Implement persistent cache for processed emails
4. Add retry mechanism for failed processing

### Phase 2 Features
- Real-time updates via WebSockets
- Background job queue (Bull/BullMQ)
- Redis caching layer
- Multi-tenant architecture
- Automated testing suite

### Phase 3 Features
- Microservices architecture
- Kubernetes deployment
- GraphQL API layer
- Machine learning pipeline
- Advanced analytics dashboard

## Related Documentation
- [User Manual](./USER-MANUAL.md) - End-user documentation
- [README](../README.md) - Quick start guide
- [Activation Checklist](./guides/ACTIVATION_CHECKLIST.md) - Setup steps
- [AgentMail Setup](./guides/AGENTMAIL_SETUP.md) - Email configuration