# 🏗️ Sift Architecture Documentation

## Table of Contents
1. [System Overview](#system-overview)
2. [Technology Stack](#technology-stack)
3. [Project Structure](#project-structure)
4. [Core Components](#core-components)
5. [Data Flow](#data-flow)
6. [API Endpoints](#api-endpoints)
7. [Database Schema](#database-schema)
8. [External Integrations](#external-integrations)
9. [Security Architecture](#security-architecture)
10. [Deployment Architecture](#deployment-architecture)

## System Overview

Sift is an AI-powered invoice processing platform that automatically extracts structured data from forwarded emails and populates Google Sheets.

```mermaid
graph TD
    A[Email Sender] -->|Forwards Invoice| B[sift@agentmail.to]
    B -->|Webhook| C[Sift Backend]
    C -->|Extract| D[OpenAI GPT-4]
    C -->|Store| E[Supabase DB]
    C -->|Export| F[Google Sheets]
    G[User Dashboard] -->|Monitor| E
```

## Technology Stack

### Frontend
- **Framework**: React 18.2 with Vite 7.1
- **Routing**: React Router v6
- **Styling**: Tailwind CSS 3.4
- **Icons**: Lucide React
- **State Management**: React Hooks + Context
- **Date Handling**: date-fns

### Backend
- **Runtime**: Node.js with ES Modules
- **Framework**: Express.js 4.18
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth (JWT-based)
- **AI Processing**: OpenAI GPT-4 API
- **Email Reception**: AgentMail Webhooks
- **File Processing**: Multer, pdf-parse
- **Security**: Helmet, CORS, rate-limiting

### Infrastructure
- **Development**: Vite dev server with proxy
- **Database**: Supabase hosted PostgreSQL
- **File Storage**: Supabase Storage (planned)
- **Deployment**: Vercel/Railway/Render ready

## Project Structure

```
sift/
├── src/                        # Application source code
│   ├── api/                    # Backend API routes
│   │   ├── auth.js            # Authentication endpoints
│   │   ├── clients.js         # Client management
│   │   └── webhook.js         # AgentMail webhook handler
│   ├── services/              # Business logic services
│   │   ├── openaiService.js   # AI extraction service
│   │   ├── emailProcessor.js  # Email processing pipeline
│   │   └── googleSheetsService.js # Sheets integration
│   ├── middleware/            # Express middleware
│   │   ├── auth.js           # JWT authentication
│   │   └── webhookAuth.js    # Webhook signature verification
│   ├── utils/                 # Utility functions
│   │   ├── api.js            # Frontend API client
│   │   ├── supabaseClient.js # Frontend Supabase client
│   │   └── supabaseServer.js # Backend Supabase client
│   ├── pages/                 # React page components
│   │   ├── Dashboard.jsx     # Main dashboard
│   │   ├── Login.jsx         # Authentication pages
│   │   └── AIConfig.jsx      # Configuration pages
│   └── components/            # Reusable React components
│       ├── Layout.jsx        # App layout wrapper
│       └── EmailFeed.jsx     # Email list component
├── scripts/                   # Utility scripts
│   ├── test-openai.js        # OpenAI connection test
│   └── init-db.js            # Database initialization
├── server.js                  # Express server entry point
├── vite.config.js            # Vite configuration
├── tailwind.config.js        # Tailwind CSS config
├── package.json              # Dependencies & scripts
└── .env                      # Environment variables
```

## Core Components

### 1. Email Reception Pipeline
**File**: `src/api/webhook.js`
- Receives POST requests from AgentMail
- Validates webhook signatures
- Extracts email metadata and attachments
- Triggers async processing

### 2. AI Extraction Service
**File**: `src/services/openaiService.js`
- Connects to OpenAI GPT-4 API
- Extracts structured invoice data
- Implements fallback to GPT-3.5
- Calculates confidence scores

### 3. Email Processor
**File**: `src/services/emailProcessor.js`
- Orchestrates the processing pipeline
- Handles PDF extraction
- Manages async processing
- Updates database records

### 4. Authentication System
**Files**: `src/middleware/auth.js`, `src/api/auth.js`
- JWT-based authentication
- Supabase Auth integration
- Session management
- Protected route handling

### 5. Dashboard Interface
**File**: `src/pages/Dashboard.jsx`
- Real-time email feed
- Processing statistics
- Mock data for testing
- Responsive design

## Data Flow

### Invoice Processing Flow
1. **Email Reception**
   - Email forwarded to `sift@agentmail.to`
   - AgentMail sends webhook to `/webhook/agentmail`
   - Webhook handler validates signature

2. **Data Extraction**
   - Email content and attachments extracted
   - PDF documents parsed for text
   - Text sent to OpenAI GPT-4
   - Structured JSON returned

3. **Data Storage**
   - Extracted data saved to `processed_emails` table
   - Client record updated with stats
   - Confidence score recorded

4. **Sheet Export**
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

### Authentication
```
POST   /api/auth/register     - Create new account
POST   /api/auth/login        - User login
POST   /api/auth/logout       - End session
GET    /api/auth/session      - Get current user
```

### Client Management
```
GET    /api/clients/me        - Get client profile
PUT    /api/clients/me        - Update profile
GET    /api/clients/emails    - List processed emails
POST   /api/clients/emails/:id/reprocess - Retry extraction
```

### AI Configuration
```
GET    /api/clients/ai-settings     - Get AI config
PUT    /api/clients/ai-settings     - Update AI config
```

### Webhooks
```
POST   /webhook/agentmail     - Receive emails (external)
```

## Database Schema

### Tables

#### `clients`
```sql
- id (UUID, PK)           - User ID from auth
- email (TEXT)            - User email
- name (TEXT)             - Display name
- agentmail_inbox (TEXT)  - Unique inbox address
- google_sheet_id (TEXT)  - Target spreadsheet
- ai_settings (JSONB)     - AI configuration
- sheet_settings (JSONB)  - Sheet preferences
- created_at (TIMESTAMP)
```

#### `processed_emails`
```sql
- id (UUID, PK)           - Email record ID
- client_id (UUID, FK)    - Owner client
- email_subject (TEXT)    - Original subject
- email_from (TEXT)       - Sender address
- extracted_data (JSONB)  - AI-extracted data
- processing_status (TEXT) - pending/processing/completed/failed
- confidence_score (INT)  - Extraction confidence
- created_at (TIMESTAMP)
```

#### `ai_configs`
```sql
- id (UUID, PK)
- client_id (UUID, FK)
- model (TEXT)            - GPT model selection
- temperature (DECIMAL)   - AI randomness
- extraction_mode (TEXT)  - Processing mode
- confidence_threshold (INT)
- custom_prompts (JSONB)
```

### Row Level Security (RLS)
- All tables have RLS enabled
- Users can only access their own data
- Service role bypasses RLS for system operations

## External Integrations

### 1. AgentMail Integration
**Documentation**: [AGENTMAIL_SETUP.md](./guides/AGENTMAIL_SETUP.md)
- Webhook endpoint: `/webhook/agentmail`
- Signature verification for security
- Multipart form data handling
- Async processing queue

### 2. OpenAI Integration
- **Models**: GPT-4 Turbo (primary), GPT-3.5 Turbo (fallback)
- **Features**: JSON mode, vision capabilities (future)
- **Rate Limiting**: Built-in retry logic
- **Token Tracking**: Usage monitoring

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

### Development
```
npm run dev
- Vite dev server on port 5174
- Express API on port 3001
- Proxy configuration for API calls
- Hot module replacement
```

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
OPENAI_API_KEY            - AI processing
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

## Future Architecture Plans

### Phase 2 Features
- Real-time updates via WebSockets
- Background job queue (Bull/BullMQ)
- Redis caching layer
- Multi-tenant architecture

### Phase 3 Features
- Microservices architecture
- Kubernetes deployment
- GraphQL API layer
- Machine learning pipeline

## Related Documentation
- [User Manual](./USER-MANUAL.md) - End-user documentation
- [README](../README.md) - Quick start guide
- [Activation Checklist](./guides/ACTIVATION_CHECKLIST.md) - Setup steps
- [AgentMail Setup](./guides/AGENTMAIL_SETUP.md) - Email configuration