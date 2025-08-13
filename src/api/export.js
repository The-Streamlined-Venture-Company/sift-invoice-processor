/**
 * Export API Routes - JavaScript wrapper for TypeScript implementation
 * Provides endpoints for exporting documents in various formats
 */

import express from 'express';
import { authenticateUser } from '../middleware/auth.js';
import { supabase } from '../utils/supabaseServer.js';
import XLSX from 'xlsx';
import Papa from 'papaparse';

const router = express.Router();

// Initialize the logger
const logger = global.logger || console;

/**
 * GET /api/export/formats
 * Get available export formats for the current user
 */
router.get('/formats', async (req, res) => {
  try {
    // Return available export formats
    const formats = [
      {
        format: 'excel',
        label: 'Excel (.xlsx)',
        available: true
      },
      {
        format: 'csv',
        label: 'CSV (.csv)',
        available: true
      },
      {
        format: 'json',
        label: 'JSON (.json)',
        available: true
      },
      {
        format: 'google_sheets',
        label: 'Google Sheets',
        available: false
      }
    ];
    
    res.json({
      success: true,
      formats
    });
  } catch (error) {
    logger.error('Error fetching export formats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch export formats'
    });
  }
});

/**
 * POST /api/export/excel
 * Export documents to Excel format
 */
router.post('/excel', authenticateUser, async (req, res) => {
  try {
    const { document_ids, filters, filename } = req.body;
    const clientEmail = req.user?.email || req.headers['x-client-email'];
    
    // Fetch documents based on filters or IDs
    let query = supabase
      .from('invoices')
      .select('*')
      .eq('client_identifier', clientEmail);
    
    if (document_ids && document_ids.length > 0) {
      query = query.in('id', document_ids);
    }
    
    const { data: documents, error } = await query;
    
    if (error) throw error;
    
    // Create Excel workbook
    const ws = XLSX.utils.json_to_sheet(documents || []);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Invoices');
    
    // Generate buffer
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const resultFilename = filename || `invoices_export_${Date.now()}.xlsx`;
    
    const result = { buffer, filename: resultFilename };
    
    // Send file as response
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.buffer);
    
  } catch (error) {
    logger.error('Error exporting to Excel:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export to Excel'
    });
  }
});

/**
 * POST /api/export/csv
 * Export documents to CSV format
 */
router.post('/csv', authenticateUser, async (req, res) => {
  try {
    const { document_ids, filters, filename } = req.body;
    const clientEmail = req.user?.email || req.headers['x-client-email'];
    
    // Fetch documents
    let query = supabase
      .from('invoices')
      .select('*')
      .eq('client_identifier', clientEmail);
    
    if (document_ids && document_ids.length > 0) {
      query = query.in('id', document_ids);
    }
    
    const { data: documents, error } = await query;
    
    if (error) throw error;
    
    // Export to CSV
    const csv = Papa.unparse(documents || []);
    const buffer = Buffer.from('\ufeff' + csv, 'utf8'); // Add BOM for Excel compatibility
    const resultFilename = filename || `invoices_export_${Date.now()}.csv`;
    
    const result = { buffer, filename: resultFilename };
    
    // Send file as response
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.buffer);
    
  } catch (error) {
    logger.error('Error exporting to CSV:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export to CSV'
    });
  }
});

/**
 * POST /api/export/json
 * Export documents to JSON format
 */
router.post('/json', authenticateUser, async (req, res) => {
  try {
    const { document_ids, filters, filename } = req.body;
    const clientEmail = req.user?.email || req.headers['x-client-email'];
    
    // Fetch documents
    let query = supabase
      .from('invoices')
      .select('*')
      .eq('client_identifier', clientEmail);
    
    if (document_ids && document_ids.length > 0) {
      query = query.in('id', document_ids);
    }
    
    const { data: documents, error } = await query;
    
    if (error) throw error;
    
    // Export to JSON
    const jsonData = {
      metadata: {
        exportDate: new Date().toISOString(),
        recordCount: documents?.length || 0,
        format: 'json',
        version: '1.0'
      },
      data: documents || []
    };
    
    const buffer = Buffer.from(JSON.stringify(jsonData, null, 2), 'utf8');
    const resultFilename = filename || `invoices_export_${Date.now()}.json`;
    
    const result = { buffer, filename: resultFilename };
    
    // Send file as response
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.buffer);
    
  } catch (error) {
    logger.error('Error exporting to JSON:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export to JSON'
    });
  }
});

/**
 * POST /api/export/google-sheets
 * Export documents to Google Sheets
 */
router.post('/google-sheets', authenticateUser, async (req, res) => {
  try {
    const { document_ids, filters } = req.body;
    const clientEmail = req.user?.email || req.headers['x-client-email'];
    
    // This would require Google Sheets API integration
    res.status(501).json({
      success: false,
      error: 'Google Sheets export is coming soon'
    });
    
  } catch (error) {
    logger.error('Error exporting to Google Sheets:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export to Google Sheets'
    });
  }
});

export default router;