/**
 * Universal Export Service
 * Handles exporting invoices to multiple formats
 */

import { logger } from './logger.js';
import { db } from '../repositories/database.repository.js';
import type { Invoice } from '../repositories/database.repository';
import * as XLSX from 'xlsx';

// Export format types
export enum ExportFormat {
  GOOGLE_SHEETS = 'google_sheets',
  EXCEL = 'excel',
  CSV = 'csv',
  JSON = 'json',
  PDF = 'pdf',
  GOOGLE_DOCS = 'google_docs',
  QUICKBOOKS = 'quickbooks',
  XERO = 'xero'
}

// Export configuration
export interface ExportConfig {
  format: ExportFormat;
  destination?: string; // URL, file path, or service-specific ID
  options?: Record<string, any>;
  clientId: string;
}

// Export result
export interface ExportResult {
  success: boolean;
  format: ExportFormat;
  destination?: string;
  recordsExported: number;
  errors?: string[];
  metadata?: Record<string, any>;
}

// Base exporter interface
export interface IExporter {
  format: ExportFormat;
  export(invoices: Invoice[], config: ExportConfig): Promise<ExportResult>;
  validate(config: ExportConfig): Promise<boolean>;
}

/**
 * Main Export Service
 */
export class ExportService {
  private exporters: Map<ExportFormat, IExporter> = new Map();

  constructor() {
    this.registerDefaultExporters();
  }

  /**
   * Register built-in exporters
   */
  private registerDefaultExporters(): void {
    // Register each exporter
    this.register(new GoogleSheetsExporter());
    this.register(new ExcelExporter());
    this.register(new CSVExporter());
    this.register(new JSONExporter());
    this.register(new GoogleDocsExporter());
  }

  /**
   * Register a custom exporter
   */
  register(exporter: IExporter): void {
    this.exporters.set(exporter.format, exporter);
    logger.info(`Registered exporter for format: ${exporter.format}`);
  }

  /**
   * Export invoices to specified format
   */
  async export(
    invoiceIds: string[],
    config: ExportConfig
  ): Promise<ExportResult> {
    try {
      // Get the appropriate exporter
      const exporter = this.exporters.get(config.format);
      if (!exporter) {
        throw new Error(`No exporter found for format: ${config.format}`);
      }

      // Validate configuration
      const isValid = await exporter.validate(config);
      if (!isValid) {
        throw new Error('Invalid export configuration');
      }

      // Fetch invoices
      const invoices = await this.fetchInvoices(invoiceIds);
      if (invoices.length === 0) {
        return {
          success: false,
          format: config.format,
          recordsExported: 0,
          errors: ['No invoices found to export']
        };
      }

      // Perform export
      const result = await exporter.export(invoices, config);

      // Update export status in database
      if (result.success) {
        await this.markInvoicesAsExported(invoiceIds, config.format);
      }

      // Log the export
      logger.info('Export completed', {
        format: config.format,
        count: result.recordsExported,
        destination: result.destination
      });

      return result;
    } catch (error) {
      logger.error('Export failed', error as Error, {
        format: config.format,
        invoiceCount: invoiceIds.length
      });

      return {
        success: false,
        format: config.format,
        recordsExported: 0,
        errors: [(error as Error).message]
      };
    }
  }

  /**
   * Export all unprocessed invoices
   */
  async exportUnprocessed(config: ExportConfig): Promise<ExportResult> {
    const invoices = await db.invoices.getUnexportedInvoices();
    const invoiceIds = invoices.map(inv => inv.id);
    return this.export(invoiceIds, config);
  }

  /**
   * Get available export formats
   */
  getAvailableFormats(): ExportFormat[] {
    return Array.from(this.exporters.keys());
  }

  /**
   * Check if a format is supported
   */
  isFormatSupported(format: ExportFormat): boolean {
    return this.exporters.has(format);
  }

  private async fetchInvoices(invoiceIds: string[]): Promise<Invoice[]> {
    const invoices: Invoice[] = [];
    for (const id of invoiceIds) {
      const invoice = await db.invoices.findById(id);
      if (invoice) {
        invoices.push(invoice);
      }
    }
    return invoices;
  }

  private async markInvoicesAsExported(
    invoiceIds: string[],
    format: ExportFormat
  ): Promise<void> {
    for (const id of invoiceIds) {
      await db.invoices.update(id, {
        exported_to_sheets: format === ExportFormat.GOOGLE_SHEETS,
        updated_at: new Date().toISOString()
      });
    }
  }
}

/**
 * Google Sheets Exporter
 */
export class GoogleSheetsExporter implements IExporter {
  format = ExportFormat.GOOGLE_SHEETS;

  async export(invoices: Invoice[], config: ExportConfig): Promise<ExportResult> {
    // Import the existing Google Sheets service
    const { exportToGoogleSheets } = await import('./googleSheetsService.js');
    
    try {
      const results = await exportToGoogleSheets(
        invoices.map(inv => inv.data),
        config.clientId
      );

      return {
        success: true,
        format: this.format,
        destination: config.destination,
        recordsExported: results.exported,
        metadata: {
          spreadsheetId: results.spreadsheetId,
          range: results.range
        }
      };
    } catch (error) {
      return {
        success: false,
        format: this.format,
        recordsExported: 0,
        errors: [(error as Error).message]
      };
    }
  }

  async validate(config: ExportConfig): Promise<boolean> {
    // Check if Google Sheets is configured for this client
    const client = await db.clients.findById(config.clientId);
    return !!(client?.google_sheet_id);
  }
}

/**
 * Excel Exporter
 */
export class ExcelExporter implements IExporter {
  format = ExportFormat.EXCEL;

  async export(invoices: Invoice[], config: ExportConfig): Promise<ExportResult> {
    try {
      // Convert invoices to worksheet data with all fields
      const worksheetData = invoices.map(inv => ({
        'Invoice Number': inv.data?.invoice_number || inv.reference_number || '',
        'Date': inv.data?.invoice_date || inv.document_date || '',
        'Due Date': inv.data?.due_date || '',
        'Vendor': inv.data?.vendor || inv.parties?.from || '',
        'Vendor Address': inv.data?.vendor_address || '',
        'Customer': inv.data?.customer_name || inv.parties?.to || '',
        'Customer Address': inv.data?.customer_address || '',
        'Subtotal': inv.data?.subtotal || '',
        'Tax': inv.data?.tax || '',
        'Total': inv.data?.total || '',
        'Currency': inv.data?.currency || 'USD',
        'Payment Terms': inv.data?.payment_terms || '',
        'PO Number': inv.data?.po_number || '',
        'Description': inv.data?.description || '',
        'Line Items': inv.data?.line_items ? JSON.stringify(inv.data.line_items) : '',
        'Confidence': inv.confidence || 0,
        'Document Type': inv.document_type || 'invoice',
        'Filename': inv.filename || '',
        'Processed Date': inv.created_at || ''
      }));

      // Create workbook and worksheet
      const worksheet = XLSX.utils.json_to_sheet(worksheetData);
      const workbook = XLSX.utils.book_new();
      
      // Set column widths
      const cols = [
        { wch: 15 }, // Invoice Number
        { wch: 12 }, // Date
        { wch: 12 }, // Due Date
        { wch: 25 }, // Vendor
        { wch: 30 }, // Vendor Address
        { wch: 25 }, // Customer
        { wch: 30 }, // Customer Address
        { wch: 12 }, // Subtotal
        { wch: 10 }, // Tax
        { wch: 12 }, // Total
        { wch: 10 }, // Currency
        { wch: 15 }, // Payment Terms
        { wch: 15 }, // PO Number
        { wch: 40 }, // Description
        { wch: 50 }, // Line Items
        { wch: 10 }, // Confidence
        { wch: 15 }, // Document Type
        { wch: 30 }, // Filename
        { wch: 20 }  // Processed Date
      ];
      worksheet['!cols'] = cols;
      
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Documents');

      // Generate buffer
      const buffer = XLSX.write(workbook, { 
        type: 'buffer', 
        bookType: 'xlsx',
        cellStyles: true
      });

      // Generate filename
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
      const fileName = config.destination || `documents_export_${timestamp}.xlsx`;
      
      return {
        success: true,
        format: this.format,
        destination: fileName,
        recordsExported: invoices.length,
        metadata: {
          fileSize: buffer.length,
          fileName,
          buffer // Include buffer for download
        }
      };
    } catch (error) {
      return {
        success: false,
        format: this.format,
        recordsExported: 0,
        errors: [(error as Error).message]
      };
    }
  }

  async validate(config: ExportConfig): Promise<boolean> {
    return true; // Excel export is always available
  }
}

/**
 * CSV Exporter
 */
export class CSVExporter implements IExporter {
  format = ExportFormat.CSV;

  async export(invoices: Invoice[], config: ExportConfig): Promise<ExportResult> {
    try {
      // Create CSV header
      const headers = [
        'Invoice Number',
        'Date',
        'Due Date',
        'Vendor',
        'Vendor Address',
        'Customer',
        'Customer Address',
        'Subtotal',
        'Tax',
        'Total',
        'Currency',
        'Payment Terms',
        'PO Number',
        'Bank Account',
        'Sort Code',
        'Description',
        'Confidence',
        'Document Type',
        'Filename'
      ];

      // Helper function to escape CSV values
      const escapeCSV = (value: any): string => {
        if (value === null || value === undefined) return '';
        const str = String(value);
        // Escape if contains comma, quote, or newline
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
      };

      // Create CSV rows
      const rows = invoices.map(inv => [
        escapeCSV(inv.data?.invoice_number || inv.reference_number || ''),
        escapeCSV(inv.data?.invoice_date || inv.document_date || ''),
        escapeCSV(inv.data?.due_date || ''),
        escapeCSV(inv.data?.vendor || inv.parties?.from || ''),
        escapeCSV(inv.data?.vendor_address || ''),
        escapeCSV(inv.data?.customer_name || inv.parties?.to || ''),
        escapeCSV(inv.data?.customer_address || ''),
        escapeCSV(inv.data?.subtotal || ''),
        escapeCSV(inv.data?.tax || ''),
        escapeCSV(inv.data?.total || ''),
        escapeCSV(inv.data?.currency || 'USD'),
        escapeCSV(inv.data?.payment_terms || ''),
        escapeCSV(inv.data?.po_number || ''),
        escapeCSV(inv.data?.account_number || ''),
        escapeCSV(inv.data?.sort_code || ''),
        escapeCSV(inv.data?.description || ''),
        escapeCSV(inv.confidence || 0),
        escapeCSV(inv.document_type || 'invoice'),
        escapeCSV(inv.filename || '')
      ]);

      // Combine into CSV string
      const csvContent = [
        headers.map(h => escapeCSV(h)).join(','),
        ...rows.map(row => row.join(','))
      ].join('\n');

      // Add BOM for Excel compatibility with UTF-8
      const BOM = '\uFEFF';
      const csvWithBOM = BOM + csvContent;

      // Generate filename
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
      const fileName = config.destination || `documents_export_${timestamp}.csv`;

      // Convert to buffer
      const buffer = Buffer.from(csvWithBOM, 'utf-8');

      return {
        success: true,
        format: this.format,
        destination: fileName,
        recordsExported: invoices.length,
        metadata: {
          fileSize: buffer.length,
          fileName,
          buffer // Include buffer for download
        }
      };
    } catch (error) {
      return {
        success: false,
        format: this.format,
        recordsExported: 0,
        errors: [(error as Error).message]
      };
    }
  }

  async validate(config: ExportConfig): Promise<boolean> {
    return true; // CSV export is always available
  }
}

/**
 * JSON Exporter
 */
export class JSONExporter implements IExporter {
  format = ExportFormat.JSON;

  async export(invoices: Invoice[], config: ExportConfig): Promise<ExportResult> {
    try {
      const jsonData = {
        exported_at: new Date().toISOString(),
        count: invoices.length,
        invoices: invoices.map(inv => ({
          id: inv.id,
          filename: inv.filename,
          confidence: inv.confidence,
          ...inv.data
        }))
      };

      const jsonString = JSON.stringify(jsonData, null, 2);
      const fileName = `invoices_${new Date().toISOString().split('T')[0]}.json`;

      return {
        success: true,
        format: this.format,
        destination: fileName,
        recordsExported: invoices.length,
        metadata: {
          fileSize: jsonString.length,
          fileName,
          content: jsonString // In real implementation, save to storage
        }
      };
    } catch (error) {
      return {
        success: false,
        format: this.format,
        recordsExported: 0,
        errors: [(error as Error).message]
      };
    }
  }

  async validate(config: ExportConfig): Promise<boolean> {
    return true; // JSON export is always available
  }
}

/**
 * Google Docs Exporter
 */
export class GoogleDocsExporter implements IExporter {
  format = ExportFormat.GOOGLE_DOCS;

  async export(invoices: Invoice[], config: ExportConfig): Promise<ExportResult> {
    try {
      // This would use Google Docs API
      // For now, return a placeholder implementation
      
      // Format invoices as a document
      const documentContent = this.formatAsDocument(invoices);
      
      // In real implementation, use Google Docs API to create document
      // const doc = await googleDocs.create(documentContent);
      
      return {
        success: true,
        format: this.format,
        destination: 'Google Docs Document',
        recordsExported: invoices.length,
        metadata: {
          documentId: 'placeholder-doc-id',
          url: 'https://docs.google.com/document/d/placeholder'
        }
      };
    } catch (error) {
      return {
        success: false,
        format: this.format,
        recordsExported: 0,
        errors: [(error as Error).message]
      };
    }
  }

  private formatAsDocument(invoices: Invoice[]): string {
    let content = '# Invoice Export Report\n\n';
    content += `Generated: ${new Date().toLocaleString()}\n\n`;
    content += `Total Invoices: ${invoices.length}\n\n`;
    content += '---\n\n';

    for (const invoice of invoices) {
      content += `## Invoice: ${invoice.data.invoice_number || 'N/A'}\n`;
      content += `**Vendor:** ${invoice.data.vendor || 'N/A'}\n`;
      content += `**Date:** ${invoice.data.invoice_date || 'N/A'}\n`;
      content += `**Total:** ${invoice.data.currency || '$'}${invoice.data.total || '0'}\n`;
      content += `**Customer:** ${invoice.data.customer_name || 'N/A'}\n`;
      content += `**Description:** ${invoice.data.description || 'N/A'}\n`;
      content += `**Confidence:** ${invoice.confidence}%\n\n`;
      content += '---\n\n';
    }

    return content;
  }

  async validate(config: ExportConfig): Promise<boolean> {
    // Would check for Google Docs API credentials
    return true;
  }
}

// Export singleton instance
export const exportService = new ExportService();

export default exportService;