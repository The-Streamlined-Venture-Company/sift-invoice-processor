# Sift Architecture Documentation

## Overview

Sift is a modern invoice processing system that automatically extracts data from PDF invoices sent via email. The system uses AI-powered OCR to process documents and provides a comprehensive dashboard for managing and tracking invoices.

## Technology Stack

### Frontend
- **React 18** with TypeScript/JavaScript hybrid
- **Vite** as the build tool and development server
- **Tailwind CSS** for styling
- **Lucide React** for icons
- **React Router** for navigation
- **date-fns** for date formatting

### Backend
- **Node.js** with Express
- **JavaScript** (ES6 modules)
- **Supabase** for PostgreSQL database
- **JWT** for authentication

### AI & Processing
- **Mistral AI** for OCR and invoice data extraction
- **AgentMail** for email reception and processing
- **Google Sheets API** for data export

## Project Structure

```
sift/
├── src/                    # Frontend source (React + TypeScript)
│   ├── components/        # React components (mixed .jsx/.tsx)
│   ├── pages/            # Page components (mostly .tsx)
│   ├── services/         # Backend services (JavaScript)
│   ├── api/             # API route handlers
│   ├── utils/           # Utility functions
│   └── types/           # TypeScript type definitions
├── scripts/              # Utility and testing scripts
├── public/              # Static assets
└── server.js            # Express server entry point
```

## Key Components

### Frontend Components (TypeScript)

- **Logs.tsx** - Main activity log displaying email threads and processing status
- **Dashboard.tsx** - Overview of invoice statistics and recent activity
- **InvoiceList.tsx** - Detailed invoice listing with filtering
- **Settings.tsx** - User and system configuration

### Backend Services (JavaScript)

- **emailProcessor.js** - Core email processing logic
- **mistralOCRService.js** - AI-powered OCR implementation
- **googleSheetsService.js** - Google Sheets integration
- **loggingService.js** - Event logging system

## Database Schema

### Main Tables

#### processed_emails
- `id` (UUID) - Primary key
- `client_id` - Reference to client
- `email_subject` - Full email subject (includes PDF filename for split emails)
- `thread_subject` - Base email thread subject (for grouping)
- `processing_status` - Status: processing, completed, failed
- `extracted_data` - JSON with invoice details
- `vendor`, `total`, `currency`, etc. - Extracted invoice fields
- `confidence_score` - AI confidence percentage

#### processing_logs
- `id` (UUID) - Primary key
- `email_id` - Reference to processed_email
- `event_type` - Type of processing event
- `message` - Event description
- `metadata` - Additional event data
- `created_at` - Timestamp

## Email Processing Flow

1. **Email Reception** - AgentMail receives emails at siftmail@agentmail.to
2. **Thread Subject Extraction** - Base subject extracted, removing PDF filenames
3. **PDF Processing** - Each PDF processed separately with Mistral OCR
4. **Data Storage** - Invoice data stored with thread grouping
5. **Duplicate Prevention** - Checks prevent reprocessing same PDFs
6. **Google Sheets Export** - High-confidence invoices exported automatically

## Authentication

- JWT-based authentication
- Tokens stored in localStorage
- Express middleware validates all API requests
- Automatic token refresh on API calls

## TypeScript Migration Status

### Completed
- All page components (Dashboard, Logs, Settings, etc.)
- Type definitions for core entities
- API client with proper typing

### Hybrid (TypeScript + JavaScript)
- Component files gradually migrating
- Services remain in JavaScript for stability
- API routes in JavaScript with JSDoc comments

## Development

### Setup
```bash
npm install
npm run dev          # Starts both frontend and backend
npm run dev:server   # Backend only
npm run dev:client   # Frontend only
```

### Environment Variables
Required in `.env`:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `MISTRAL_API_KEY`
- `JWT_SECRET`
- `AGENTMAIL_API_KEY`

## Key Features

### Email Thread Grouping
- Automatically groups multi-PDF emails into single threads
- Shows PDF count badges
- Deduplicates based on filename

### Missing Fields Detection
- Tracks missing invoice fields across PDFs
- Aggregates statistics for email threads
- Visual indicators for data quality

### Processing Timeline
- Detailed event log for each email
- Real-time status updates
- Error tracking and reporting

## Related Documentation

- [User Manual](./user-manual.md) - End-user guide
- [Email Processing Details](./email-processing.md) - Technical deep-dive
- [API Documentation](./api-docs.md) - API endpoints reference

## Performance Optimizations

- Batch processing for multi-PDF emails
- Duplicate detection prevents reprocessing
- Efficient thread grouping with database indexes
- Real-time updates with 3-second polling

## Security

- JWT tokens with expiration
- Client isolation in multi-tenant setup
- Secure credential storage
- SQL injection prevention with parameterized queries