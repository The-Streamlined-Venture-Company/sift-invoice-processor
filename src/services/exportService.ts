/**
 * Universal Export Service
 * Handles exporting invoices to multiple formats
 */

import { logger } from './logger.js';
import { db } from '../repositories/database.repository.js';
import type { Invoice } from '../repositories/database.repository';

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
      const XLSX = await import('xlsx');
      
      // Convert invoices to worksheet data
      const worksheetData = invoices.map(inv => ({
        'Invoice Number': inv.data.invoice_number || '',
        'Date': inv.data.invoice_date || '',
        'Vendor': inv.data.vendor || '',
        'Customer': inv.data.customer_name || '',
        'Total': inv.data.total || '',
        'Currency': inv.data.currency || 'USD',
        'Status': inv.data.status || '',
        'Description': inv.data.description || '',
        'Confidence': inv.confidence || 0
      }));

      // Create workbook and worksheet
      const worksheet = XLSX.utils.json_to_sheet(worksheetData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Invoices');

      // Generate buffer
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      // Save or return the file
      const fileName = `invoices_${new Date().toISOString().split('T')[0]}.xlsx`;
      
      // In a real implementation, you'd save this to storage or send to client
      // For now, we'll just return success
      
      return {
        success: true,
        format: this.format,
        destination: fileName,
        recordsExported: invoices.length,
        metadata: {
          fileSize: buffer.length,
          fileName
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
        'Vendor',
        'Customer',
        'Total',
        'Currency',
        'Bank Account',
        'Description',
        'Confidence'
      ];

      // Create CSV rows
      const rows = invoices.map(inv => [
        inv.data.invoice_number || '',
        inv.data.invoice_date || '',
        inv.data.vendor || '',
        inv.data.customer_name || '',
        inv.data.total || '',
        inv.data.currency || 'USD',
        inv.data.account_number || '',
        inv.data.description || '',
        inv.confidence || 0
      ]);

      // Combine into CSV string
      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      const fileName = `invoices_${new Date().toISOString().split('T')[0]}.csv`;

      return {
        success: true,
        format: this.format,
        destination: fileName,
        recordsExported: invoices.length,
        metadata: {
          fileSize: csvContent.length,
          fileName,
          content: csvContent // In real implementation, save to storage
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