# Sift Tasks for Daymark

Copy these tasks into your Daymark "Sift Tasks" project:

## 🎯 Phase 1: Make Sift Document-Type Agnostic (P0)

### Database & Schema Tasks
- [ ] Create database migration script for invoices → documents table
- [ ] Add document_type and document_schema fields
- [ ] Update all foreign key references in related tables
- [ ] Test migration with rollback capability

### Document Type System
- [ ] Create DocumentType enum (invoice, contract, receipt, form, report)
- [ ] Build DocumentProcessor base class
- [ ] Create InvoiceProcessor extending DocumentProcessor
- [ ] Build DocumentSchema for custom extraction fields
- [ ] Create DocumentValidator for type-specific validation

### Service Refactoring
- [ ] Rename invoiceProcessor.js to documentProcessor.js
- [ ] Update mistralOCRService to use document schemas
- [ ] Update database repository for generic documents
- [ ] Fix all import statements across codebase
- [ ] Update API endpoints to support document_type parameter

## 📤 Phase 2: Export Feature Implementation (P0)

### Basic Export Formats
- [ ] Install xlsx package for Excel export
- [ ] Implement Excel exporter with proper formatting
- [ ] Implement CSV exporter with escaping
- [ ] Implement JSON exporter with schema
- [ ] Create download endpoint for file exports

### Google Integration
- [ ] Set up Google Docs API credentials
- [ ] Implement Google Docs exporter
- [ ] Create Google Drive folder organization
- [ ] Test Google Sheets export (already exists)

### Accounting Integrations
- [ ] Research QuickBooks Online API
- [ ] Implement QuickBooks exporter
- [ ] Research and implement Xero integration
- [ ] Add FreshBooks support

### Export UI
- [ ] Create export button in invoice list
- [ ] Build export format selector modal
- [ ] Add export options (date range, filters)
- [ ] Create export history view
- [ ] Add progress indicators for exports

## 🔧 Phase 3: Email Processor Cleanup (P1)

### Split into Services
- [ ] Extract AttachmentService (handle downloads, ZIP extraction)
- [ ] Extract ThreadingService (email grouping logic)
- [ ] Extract ExtractionService (document processing orchestration)
- [ ] Extract NotificationService (webhooks and alerts)
- [ ] Extract QueueService (processing queue management)

### Integration
- [ ] Create service orchestrator
- [ ] Add health checks for each service
- [ ] Update all service imports
- [ ] Test end-to-end processing

## 📋 Quick Wins (Can do anytime)

### Documentation
- [ ] Update README with new export features
- [ ] Document new document type system
- [ ] Create API migration guide
- [ ] Add examples for each export format

### Testing
- [ ] Add tests for export service
- [ ] Test document type detection
- [ ] Add migration tests
- [ ] Create export format tests

### Performance
- [ ] Add caching for export templates
- [ ] Optimize document processing for different types
- [ ] Add batch export capability
- [ ] Implement export queue for large exports

---

## Priority Order:

### Week 1 (Start Immediately):
1. Database migration script
2. Document type system
3. Basic export formats (Excel, CSV, JSON)

### Week 2:
1. Service refactoring to support document types
2. Google integrations
3. Export UI components

### Week 3:
1. QuickBooks/Xero integration
2. Email processor decomposition
3. Testing and documentation

### Week 4:
1. Final testing
2. Production deployment
3. Monitor and fix any issues

---

## Success Criteria:
✅ Existing invoice processing still works perfectly
✅ Can easily add new document types
✅ 5+ export formats available
✅ Email processor under 200 lines per service
✅ All tests passing
✅ No performance degradation