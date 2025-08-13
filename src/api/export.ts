/**
 * Export API endpoints
 * Handles document export to various formats
 */

import express from 'express';
import { authenticateUser } from '../middleware/auth.js';
import { exportService, ExportFormat, ExportConfig } from '../services/exportService.js';
import { db } from '../repositories/database.repository.js';
import { logger } from '../services/logger.js';

const router = express.Router();

/**
 * Export documents to Excel
 */
router.post('/excel', authenticateUser, async (req, res) => {
  try {
    const clientId = req.clientId;
    const { document_ids, filters, filename } = req.body;

    logger.info('Excel export requested', { 
      clientId, 
      documentCount: document_ids?.length,
      filters 
    });

    // Get documents to export
    const documents = await getDocumentsForExport(clientId, document_ids, filters);
    
    if (documents.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No documents found to export'
      });
    }

    // Export using the service
    const config: ExportConfig = {
      format: ExportFormat.EXCEL,
      clientId,
      destination: filename
    };

    const result = await exportService.export(
      documents.map(d => d.id),
      config
    );

    if (!result.success) {
      return res.status(500).json({
        success: false,
        errors: result.errors
      });
    }

    // Send file as download
    const buffer = result.metadata?.buffer;
    if (buffer) {
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${result.destination}"`);
      res.setHeader('Content-Length', buffer.length);
      return res.send(buffer);
    }

    res.json(result);
  } catch (error) {
    logger.error('Excel export failed:', error);
    res.status(500).json({
      success: false,
      error: 'Export failed'
    });
  }
});

/**
 * Export documents to CSV
 */
router.post('/csv', authenticateUser, async (req, res) => {
  try {
    const clientId = req.clientId;
    const { document_ids, filters, filename } = req.body;

    logger.info('CSV export requested', { 
      clientId, 
      documentCount: document_ids?.length,
      filters 
    });

    // Get documents to export
    const documents = await getDocumentsForExport(clientId, document_ids, filters);
    
    if (documents.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No documents found to export'
      });
    }

    // Export using the service
    const config: ExportConfig = {
      format: ExportFormat.CSV,
      clientId,
      destination: filename
    };

    const result = await exportService.export(
      documents.map(d => d.id),
      config
    );

    if (!result.success) {
      return res.status(500).json({
        success: false,
        errors: result.errors
      });
    }

    // Send file as download
    const buffer = result.metadata?.buffer;
    if (buffer) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${result.destination}"`);
      res.setHeader('Content-Length', buffer.length);
      return res.send(buffer);
    }

    res.json(result);
  } catch (error) {
    logger.error('CSV export failed:', error);
    res.status(500).json({
      success: false,
      error: 'Export failed'
    });
  }
});

/**
 * Export documents to JSON
 */
router.post('/json', authenticateUser, async (req, res) => {
  try {
    const clientId = req.clientId;
    const { document_ids, filters, filename } = req.body;

    logger.info('JSON export requested', { 
      clientId, 
      documentCount: document_ids?.length,
      filters 
    });

    // Get documents to export
    const documents = await getDocumentsForExport(clientId, document_ids, filters);
    
    if (documents.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No documents found to export'
      });
    }

    // Export using the service
    const config: ExportConfig = {
      format: ExportFormat.JSON,
      clientId,
      destination: filename
    };

    const result = await exportService.export(
      documents.map(d => d.id),
      config
    );

    if (!result.success) {
      return res.status(500).json({
        success: false,
        errors: result.errors
      });
    }

    // Send file as download or return JSON directly
    const buffer = result.metadata?.buffer;
    if (buffer) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${result.destination}"`);
      res.setHeader('Content-Length', buffer.length);
      return res.send(buffer);
    }

    res.json(result);
  } catch (error) {
    logger.error('JSON export failed:', error);
    res.status(500).json({
      success: false,
      error: 'Export failed'
    });
  }
});

/**
 * Export documents to Google Sheets
 */
router.post('/google-sheets', authenticateUser, async (req, res) => {
  try {
    const clientId = req.clientId;
    const { document_ids, filters } = req.body;

    logger.info('Google Sheets export requested', { 
      clientId, 
      documentCount: document_ids?.length,
      filters 
    });

    // Check if client has Google Sheets configured
    const client = await db.clients.findById(clientId);
    if (!client?.google_sheet_id) {
      return res.status(400).json({
        success: false,
        error: 'Google Sheets not configured for this client'
      });
    }

    // Get documents to export
    const documents = await getDocumentsForExport(clientId, document_ids, filters);
    
    if (documents.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No documents found to export'
      });
    }

    // Export using the service
    const config: ExportConfig = {
      format: ExportFormat.GOOGLE_SHEETS,
      clientId,
      destination: client.google_sheet_id
    };

    const result = await exportService.export(
      documents.map(d => d.id),
      config
    );

    res.json(result);
  } catch (error) {
    logger.error('Google Sheets export failed:', error);
    res.status(500).json({
      success: false,
      error: 'Export failed'
    });
  }
});

/**
 * Get available export formats for client
 */
router.get('/formats', authenticateUser, async (req, res) => {
  try {
    const clientId = req.clientId;
    
    // Get client configuration
    const client = await db.clients.findById(clientId);
    
    // Determine available formats
    const formats = [
      { 
        format: ExportFormat.EXCEL, 
        label: 'Excel (.xlsx)',
        available: true 
      },
      { 
        format: ExportFormat.CSV, 
        label: 'CSV (.csv)',
        available: true 
      },
      { 
        format: ExportFormat.JSON, 
        label: 'JSON (.json)',
        available: true 
      },
      { 
        format: ExportFormat.GOOGLE_SHEETS, 
        label: 'Google Sheets',
        available: !!client?.google_sheet_id 
      },
      { 
        format: ExportFormat.PDF, 
        label: 'PDF (Coming Soon)',
        available: false 
      },
      { 
        format: ExportFormat.QUICKBOOKS, 
        label: 'QuickBooks (Coming Soon)',
        available: false 
      },
      { 
        format: ExportFormat.XERO, 
        label: 'Xero (Coming Soon)',
        available: false 
      }
    ];

    res.json({
      success: true,
      formats
    });
  } catch (error) {
    logger.error('Failed to get export formats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get export formats'
    });
  }
});

/**
 * Get export history
 */
router.get('/history', authenticateUser, async (req, res) => {
  try {
    const clientId = req.clientId;
    const { limit = 50, offset = 0 } = req.query;

    // This would query an export_history table
    // For now, return empty array
    const history: any[] = [];

    res.json({
      success: true,
      history,
      total: 0
    });
  } catch (error) {
    logger.error('Failed to get export history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get export history'
    });
  }
});

/**
 * Helper function to get documents for export
 */
async function getDocumentsForExport(
  clientId: string,
  documentIds?: string[],
  filters?: any
): Promise<any[]> {
  if (documentIds && documentIds.length > 0) {
    // Get specific documents
    const documents = [];
    for (const id of documentIds) {
      const doc = await db.invoices.findById(id);
      if (doc) {
        // Verify ownership
        const email = await db.emails.findById(doc.email_id);
        if (email?.client_id === clientId) {
          documents.push(doc);
        }
      }
    }
    return documents;
  } else if (filters) {
    // Get documents based on filters
    let query: any = {};
    
    if (filters.document_type) {
      query.document_type = filters.document_type;
    }
    
    if (filters.date_range) {
      // Add date filtering
      // This would need to be implemented in the repository
    }
    
    // For now, get all documents for the client
    const emails = await db.emails.findAll({ client_id: clientId });
    const documents = [];
    
    for (const email of emails) {
      const invoices = await db.invoices.findByEmailId(email.id);
      documents.push(...invoices);
    }
    
    return documents;
  } else {
    // Get all documents for client
    const emails = await db.emails.findAll({ client_id: clientId });
    const documents = [];
    
    for (const email of emails) {
      const invoices = await db.invoices.findByEmailId(email.id);
      documents.push(...invoices);
    }
    
    return documents;
  }
}

export default router;