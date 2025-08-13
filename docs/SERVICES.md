# Modular Services Architecture

## Overview

Sift's email processing has been refactored into a modular, service-oriented architecture. Each service handles a specific responsibility, making the system more maintainable, testable, and scalable.

## Core Services

### 1. Email Processor (`emailProcessor.ts`)
**Role**: Main orchestrator that coordinates all other services

**Responsibilities**:
- Entry point for email processing
- Client identification
- Service coordination
- Error handling and recovery

**Key Methods**:
- `processIncomingEmail()` - Main processing pipeline
- `processEmailAsync()` - Queue-based async processing
- `reprocessEmail()` - Failed email recovery

### 2. Attachment Service (`attachmentService.ts`)
**Role**: Handles all file attachment operations

**Responsibilities**:
- Download attachments from email providers
- Extract files from ZIP archives
- Detect file types and MIME types
- Validate attachment safety
- Buffer management

**Key Features**:
- Automatic ZIP extraction
- File type filtering
- Size limit enforcement
- Dangerous file detection

### 3. Threading Service (`threadingService.ts`)
**Role**: Manages email conversation threads

**Responsibilities**:
- Thread identification using headers
- Subject-based thread grouping
- Thread merging when duplicates found
- Conversation history tracking

**Key Features**:
- Reference header parsing
- Subject normalization (removes Re:, Fwd:)
- Time-window based grouping
- Participant tracking

### 4. Extraction Service (`extractionService.ts`)
**Role**: Orchestrates document data extraction

**Responsibilities**:
- Document extraction from attachments
- Parallel processing management
- Confidence scoring
- Result validation and enhancement

**Key Features**:
- Batch processing with concurrency limits
- Confidence-based filtering
- Currency extraction
- Date normalization

### 5. Notification Service (`notificationService.ts`)
**Role**: Handles all external notifications

**Responsibilities**:
- Webhook delivery with retries
- HMAC signature generation
- Email notifications
- Batch notification processing

**Key Features**:
- Exponential backoff retry logic
- Webhook signature verification
- Event-specific payload formatting
- Notification history tracking

### 6. Queue Service (`queueService.ts`)
**Role**: Manages background job processing

**Responsibilities**:
- Job queue management
- Priority-based processing
- Retry logic implementation
- Stale job detection

**Key Features**:
- Multiple queue types (email, export, webhook)
- Configurable concurrency
- Job status tracking
- Event emission for monitoring

### 7. Document Service (`documentService.ts`)
**Role**: Document-type agnostic processing

**Responsibilities**:
- Document type detection
- Routing to specific processors
- Schema management
- UI configuration

**Supported Types** (planned):
- Invoice (current)
- Contract (future)
- Receipt (future)
- Form (future)
- Statement (future)

### 8. Export Service (`exportService.ts`)
**Role**: Multi-format data export

**Responsibilities**:
- Format conversion
- File generation
- Template management
- Export queuing

**Supported Formats**:
- Excel (.xlsx)
- CSV
- JSON
- Google Sheets
- Google Docs
- QuickBooks (planned)
- Xero (planned)

## Service Interaction Flow

```
Email Received
      ↓
EmailProcessor (orchestrator)
      ↓
      ├─→ ThreadingService (identify thread)
      ├─→ AttachmentService (process files)
      ├─→ ExtractionService (extract data)
      │         ↓
      │   DocumentService (type-specific processing)
      ├─→ NotificationService (send webhooks)
      └─→ QueueService (background tasks)
```

## Benefits of Modular Architecture

### 1. **Maintainability**
- Each service is under 200 lines
- Single responsibility principle
- Clear interfaces between services

### 2. **Testability**
- Services can be tested in isolation
- Mock dependencies easily
- Unit tests per service

### 3. **Scalability**
- Services can be scaled independently
- Queue-based processing for heavy loads
- Parallel processing capabilities

### 4. **Reliability**
- Isolated failure domains
- Retry logic per service
- Recovery mechanisms

### 5. **Extensibility**
- Easy to add new document types
- New export formats without touching core
- Additional notification channels

## Configuration

Each service can be configured through environment variables:

```env
# Queue Service
QUEUE_CONCURRENCY=3
QUEUE_POLL_INTERVAL=1000
QUEUE_MAX_RETRIES=3

# Notification Service
WEBHOOK_TIMEOUT=10000
WEBHOOK_MAX_RETRIES=3

# Extraction Service
MIN_CONFIDENCE=70
MAX_PARALLEL_EXTRACTIONS=3

# Attachment Service
MAX_ATTACHMENT_SIZE=26214400  # 25MB
```

## Error Handling

Each service implements:
- Structured error logging
- Graceful degradation
- Recovery mechanisms
- Error propagation to orchestrator

## Monitoring

Services emit events for monitoring:
- Job status changes
- Processing metrics
- Error rates
- Performance metrics

## Future Enhancements

1. **Service Mesh** - Deploy services independently
2. **Message Queue** - Replace in-memory queue with Redis/RabbitMQ
3. **Microservices** - Break into separate deployable units
4. **Service Discovery** - Dynamic service registration
5. **Circuit Breakers** - Prevent cascade failures