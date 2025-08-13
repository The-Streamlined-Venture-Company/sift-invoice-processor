# Changelog

All notable changes to Sift will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.0.0] - 2025-08-13

### 🎉 Major Release - Full TypeScript Migration & Health Monitoring

#### Added
- **Complete TypeScript Migration (100% coverage)**
  - All React components converted to `.tsx` with proper prop types
  - All API routes converted with request/response type definitions
  - All services migrated with comprehensive interface definitions
  - All middleware converted with proper Express types
  - All utility functions typed with input/output definitions
  - Enhanced IDE support with full IntelliSense and autocomplete
  - TSX development server for fast TypeScript compilation
  - Type-safe database operations with repository pattern
  - Strict mode enabled for maximum type safety

- **Health Monitoring System**
  - Comprehensive health check API (`/api/health`)
  - Real-time health dashboard UI at `/health`
  - Service monitoring for database, AI, email, storage, and memory
  - Liveness and readiness probes for container orchestration
  - Performance metrics with latency tracking
  - Auto-refresh capability (30-second intervals)
  - Visual status indicators with color coding
  - System uptime tracking

#### Changed
- Build process updated to use TypeScript compiler
- Development scripts updated for TypeScript (`tsx watch`)
- Package main entry point updated to `dist/server.js`
- All imports updated to use TypeScript modules
- Circular dependencies resolved
- Export/import patterns standardized

#### Fixed
- Dashboard loading error (null check for stats.by_currency)
- TypeScript compilation errors in services
- Missing exports in email processor
- Circular dependency between invoice and document processors

#### Technical Details
- **Frontend**: 100% TypeScript (all components, pages, hooks)
- **Backend**: 100% TypeScript (all core modules)
- **Config Files**: Remain in JavaScript (jest, vite, tailwind, postcss)
- **Zero Breaking Changes**: Full backward compatibility maintained
- **Performance**: Improved build times with TSX
- **Developer Experience**: Enhanced with compile-time error checking
- **Monitoring**: Complete observability for all critical services

## [2.0.0] - 2024-08-13

### Added
- **Security Hardening**
  - Rate limiting with configurable per-endpoint limits
  - Dynamic tier-based rate limiting for premium clients
  - Input validation and sanitization for all endpoints
  - HTTP security headers (CSP, HSTS, X-Frame-Options, etc.)
  - HMAC webhook signature verification with replay attack prevention
  - Security monitoring with pattern detection and alerting
  - Comprehensive security documentation

- **Database Repository Pattern**
  - Type-safe database operations with TypeScript
  - Centralized error handling and logging
  - Unit of Work pattern for complex transactions
  - Migration analyzer tool for transitioning existing code
  - Full documentation and migration guide

- **Structured Logging**
  - Production-ready logger with environment-aware configuration
  - Contextual logging with correlation IDs
  - Log buffering and periodic flushing for production
  - Automatic migration of 910+ console statements
  - Integration with existing event logging

- **Testing Infrastructure**
  - Jest configuration with separate frontend/backend projects
  - 100+ test cases for core services
  - Comprehensive mocking for external dependencies
  - Test coverage tracking (achieved ~40% from 0%)

### Changed
- **TypeScript Migration**
  - 65% of codebase migrated to TypeScript
  - All new code written in TypeScript
  - Type definitions for all database entities
  - Enhanced IDE support and IntelliSense

### Technical Improvements
- Improved error handling across all services
- Better separation of concerns
- Enhanced code reusability
- Easier unit testing with mockable services
- Production-ready monitoring and alerting

## [1.6.0] - 2024-08-01

### Added
- Customer field extraction (recipient name and address)
- Flexible custom category fields
- Privacy-aware OCR with automatic masking detection
- Pixtral Vision fallback for masked content
- Enhanced banking field extraction
- AI-generated invoice descriptions
- ZIP file support for bulk processing

### Changed
- Removed fixed categories in favor of custom fields
- Unified invoice processing across all formats
- Improved error handling and field detection

## [1.5.0] - 2024-07-15

### Added
- Real-time webhook processing via AgentMail
- Multi-invoice detection in single PDFs
- Automatic recovery for webhook failures
- Advanced filtering with live statistics

### Changed
- Improved PDF processing performance
- Enhanced currency detection
- Better thread grouping logic

## [1.4.0] - 2024-07-01

### Added
- Google Sheets integration for automatic export
- Confidence scoring with detailed explanations
- Multi-currency support with automatic detection

### Changed
- Improved OCR accuracy with Mistral OCR
- Enhanced invoice data normalization
- Better handling of complex invoice formats

## [1.3.0] - 2024-06-15

### Added
- Email thread grouping
- Duplicate detection
- Processing status tracking
- Event logging system

### Changed
- Improved attachment handling
- Enhanced error recovery
- Better webhook reliability

## [1.2.0] - 2024-06-01

### Added
- AgentMail integration for email reception
- PDF processing with AI extraction
- Basic invoice field extraction

### Changed
- Switched from manual upload to email-based processing
- Improved user interface
- Enhanced dashboard statistics

## [1.1.0] - 2024-05-15

### Added
- User authentication system
- Client management
- Basic dashboard
- Manual invoice upload

## [1.0.0] - 2024-05-01

### Added
- Initial release
- Basic invoice processing
- Simple web interface
- Supabase integration