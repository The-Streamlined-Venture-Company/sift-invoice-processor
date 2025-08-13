/**
 * Export API Endpoints
 * Handles exporting invoices to various formats
 */

import express, { Request, Response } from 'express';
import { exportService, ExportFormat } from '../services/exportService.js';
import { authenticateUser } from '../middleware/auth.js';
import { validate } from '../middleware/validation.js';
import { rateLimiters } from '../middleware/rateLimiter.js';
import { logger } from '../services/logger.js';
import { db } from '../repositories/database.repository.js';

const router = express.Router();

// Validation schema for export requests
const exportValidation = {
  body: {
    format: { 
      required: true, 
      type: 'string', 
      enum: Object.values(ExportFormat) 
    },
    invoiceIds: { 
      type: 'array', 
      items: { type: 'string' },
      maxItems: 1000 
    },
    options: { 
      type: 'object' 
    }
  }
};

/**
 * GET /api/export/formats
 * Get available export formats
 */
router.get('/formats', authenticateUser, async (req: Request, res: Response) => {
  try {
    const formats = exportService.getAvailableFormats();
    
    // Get client configuration to show which formats are configured
    const client = await db.clients.findById((req as any).clientId);
    
    const formatsWithStatus = formats.map(format => ({
      format,
      available: true,
      configured: format === ExportFormat.GOOGLE_SHEETS 
        ? !!client?.google_sheet_id
        : true
    }));

    res.json({
      success: true,
      formats: formatsWithStatus
    });
  } catch (error) {
    logger.error('Failed to get export formats', error as Error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to retrieve export formats' 
    });
  }
});

/**
 * POST /api/export
 * Export invoices to specified format
 */
router.post(
  '/',
  authenticateUser,
  rateLimiters.api,
  validate('export' as any), // Add to validation schemas
  async (req: Request, res: Response) => {
    try {
      const { format, invoiceIds, options } = req.body;
      const clientId = (req as any).clientId;

      logger.info('Export request received', {
        clientId,
        format,
        invoiceCount: invoiceIds?.length || 0
      });

      // If no specific invoices provided, export all unprocessed
      const exportConfig = {
        format,
        clientId,
        options: options || {}
      };

      let result;
      if (invoiceIds && invoiceIds.length > 0) {
        result = await exportService.export(invoiceIds, exportConfig);
      } else {
        result = await exportService.exportUnprocessed(exportConfig);
      }

      if (result.success) {
        res.json({
          success: true,
          ...result
        });
      } else {
        res.status(400).json({
          success: false,
          ...result
        });
      }
    } catch (error) {
      logger.error('Export failed', error as Error, {
        clientId: (req as any).clientId,
        format: req.body.format
      });
      
      res.status(500).json({ 
        success: false, 
        error: 'Export failed',
        details: (error as Error).message
      });
    }
  }
);

/**
 * GET /api/export/status/:format
 * Check export configuration status for a specific format
 */
router.get(
  '/status/:format',
  authenticateUser,
  async (req: Request, res: Response) => {
    try {
      const { format } = req.params;
      const clientId = (req as any).clientId;

      if (!Object.values(ExportFormat).includes(format as ExportFormat)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid export format'
        });
      }

      const client = await db.clients.findById(clientId);
      
      let status = {
        format,
        supported: exportService.isFormatSupported(format as ExportFormat),
        configured: false,
        configuration: {} as any
      };

      // Check format-specific configuration
      switch (format) {
        case ExportFormat.GOOGLE_SHEETS:
          status.configured = !!client?.google_sheet_id;
          status.configuration = {
            spreadsheetId: client?.google_sheet_id,
            range: client?.google_sheet_range
          };
          break;
          
        case ExportFormat.EXCEL:
        case ExportFormat.CSV:
        case ExportFormat.JSON:
          status.configured = true; // Always available
          break;
          
        case ExportFormat.GOOGLE_DOCS:
          // Would check for Google API credentials
          status.configured = !!process.env.GOOGLE_CLIENT_ID;
          break;
          
        default:
          status.configured = false;
      }

      res.json({
        success: true,
        ...status
      });
    } catch (error) {
      logger.error('Failed to get export status', error as Error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to check export status' 
      });
    }
  }
);

/**
 * GET /api/export/history
 * Get export history for the client
 */
router.get(
  '/history',
  authenticateUser,
  async (req: Request, res: Response) => {
    try {
      const clientId = (req as any).clientId;
      const limit = parseInt(req.query.limit as string) || 50;
      
      // Get recent processing logs related to exports
      const logs = await db.logs.getRecentLogs(168); // Last week
      
      const exportLogs = logs.filter(log => 
        log.event_type.includes('export') && 
        log.details?.clientId === clientId
      );

      res.json({
        success: true,
        exports: exportLogs.map(log => ({
          timestamp: log.timestamp,
          format: log.details?.format,
          recordsExported: log.details?.count,
          status: log.details?.success ? 'success' : 'failed'
        }))
      });
    } catch (error) {
      logger.error('Failed to get export history', error as Error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to retrieve export history' 
      });
    }
  }
);

/**
 * POST /api/export/download
 * Download exported file (for formats that generate files)
 */
router.post(
  '/download',
  authenticateUser,
  rateLimiters.api,
  async (req: Request, res: Response) => {
    try {
      const { format, invoiceIds } = req.body;
      const clientId = (req as any).clientId;

      // Only allow download for file-based formats
      const downloadableFormats = [
        ExportFormat.EXCEL,
        ExportFormat.CSV,
        ExportFormat.JSON,
        ExportFormat.PDF
      ];

      if (!downloadableFormats.includes(format)) {
        return res.status(400).json({
          success: false,
          error: 'Format does not support direct download'
        });
      }

      // Export to get the file content
      const result = await exportService.export(invoiceIds || [], {
        format,
        clientId,
        options: { download: true }
      });

      if (!result.success || !result.metadata?.content) {
        return res.status(400).json({
          success: false,
          error: 'Failed to generate export file'
        });
      }

      // Set appropriate headers for download
      const filename = result.metadata.fileName || 'export';
      const contentType = {
        [ExportFormat.EXCEL]: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        [ExportFormat.CSV]: 'text/csv',
        [ExportFormat.JSON]: 'application/json',
        [ExportFormat.PDF]: 'application/pdf'
      }[format] || 'application/octet-stream';

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      // Send the file content
      if (typeof result.metadata.content === 'string') {
        res.send(result.metadata.content);
      } else {
        res.send(Buffer.from(result.metadata.content));
      }
    } catch (error) {
      logger.error('Download failed', error as Error);
      res.status(500).json({ 
        success: false, 
        error: 'Download failed' 
      });
    }
  }
);

export default router;