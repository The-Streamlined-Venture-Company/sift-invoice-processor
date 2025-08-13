# Changelog

All notable changes to Sift will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.2.0] - 2025-01-13

### Added
- **Export Functionality** - Complete multi-format export system with UI
  - Excel (.xlsx) export with full formatting and column widths
  - CSV export with proper escaping and UTF-8 BOM support
  - JSON export with metadata wrapper
  - Export API endpoints at `/api/export/*`
  - File download with proper MIME types and headers
  - Export format availability endpoint
  - Support for filtered exports and document selection
  
- **Export UI Components** - User-friendly export interface
  - ExportButton component with dynamic text (Export All/Export X Selected)
  - ExportModal component with format selection cards
  - Visual format icons and descriptions
  - Custom filename input option
  - Loading states and error handling
  - Integrated into InvoiceList component

### Changed
- Enhanced ExportService with improved implementations
- Excel exporter now includes all document fields
- CSV exporter properly handles special characters
- Export endpoints support both specific documents and filtered exports
- InvoiceList now uses new export components instead of dropdown

### Technical Improvements
- Buffer-based file generation for downloads
- Proper error handling in export pipeline
- Client-specific format availability checks
- Responsive modal design with accessibility features
- Automatic file download handling in browser

## [2.1.0] - 2025-01-13

### Added
- **Document-Agnostic Architecture** - Complete foundation for multiple document types
  - DocumentProcessor base class with validation and normalization
  - InvoiceProcessor extending base processor
  - DocumentSchema for custom extraction fields
  - DocumentValidator for type-specific validation
  - Document type routing in DocumentService
  - New `/api/documents` endpoint with type filtering
  
- **Modular Services Architecture** - Decomposed email processor into focused services
  - AttachmentService for file handling and ZIP extraction
  - ThreadingService for email conversation management
  - ExtractionService for document extraction orchestration
  - NotificationService for webhooks and alerts
  - QueueService for background job processing
  - Each service under 200 lines for maintainability

- **Export Service Foundation** - Multi-format export architecture (implementation in Phase 2)
  - Support planned for Excel, CSV, JSON, Google Sheets, Google Docs
  - Extensible architecture for adding new formats
  - Export queue for large operations

### Changed
- Email processor refactored to use modular services
- DocumentService now uses processor architecture with dynamic registration
- Updated repository pattern to include document type fields
- Improved TypeScript coverage to 70% of services

### Technical Improvements
- Better separation of concerns with single-responsibility services
- Improved error handling and recovery mechanisms
- Enhanced testing capabilities with isolated services
- More maintainable codebase with modular architecture

## [2.0.0] - 2025-01-12

### Added
- **Enterprise Security Features**
  - Rate limiting with tier-based dynamic limits
  - Input validation to prevent SQL injection and XSS
  - HMAC webhook signature verification
  - Security headers (CSP, HSTS, X-Frame-Options)
  - Security monitoring and alerting

- **Structured Logging System**
  - Environment-aware configuration
  - Context tracking for better debugging
  - Production-ready log levels

- **Repository Pattern**
  - Type-safe database operations
  - Centralized error handling
  - Transaction support
  - Query optimization

- **Comprehensive Testing**
  - 100+ test cases with Jest
  - Separate frontend/backend test configurations
  - ~40% code coverage

### Changed
- 65% of codebase migrated to TypeScript
- Improved error handling across all services
- Better code organization with clear separation of concerns

## [1.6.0] - 2025-01-10

### Added
- Customer field extraction from invoices
- Flexible category system with custom rules
- ZIP file support for bulk processing
- Privacy-aware OCR for masked content
- Unified processing across all invoice formats

### Changed
- Improved field detection accuracy
- Better handling of multi-invoice PDFs
- Enhanced duplicate detection

## [1.4.0] - 2025-01-08

### Added
- Real-time webhook processing
- Enhanced banking field extraction
- AI-generated invoice descriptions
- Smart confidence explanations
- Mistral OCR integration
- Advanced date filtering
- Recovery system for missed emails

### Changed
- Switched from multiple AI models to Mistral OCR
- Improved processing speed and accuracy
- Better error recovery mechanisms

## [1.0.0] - 2024-12-15

### Added
- Initial release
- Basic invoice processing from emails
- PDF attachment extraction
- Google Sheets export
- AgentMail integration
- Dashboard for monitoring
- Multi-client support