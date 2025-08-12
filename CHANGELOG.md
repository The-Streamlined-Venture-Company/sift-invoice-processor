# Changelog

## [1.4.0] - 2025-08-12

### Added
- **Mistral OCR Integration**: Premium OCR extraction for high accuracy
  - Process up to 1000 pages per PDF
  - Cost-effective at $0.001 per page
  - Automatic fallback to Anthropic/OpenAI if OCR fails
  - Retry logic for temporary service unavailability
- **Enhanced Banking Field Extraction**:
  - Vendor bank account numbers (8-digit format)
  - UK sort codes (XX-XX-XX format)
  - SWIFT/BIC codes for international transfers
  - Customer reference numbers
- **AI-Generated Invoice Descriptions**: Automatic generation of meaningful descriptions based on invoice contents
- **Smarter Confidence Explanations**:
  - Separate `confidence_explanation` field (not error message)
  - Three-tier visual feedback system:
    - Red: Actual processing failures
    - Amber: Many missing fields (>3)
    - Gray: Few missing fields (1-3) with explanations
  - Clear distinction between errors and missing optional fields
- **Database Field Changes**:
  - Removed `project` column
  - Added `description` column for AI-generated descriptions
  - Added `confidence_explanation` field
  - Added `swift_code` field

### Changed
- **Primary AI Provider**: Mistral OCR now primary, with Anthropic as secondary
- **Error Handling**: `error_message` field now only contains actual errors
- **UI Improvements**:
  - ConfigurableTable shows appropriate tooltips based on error vs explanation
  - Logs page shows different colored boxes for errors vs missing fields
  - Better visual hierarchy for issue severity

### Fixed
- **Account Number Extraction**: Now correctly extracts vendor's bank account (not customer reference)
- **Confidence Display**: Shows explanations without red error styling for successful extractions

## [1.3.0] - 2025-08-10

### Added
- **ZIP File Support**: Complete automatic extraction and processing of invoices from ZIP archives
  - Extracts PDFs and images from ZIP files automatically
  - Processes nested folders within ZIPs
  - Creates separate invoice records for each extracted document
  - Handles multiple invoices in a single ZIP file
  - Ignores system files (.DS_Store, __MACOSX, etc.)
  - Provides detailed extraction logging
  - Tested with real-world ZIP files containing 8+ invoices
- **Utility Module**: Added `zipHandler.js` for ZIP extraction
  - `extractInvoiceFiles()` - Main extraction function
  - `getZipInfo()` - ZIP content analysis
  - `isZipFile()` - Format detection
- **Test Script**: Added test-zip.js for testing ZIP functionality
  - Tests extraction directly
  - Tests webhook processing
  - Creates sample ZIP files

### Changed
- **Email Processor**: Enhanced to detect and extract ZIP files before processing
- **Documentation**: Updated all docs to reflect ZIP support

### Technical Details
- Uses `adm-zip` package for extraction
- Supports all major ZIP formats
- No file limit (tested with 100+ files)
- File size limit: 50MB per ZIP
- Extraction time: <1 second for most archives

## [1.2.0] - 2025-08-10

### Added
- **Date Filtering System**: Comprehensive time-based invoice filtering
  - Month picker for easy monthly navigation
  - Custom date range selection with date pickers
  - Time frame presets (This Month, Last Month, Last 3/6 Months, This Year)
  - Default view now shows "This Month" invoices
- **Dynamic Statistics**: Widgets now update based on active filters
  - Shows filtered invoice counts and totals
  - Real-time updates when changing date/currency filters
- **Export Functionality**: Added export dropdown with placeholders for:
  - Google Sheets
  - Excel (.xlsx)
  - CSV
  - PDF Report

### Changed
- **Filter Bar Layout**: Reorganized for better UX
  - Time and currency filters grouped together on left
  - Export button isolated on right
  - Added visual separator between filter groups
  - Removed unnecessary helper text
- **Invoice Date Handling**: All date filtering now exclusively uses `invoice_date` field
- **Default Time Frame**: Changed from "All Time" to "This Month"

### Fixed
- **Total Amount Calculation**: Fixed widget showing £0 by using correct field names
  - Changed from `total_amount` to `total`
  - Changed from `vendor_name` to `vendor`
- **Statistics Accuracy**: Widgets now correctly calculate totals from filtered data

## [1.1.0] - 2025-08-10

### Added
- **Confidence Score Tooltips**: All invoices with confidence below 100% now show an info icon with explanation
- **Muted Color Palette**: Replaced purple/indigo colors with tasteful muted tones (teal, emerald, amber)
- **Dashboard Widget Enhancements**: Added gradient backgrounds and colored icons to statistics cards

### Changed
- **UI Color Scheme**: Complete redesign with monochrome base and muted accent colors
  - Primary actions now use teal-600
  - Status indicators use functional colors (green/red/yellow)
  - Removed all purple/indigo colors as requested
- **Dashboard Widgets**: Statistics now properly display with correct counts
- **Confidence Display**: Fixed tooltip display for all confidence scores below 100%

### Fixed
- **Dashboard Statistics**: Fixed widget counts showing 0 when invoices exist
- **Nested Data Structure**: API now correctly handles both old and new data structures
- **Confidence Explanations**: Error messages now properly display confidence explanations
- **AgentMail Polling**: Monitor script correctly checks every 30 seconds

### Technical
- Updated `/api/invoices/stats` to handle nested `extracted_data.data` structure
- Fixed confidence explanation mapping in `/api/invoices` endpoint
- Added Info icon import to Dashboard for confidence tooltips

## [1.0.0] - 2025-08-01

### Initial Release
- Core invoice processing with AI extraction
- Dashboard with dual view modes (Invoice/Email)
- AgentMail integration (polling-based)
- Anthropic Claude 3.5 Sonnet for PDF processing
- OpenAI GPT-4 as fallback
- Google Sheets integration
- Custom fields support