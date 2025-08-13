/**
 * Document Service - Future-proof abstraction layer
 * Currently handles invoices, ready for any document type
 */

import { logger } from './logger.js';

// Document types we'll support (start with invoice)
export enum DocumentType {
  INVOICE = 'invoice',
  CONTRACT = 'contract',      // Future
  RECEIPT = 'receipt',        // Future
  FORM = 'form',             // Future
  STATEMENT = 'statement',    // Future
  REPORT = 'report',         // Future
  UNKNOWN = 'unknown'
}

// Base document interface (all documents will have these)
export interface BaseDocument {
  type: DocumentType;
  filename: string;
  date?: string;
  parties?: {
    from?: string;
    to?: string;
  };
  amount?: number;
  currency?: string;
  confidence: number;
  extractedData: Record<string, any>;
}

// Invoice-specific interface (extends base)
export interface InvoiceDocument extends BaseDocument {
  type: DocumentType.INVOICE;
  invoice_number?: string;
  vendor?: string;
  customer_name?: string;
  due_date?: string;
  line_items?: any[];
  tax?: number;
  total?: number;
}

// Future document types (ready when needed)
export interface ContractDocument extends BaseDocument {
  type: DocumentType.CONTRACT;
  contract_number?: string;
  parties?: {
    party1?: string;
    party2?: string;
  };
  start_date?: string;
  end_date?: string;
  terms?: string[];
}

/**
 * Document processor that routes to specific handlers
 */
export class DocumentService {
  /**
   * Process any document type
   * For now, everything goes through invoice processing
   * Later, we'll route based on type
   */
  async processDocument(
    fileBuffer: Buffer,
    filename: string,
    documentType?: DocumentType
  ): Promise<BaseDocument> {
    // Detect document type if not provided
    const type = documentType || await this.detectDocumentType(fileBuffer, filename);
    
    logger.info('Processing document', { filename, type });

    // Route to appropriate processor
    switch (type) {
      case DocumentType.INVOICE:
        return this.processInvoice(fileBuffer, filename);
      
      // Future cases ready to add:
      // case DocumentType.CONTRACT:
      //   return this.processContract(fileBuffer, filename);
      // case DocumentType.RECEIPT:
      //   return this.processReceipt(fileBuffer, filename);
      
      default:
        // For now, treat everything as invoice
        return this.processInvoice(fileBuffer, filename);
    }
  }

  /**
   * Detect document type from content
   * This will get smarter over time
   */
  private async detectDocumentType(
    fileBuffer: Buffer,
    filename: string
  ): Promise<DocumentType> {
    // For now, everything is an invoice
    // Later, we'll use AI to detect:
    // - "INVOICE" text -> invoice
    // - "CONTRACT" or "AGREEMENT" -> contract
    // - "RECEIPT" -> receipt
    // - "Total Due" -> invoice
    // - Legal language -> contract
    
    return DocumentType.INVOICE;
  }

  /**
   * Process invoice (current functionality)
   */
  private async processInvoice(
    fileBuffer: Buffer,
    filename: string
  ): Promise<InvoiceDocument> {
    // Import existing invoice processor
    const { processInvoiceWithOCR } = await import('./mistralOCRService.js');
    
    const result = await processInvoiceWithOCR(fileBuffer, filename);
    
    // Transform to our document format
    return {
      type: DocumentType.INVOICE,
      filename,
      date: result.invoice_date,
      parties: {
        from: result.vendor,
        to: result.customer_name
      },
      amount: result.total,
      currency: result.currency,
      confidence: result.confidence || 95,
      invoice_number: result.invoice_number,
      vendor: result.vendor,
      customer_name: result.customer_name,
      due_date: result.due_date,
      line_items: result.line_items,
      tax: result.tax,
      total: result.total,
      extractedData: result
    };
  }

  /**
   * Future: Process contract
   */
  private async processContract(
    fileBuffer: Buffer,
    filename: string
  ): Promise<ContractDocument> {
    // Will be implemented when needed
    throw new Error('Contract processing not yet implemented');
  }

  /**
   * Get extraction schema for document type
   * Tells AI what fields to look for
   */
  getExtractionSchema(type: DocumentType): Record<string, any> {
    switch (type) {
      case DocumentType.INVOICE:
        return {
          required: ['vendor', 'total'],
          optional: ['invoice_number', 'date', 'customer_name', 'line_items'],
          financial: true,
          parties: ['vendor', 'customer']
        };
      
      case DocumentType.CONTRACT:
        return {
          required: ['parties', 'date'],
          optional: ['terms', 'duration', 'signatures'],
          financial: false,
          parties: ['party1', 'party2']
        };
      
      default:
        return {
          required: [],
          optional: ['date', 'parties', 'amount'],
          financial: false,
          parties: []
        };
    }
  }

  /**
   * Check if a document type is supported
   */
  isTypeSupported(type: DocumentType): boolean {
    // For now, only invoice
    // Add more as we implement them
    return type === DocumentType.INVOICE;
  }

  /**
   * Get UI configuration for document type
   * Tells frontend how to display this document
   */
  getUIConfig(type: DocumentType): Record<string, any> {
    switch (type) {
      case DocumentType.INVOICE:
        return {
          icon: '📄',
          color: 'blue',
          displayFields: ['invoice_number', 'vendor', 'total', 'date'],
          detailView: 'InvoiceDetail',
          listView: 'InvoiceList'
        };
      
      case DocumentType.CONTRACT:
        return {
          icon: '📜',
          color: 'purple',
          displayFields: ['contract_number', 'parties', 'date'],
          detailView: 'ContractDetail',
          listView: 'ContractList'
        };
      
      default:
        return {
          icon: '📋',
          color: 'gray',
          displayFields: ['filename', 'date'],
          detailView: 'GenericDetail',
          listView: 'GenericList'
        };
    }
  }
}

// Export singleton instance
export const documentService = new DocumentService();

// Keep backward compatibility
export const processInvoice = (fileBuffer: Buffer, filename: string) => 
  documentService.processDocument(fileBuffer, filename, DocumentType.INVOICE);

export default documentService;