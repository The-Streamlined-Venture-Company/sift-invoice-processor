# Changelog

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