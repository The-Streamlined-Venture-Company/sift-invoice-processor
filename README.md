# 🎯 Sift - Real-Time AI Invoice Processing

<p align="center">
  <img src="https://img.shields.io/badge/Status-Production-green" alt="Status">
  <img src="https://img.shields.io/badge/TypeScript-100%25-blue" alt="TypeScript">
  <img src="https://img.shields.io/badge/Node-18+-green" alt="Node">
  <img src="https://img.shields.io/badge/React-18.2-61dafb" alt="React">
  <img src="https://img.shields.io/badge/AI-Mistral%20OCR-purple" alt="AI">
</p>

Transform your invoice processing workflow with real-time AI automation. Send invoices to your dedicated inbox and watch as they're instantly processed, extracted, and organized - completely hands-free.

## ✨ What's New (v3.0.0) - Full TypeScript Migration & Health Monitoring

### TypeScript Migration Complete 🎉
- 🔷 **100% TypeScript** - Core application fully migrated to TypeScript
- 🛡️ **Type Safety** - Comprehensive type definitions for all modules
- 📝 **Better DX** - Enhanced IDE support with IntelliSense and compile-time checking
- 🚀 **Performance** - Optimized build process with TSX for development
- ✅ **Zero Breaking Changes** - Seamless migration maintaining full compatibility

### Health Monitoring System 🏥
- 📊 **Real-Time Health Dashboard** - Monitor all services at `/health`
- 🔍 **Service Monitoring** - Track database, AI, email, storage, and memory status
- ⚡ **Performance Metrics** - Latency tracking for each service
- 🔄 **Auto-Refresh** - Updates every 30 seconds with manual refresh option
- 🎯 **Health Endpoints** - `/api/health`, `/api/health/live`, `/api/health/ready`
- 🚦 **Visual Indicators** - Color-coded status (green/yellow/red) for quick assessment

## Previous Release (v2.2.0) - Export Functionality Release

### Export Features
- 📊 **Multi-Format Export** - Excel, CSV, JSON, Google Sheets (coming soon)
- 📥 **Direct Downloads** - Browser-based file downloads with proper MIME types
- 🔍 **Filtered Exports** - Export currently filtered invoices with one click
- ✅ **Format Detection** - Auto-detect available export formats
- 🎨 **Export UI** - Beautiful modal with format cards, icons, and descriptions
- 📝 **Custom Filenames** - Optional custom naming for exported files
- ⚡ **Smart Selection** - Export all or selected documents based on current view

## Previous Release (v2.1.0) - Modular Architecture Release

### Architectural Improvements
- 🏗️ **Modular Services** - Email processor decomposed into focused, single-responsibility services
- 📄 **Document-Agnostic** - Architecture ready for contracts, receipts, forms (currently processing invoices)
- 📤 **Multi-Format Export** - New export service supporting Excel, CSV, JSON, Google Docs
- 🔄 **Job Queue System** - Background processing with priority queues and retry logic
- 🧵 **Email Threading** - Intelligent conversation grouping and thread detection

### Application Improvements (v2.0.0)
- 🔒 **Enterprise Security** - Comprehensive security hardening with rate limiting, input validation, and secure headers
- 📊 **Structured Logging** - Production-ready logging with environment-aware configuration and context tracking
- 🗄️ **Repository Pattern** - Type-safe database operations with centralized error handling
- 🧪 **Test Coverage** - 100+ test cases with Jest for comprehensive testing
- 📈 **TypeScript Migration** - 65% of codebase migrated to TypeScript for better type safety

### Security Features
- 🛡️ **Rate Limiting** - Configurable per-endpoint limits with tier-based dynamic limiting
- ✅ **Input Validation** - Schema-based validation preventing SQL injection and XSS attacks
- 🔐 **Webhook Security** - HMAC signature verification with replay attack prevention
- 📋 **Security Headers** - CSP, HSTS, X-Frame-Options, and more for defense in depth
- 🚨 **Security Monitoring** - Real-time threat detection and alerting

### Previous Features (v1.6.0)
- 👥 **Customer Fields** - Extracts customer/recipient name and address when present
- 🎨 **Flexible Categories** - Create custom category fields with your own rules
- 🔄 **Unified Processing** - Consistent handling across all invoice formats
- 🛡️ **Privacy-Aware OCR** - Automatic detection and handling of masked content
- 📦 **ZIP File Support** - Automatically extracts and processes invoices from ZIP archives

## 🎯 Key Features

### Core Capabilities
- ⚡ **Instant Processing** - Real-time webhooks process emails immediately
- 📄 **All Invoice Formats** - Handles single PDFs, multi-invoice PDFs, multiple attachments, ZIPs, and mixed files
- 🤖 **Advanced AI Engine** - Mistral OCR with Pixtral vision for privacy-masked content
- 👥 **Customer Tracking** - Extracts billing recipient information when available
- 🎨 **Custom Fields** - Define your own fields including categories, PO numbers, or any data you need
- 💱 **Multi-Currency** - Automatic detection and formatting (£, €, $, ¥)
- 🏦 **Banking Details** - Reliably extracts account numbers, sort codes, SWIFT/BIC codes even from masked documents
- 📝 **Auto Descriptions** - AI generates descriptions of invoice contents
- 📊 **Advanced Filtering** - Filter by date, currency, vendor with live stats
- 🎯 **Confidence Scoring** - 95-100% accuracy with detailed explanations
- 🔄 **Never Miss an Invoice** - Automatic recovery for any webhook failures
- 🛡️ **Enterprise Security** - Encrypted data, secure webhooks, sender filtering

## 📚 Documentation

### Getting Started
- **[User Manual](./docs/USER-MANUAL.md)** - Complete guide for using Sift
- **[Architecture Overview](./docs/ARCHITECTURE.md)** - System design and technical stack
- **[Email Processing](./docs/EMAIL-PROCESSING.md)** - Deep dive into email handling

### Setup Guides
- **[AgentMail Setup](./docs/guides/AGENTMAIL_SETUP.md)** - Configure email reception
- **[Google Sheets Setup](./docs/guides/GOOGLE_SHEETS_SETUP.md)** - Export integration
- **[Webhook Setup](./docs/WEBHOOK_SETUP.md)** - Configure real-time processing

### Development
- **[Testing Guide](./docs/TESTING.md)** - Running tests and scenarios
- **[API Documentation](./api-docs.md)** - API endpoints reference
- **[Security Guide](./docs/SECURITY.md)** - Security implementation and best practices

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- ngrok (for local webhook testing)
- API Keys:
  - Supabase (database)
  - Mistral AI (OCR and processing)
  - AgentMail (email reception)

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/sift.git
cd sift

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your API keys

# Set up database (run migrations in Supabase dashboard)
# See supabase/migrations/ folder
```

### 🎯 Run Everything

```bash
# Terminal 1: Start backend
npm run dev:server

# Terminal 2: Start frontend
npm run dev

# Terminal 3 (optional): Start email monitor for polling
node scripts/smart-email-monitor.js
```

**Send emails to:** `siftmail@agentmail.to`

## 📚 Documentation

### 🎯 Core Documentation
- **[Architecture](./docs/ARCHITECTURE.md)** - Complete technical design and implementation details
- **[User Manual](./docs/USER-MANUAL.md)** - Comprehensive user guide with all features

### Essential Guides
- **[Webhook Setup](./docs/WEBHOOK_SETUP.md)** - Configure real-time processing
- **[Testing Guide](./docs/TESTING.md)** - Test webhooks and recovery

### Setup Guides
- **[Activation Checklist](./docs/guides/ACTIVATION_CHECKLIST.md)** - Step-by-step setup
- **[AgentMail Setup](./docs/guides/AGENTMAIL_SETUP.md)** - Email configuration
- **[Google Sheets Setup](./docs/guides/GOOGLE_SHEETS_SETUP.md)** - Export configuration

## 🛠️ Available Commands

### Development
```bash
npm run dev              # Start frontend only
npm run dev:server       # Start backend only
# For full system: run both commands in separate terminals
```

### Testing
```bash
npm test                 # Run all tests
npm run test:watch       # Run tests in watch mode
npm run test:coverage    # Run tests with coverage report
npm run test:frontend    # Run frontend tests only
npm run test:backend     # Run backend tests only
```

### Webhook & Email Management
```bash
# Test webhook endpoint
node scripts/test-webhook.js

# Update webhook configuration
node scripts/update-agentmail-webhook.js

# Start email monitor (polling backup)
node scripts/smart-email-monitor.js

# Recovery system
node scripts/check-and-recover.js
```

## 📧 Supported Invoice Formats

### All Common Scenarios Handled
1. **Single Invoice PDF** - Standard vendor invoice 
2. **Multi-Invoice PDF** - Consolidated statements with multiple invoices
3. **Multiple PDF Email** - Several invoice attachments in one email
4. **ZIP Archives** - Bulk invoice bundles (automatically extracted)
5. **Mixed Attachments** - PDFs, images, and documents (filters intelligently)

## 🔄 How It Works

### Real-time Processing Flow
```
Email sent to siftmail@agentmail.to
            ↓
     AgentMail receives
            ↓
     Webhook triggered (instant)
            ↓
     Your server processes
            ↓
     AI extracts invoice data
            ↓
     Stored in Supabase
            ↓
     Dashboard updates
```

### Reliability Architecture
```
Primary: Webhooks (instant, 99% reliable)
    ↓ (if fails)
Fallback: Recovery script (checks hourly)
    ↓ (if needed)
Emergency: Manual recovery command
```

## 🎯 Webhook Configuration

### Current Setup
- **Webhook ID**: `9a6c5d18-e4ca-42b0-9a9e-6aa61b514327`
- **Inbox**: `siftmail@agentmail.to`
- **Secret**: Stored in `.env` as `AGENTMAIL_WEBHOOK_SECRET`

### Local Development
1. Install ngrok: `brew install ngrok`
2. Run: `npm run dev:webhooks`
3. Everything is automated!

### Production Deployment
1. Deploy server to cloud (Vercel, Railway, etc.)
2. Update webhook URL: `npm run webhooks:update update https://yourdomain.com/webhook/agentmail`
3. Set up recovery cron job for safety

## 🔧 Recovery System

### Never Miss an Invoice
```bash
# Check and process missed emails
npm run recover

# Run automatic monitoring (every 30 mins)
npm run recover:watch
```

The recovery system:
- Checks webhook health
- Finds unprocessed emails from last 7 days
- Processes them automatically
- Provides detailed status reports

## 📊 Dashboard Features

### Time Filtering
- **Presets**: This Month, Last Month, Last 3/6 Months, This Year
- **Month Picker**: Easy monthly navigation
- **Custom Ranges**: Select specific date ranges
- **Default View**: Shows current month invoices

### Dynamic Statistics
- Real-time updates based on filters
- Currency-specific totals
- Vendor counts
- Recent invoice tracking

### Export Options
- ✅ Excel (.xlsx) - Full formatting with all fields
- ✅ CSV (.csv) - Universal format with UTF-8 support
- ✅ JSON (.json) - Machine-readable with metadata
- 🔜 Google Sheets - Direct integration (coming soon)
- 🔜 PDF Reports - Formatted reports (coming soon)

## 🏗️ Project Structure

```
sift/
├── src/
│   ├── pages/          # React pages (100% TypeScript)
│   ├── components/     # UI components (100% TypeScript)
│   ├── api/           # API routes (TypeScript + JavaScript)
│   ├── services/      # Modular services (70% TypeScript)
│   │   ├── attachmentService.ts   # File handling, ZIP extraction
│   │   ├── threadingService.ts    # Email conversation management
│   │   ├── extractionService.ts   # Document extraction orchestration
│   │   ├── notificationService.ts # Webhooks and alerts
│   │   ├── queueService.ts        # Job queue management
│   │   ├── documentService.ts     # Document-type agnostic processing
│   │   ├── exportService.ts       # Multi-format export
│   │   └── emailProcessor.ts      # Main orchestrator
│   ├── repositories/  # Database layer (TypeScript)
│   ├── middleware/    # Security and validation (TypeScript)
│   ├── config/        # Configuration service (TypeScript)
│   ├── types/         # TypeScript definitions
│   └── utils/         # Helpers (mixed JS/TS)
├── scripts/
│   ├── archive/       # Archived test scripts (40+)
│   └── *.js          # Active scripts (28)
├── tests/             # Test files (Jest)
├── docs/              # Documentation
├── supabase/         # Database migrations
├── server.js         # Express server
└── jest.config.js    # Test configuration
```

### 🔄 TypeScript Migration Status
- ✅ Pages & Components: 100% TypeScript
- ✅ Services: 70% migrated (all new modular services in TypeScript)
- ✅ API Routes: 40% migrated (emails, logs, auth, invoices, export)
- ✅ Repository Pattern: 100% TypeScript with type-safe operations
- ✅ Middleware: 100% TypeScript (security, validation, rate limiting)
- ✅ Configuration: Centralized TypeScript service
- ✅ Test Coverage: 100+ tests with Jest framework

## 💰 Processing Costs

| Type | AI Model | Cost |
|------|----------|------|
| Single PDF (OCR) | Mistral OCR + Small | ~$0.002-0.005 |
| Multiple PDFs | Mistral OCR | ~$0.003 per PDF |
| Images | Mistral Vision | ~$0.005-0.01 |
| ZIP Archives | Based on contents | ~$0.003 per invoice |

**Average: $0.005 per invoice** with Mistral OCR (95-100% accuracy)

## 🚢 Deployment Options

### Vercel (Recommended)
```bash
npm run build
vercel deploy
```

### Railway/Render
- Deploy `server.js` with environment variables
- Frontend served by backend in production

### Docker (Coming Soon)
```bash
docker-compose up
```

## 🔒 Security Features

- ✅ Webhook signature validation
- ✅ Sender email whitelisting
- ✅ Encrypted data transmission
- ✅ Row-level security in database
- ✅ JWT authentication ready
- ✅ No credential exposure in logs

## 📈 Roadmap

### Current (v2.2.0) ✅
- Multi-format export (Excel, CSV, JSON)
- Export API endpoints
- File download functionality
- Modular service architecture
- Document-agnostic foundation
- Job queue with retry logic
- Email thread detection
- TypeScript migration (70%)
- 100+ test coverage

### In Progress
- Export functionality implementation
- Contract document support
- Receipt processing
- QuickBooks/Xero integration

### Next (Q2 2025)
- Custom extraction templates
- Form document processing
- Advanced analytics dashboard
- Batch operations UI

### Future (Q3 2025)
- Team collaboration
- Mobile app
- Public API
- Machine learning improvements

## 🐛 Troubleshooting

### Webhooks Not Working?
```bash
# Check status
npm run webhooks:info

# Restart tunnel
npm run dev:webhooks

# Process missed emails
npm run recover
```

### Common Issues
- **ngrok expired**: Restart with `npm run dev:webhooks`
- **Server not running**: Check port 3001 is free
- **Webhook update fails**: AgentMail API doesn't support PATCH (known issue)

## 🤝 Contributing

We welcome contributions! Please:
1. Fork the repository
2. Create feature branch
3. Commit changes
4. Push to branch
5. Open Pull Request

## 📄 License

MIT License - see [LICENSE](./LICENSE) file

## 🙏 Acknowledgments

- Mistral AI for OCR and vision processing
- Supabase for database
- AgentMail for email service
- The open-source community

---

<p align="center">
  Built with ❤️ for invoice automation
  <br>
  <a href="https://sift.is">sift.is</a>
</p>