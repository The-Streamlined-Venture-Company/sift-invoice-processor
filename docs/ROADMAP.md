# Sift Development Roadmap

## Overview
Transform Sift from an invoice-only processor to a universal document processing platform that can handle any document type (contracts, receipts, forms, reports, etc.) while maintaining the current invoice-focused frontend.

---

## Phase 1: Document-Type Agnostic Backend (2-3 weeks)

### Goal
Refactor backend to support any document type while keeping frontend invoice-focused

### 1.1 Database Schema Updates
- [ ] Rename `invoices` table to `documents`
- [ ] Add `document_type` field (invoice, contract, receipt, form, etc.)
- [ ] Add `document_schema` field for custom extraction schemas
- [ ] Create migration script to preserve existing data
- [ ] Update all foreign key references

### 1.2 Create Document Type System
- [ ] Create `DocumentType` enum with extensible types
- [ ] Create `DocumentProcessor` base class
- [ ] Create `InvoiceProcessor` extending `DocumentProcessor`
- [ ] Create `DocumentSchema` for defining extraction fields per type
- [ ] Create `DocumentValidator` for type-specific validation

### 1.3 Refactor Core Services
- [ ] Rename `invoiceProcessor.js` to `documentProcessor.js`
- [ ] Make processing logic document-type aware
- [ ] Update `mistralOCRService` to use document schemas
- [ ] Update repository pattern to use generic documents
- [ ] Update all imports and references

### 1.4 API Updates
- [ ] Update endpoints from `/invoices` to `/documents`
- [ ] Add `document_type` parameter to all relevant endpoints
- [ ] Create backwards-compatible aliases for existing endpoints
- [ ] Update validation schemas for document types

### 1.5 Configuration System
- [ ] Create document type configuration files
- [ ] Define extraction schemas per document type
- [ ] Create UI for managing document types (admin only)
- [ ] Store client-specific document preferences

---

## Phase 2: Export Feature Implementation (1-2 weeks)

### Goal
Implement comprehensive export functionality for all supported formats

### 2.1 Core Export Formats
- [ ] Install required dependencies (`xlsx`, `pdf-lib`, etc.)
- [ ] Implement Excel exporter with formatting
- [ ] Implement CSV exporter with proper escaping
- [ ] Implement JSON exporter with schema
- [ ] Implement PDF report generator

### 2.2 Cloud Service Integrations
- [ ] Google Docs API integration
- [ ] Google Drive folder organization
- [ ] OneDrive/SharePoint integration
- [ ] Dropbox integration
- [ ] Box.com integration

### 2.3 Accounting Software Integrations
- [ ] QuickBooks Online API integration
- [ ] Xero API integration
- [ ] FreshBooks integration
- [ ] Wave Accounting integration
- [ ] Sage integration

### 2.4 Export UI Components
- [ ] Create export modal/drawer component
- [ ] Add format selection dropdown
- [ ] Add export options (date range, filters)
- [ ] Create export history view
- [ ] Add bulk export capabilities

### 2.5 Export Automation
- [ ] Schedule automatic exports (daily/weekly/monthly)
- [ ] Create export rules based on conditions
- [ ] Email export notifications
- [ ] Webhook notifications for exports

---

## Phase 3: Email Processor Decomposition (1 week)

### Goal
Break down the monolithic email processor into focused microservices

### 3.1 Service Separation
- [ ] Create `AttachmentService` (240 lines)
  - Download attachments
  - File type detection
  - ZIP extraction
  - File validation

- [ ] Create `ThreadingService` (150 lines)
  - Thread grouping logic
  - Subject extraction
  - Conversation tracking
  - Duplicate detection

- [ ] Create `ExtractionService` (200 lines)
  - Document type detection
  - Field extraction orchestration
  - Confidence scoring
  - Data validation

- [ ] Create `NotificationService` (150 lines)
  - Webhook notifications
  - Email notifications
  - Status updates
  - Error alerts

- [ ] Create `QueueService` (180 lines)
  - Processing queue management
  - Retry logic
  - Priority handling
  - Rate limiting

### 3.2 Service Integration
- [ ] Create service orchestrator
- [ ] Implement inter-service communication
- [ ] Add service health checks
- [ ] Create service documentation

---

## Phase 4: Frontend Document Type Support (2-3 weeks)

### Goal
Update frontend to support multiple document types

### 4.1 UI Components
- [ ] Create document type selector
- [ ] Update dashboard to show all document types
- [ ] Create type-specific detail views
- [ ] Add document type filters

### 4.2 Document Type Templates
- [ ] Invoice view (existing)
- [ ] Contract view (new)
- [ ] Receipt view (new)
- [ ] Form view (new)
- [ ] Generic document view (new)

### 4.3 Field Mapping UI
- [ ] Create field configuration interface
- [ ] Allow custom field creation per type
- [ ] Visual field mapper
- [ ] Extraction preview

---

## Phase 5: Advanced Features (Future)

### 5.1 Machine Learning
- [ ] Train custom models per document type
- [ ] Improve extraction accuracy over time
- [ ] Auto-categorization
- [ ] Anomaly detection

### 5.2 Workflow Automation
- [ ] Create approval workflows
- [ ] Multi-step processing pipelines
- [ ] Conditional routing
- [ ] Integration with Zapier/Make

### 5.3 Analytics & Reporting
- [ ] Document processing analytics
- [ ] Extraction accuracy metrics
- [ ] Cost analysis reports
- [ ] Trend analysis

---

## Implementation Order

### Week 1-2: Foundation
1. Database schema updates
2. Document type system
3. Core service refactoring

### Week 3: Export Features
1. Basic export formats (Excel, CSV, JSON)
2. Export API endpoints
3. Basic UI for exports

### Week 4: Integration & Testing
1. Cloud service integrations
2. Accounting software integrations
3. Comprehensive testing

### Week 5: Polish & Deploy
1. Email processor decomposition
2. Documentation updates
3. Production deployment

---

## Success Metrics

- ✅ All existing invoice functionality preserved
- ✅ Support for 5+ document types
- ✅ 5+ export format options
- ✅ 3+ accounting integrations
- ✅ Email processor under 200 lines per service
- ✅ 80%+ test coverage maintained
- ✅ No performance degradation

---

## Risks & Mitigations

### Risk 1: Breaking Existing Functionality
**Mitigation:** Create comprehensive test suite before refactoring, use feature flags

### Risk 2: Database Migration Issues
**Mitigation:** Create rollback scripts, test on staging first

### Risk 3: API Breaking Changes
**Mitigation:** Version APIs, maintain backwards compatibility

### Risk 4: Integration Complexity
**Mitigation:** Start with simple integrations, add complex ones later

---

## Notes

- Keep frontend invoice-focused initially
- All document types use same processing pipeline
- Export service is document-type agnostic
- Each phase can be deployed independently
- Maintain backwards compatibility throughout