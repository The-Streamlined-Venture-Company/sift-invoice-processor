/**
 * Unified Document Processing Utilities
 * Ensures consistent handling across all document types (invoices, contracts, receipts, etc.)
 */

// Types and Interfaces
export interface RawDocumentData {
  vendor?: string;
  vendor_name?: string;
  vendor_address?: string;
  invoice_number?: string;
  invoice_date?: string;
  due_date?: string;
  subtotal?: number | string;
  tax?: number | string;
  tax_amount?: number | string;
  total?: number | string;
  total_amount?: number | string;
  currency?: string;
  bank_account_number?: string;
  account_number?: string;
  bank_name?: string;
  bank?: string;
  sort_code?: string;
  swift_code?: string;
  customer_name?: string;
  customer_address?: string;
  customer_reference?: string;
  country?: string;
  description?: string;
  payment_terms?: string;
  po_number?: string;
  line_items?: Array<unknown>;
  custom_fields?: Record<string, unknown>;
  confidence?: number;
  confidence_explanation?: string;
  [key: string]: unknown;
}

export interface NormalizedDocumentData {
  document_type?: string;
  vendor: string | null;
  vendor_address: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  due_date: string | null;
  subtotal: number | string | null;
  tax: number | string | null;
  total: number | string | null;
  currency: string;
  account_number: string | null;
  bank: string | null;
  sort_code: string | null;
  swift_code: string | null;
  customer_name: string | null;
  customer_address: string | null;
  customer_reference: string | null;
  country: string | null;
  description: string | null;
  payment_terms: string | null;
  po_number: string | null;
  line_items: Array<unknown>;
  custom_fields: Record<string, unknown>;
}

export interface DocumentRecord {
  filename: string;
  document_type: string;
  data: NormalizedDocumentData;
  confidence: number;
  confidence_explanation: string;
}

export interface DocumentSummary {
  total_count: number;
  total_amount: number;
  currencies: Record<string, { count: number; total: number }>;
  vendors: string[];
  confidence_avg: number;
}

export type DocumentType = 'invoice' | 'contract' | 'receipt' | string;

/**
 * Normalize document data from various AI extraction results
 * @param document - Raw document data from AI
 * @param documentType - Type of document (invoice, contract, receipt, etc.)
 * @returns Normalized document data
 */
export function normalizeDocumentData(
  document: RawDocumentData, 
  documentType: DocumentType = 'invoice'
): NormalizedDocumentData {
  // Handle different document types
  if (documentType === 'invoice') {
    return normalizeInvoiceData(document);
  }
  
  // Default normalization for other document types
  return {
    document_type: documentType,
    ...document,
    custom_fields: document.custom_fields || {}
  } as NormalizedDocumentData;
}

/**
 * Normalize invoice-specific data
 * @param invoice - Raw invoice data from AI
 * @returns Normalized invoice data  
 */
function normalizeInvoiceData(invoice: RawDocumentData): NormalizedDocumentData {
  return {
    // Core fields
    vendor: invoice.vendor || invoice.vendor_name || null,
    vendor_address: invoice.vendor_address || null,
    invoice_number: invoice.invoice_number || null,
    invoice_date: invoice.invoice_date || null,
    due_date: invoice.due_date || null,
    
    // Financial fields
    subtotal: invoice.subtotal || null,
    tax: invoice.tax || invoice.tax_amount || null,
    total: invoice.total || invoice.total_amount || null,
    currency: invoice.currency || 'USD',
    
    // Banking fields - handle NOTFOUND and "-" values
    account_number: cleanBankingField(invoice.bank_account_number || invoice.account_number),
    bank: cleanBankingField(invoice.bank_name || invoice.bank),
    sort_code: invoice.sort_code || null,
    swift_code: invoice.swift_code || null,
    
    // Customer fields
    customer_name: invoice.customer_name || null,
    customer_address: invoice.customer_address || null,
    customer_reference: invoice.customer_reference || null,
    
    // Additional fields
    country: invoice.country || null,
    description: invoice.description || null,
    payment_terms: invoice.payment_terms || null,
    po_number: invoice.po_number || null,
    line_items: invoice.line_items || [],
    
    // Custom fields (passed through as-is)
    custom_fields: invoice.custom_fields || {}
  };
}

/**
 * Clean banking field values
 * @param value - Raw field value
 * @returns Cleaned value or null
 */
function cleanBankingField(value: string | number | null | undefined): string | null {
  if (!value) return null;
  const stringValue = String(value);
  if (stringValue === 'NOTFOUND' || stringValue === '-' || stringValue === 'null') return null;
  return stringValue;
}

/**
 * Create document record structure for database
 * @param document - Normalized document data
 * @param confidence - Confidence score
 * @param confidence_explanation - Explanation for confidence
 * @param filename - Source filename
 * @param documentType - Type of document
 * @returns Document record ready for database
 */
export function createDocumentRecord(
  document: NormalizedDocumentData, 
  confidence?: number, 
  confidence_explanation?: string, 
  filename?: string, 
  documentType: DocumentType = 'invoice'
): DocumentRecord {
  return {
    filename: filename || '',
    document_type: documentType,
    data: document,
    confidence: confidence || 95,
    confidence_explanation: confidence_explanation || 'Extracted with Sift AI Premium'
  };
}

/**
 * Legacy function for backward compatibility
 */
export function createInvoiceRecord(
  invoice: NormalizedDocumentData, 
  confidence?: number, 
  confidence_explanation?: string, 
  filename?: string
): DocumentRecord {
  return createDocumentRecord(invoice, confidence, confidence_explanation, filename, 'invoice');
}

/**
 * Process multiple documents from various sources
 * @param documents - Array of raw document data
 * @param sourceFilename - Source file name
 * @param documentType - Type of documents
 * @returns Array of processed document records
 */
export function processMultipleDocuments(
  documents: RawDocumentData[], 
  sourceFilename: string, 
  documentType: DocumentType = 'invoice'
): DocumentRecord[] {
  if (!documents || !Array.isArray(documents) || documents.length === 0) {
    return [];
  }
  
  return documents.map((document, index) => {
    const normalized = normalizeDocumentData(document, documentType);
    const filename = documents.length > 1 
      ? `${sourceFilename}_${documentType}_${index + 1}` 
      : sourceFilename;
    
    return createDocumentRecord(
      normalized,
      document.confidence,
      document.confidence_explanation,
      filename,
      documentType
    );
  });
}

/**
 * Determine if data represents a valid document
 * @param data - Document data to validate
 * @param documentType - Type of document
 * @returns True if valid document
 */
export function isValidDocument(data: RawDocumentData, documentType: DocumentType = 'invoice'): boolean {
  if (documentType === 'invoice') {
    return isValidInvoice(data);
  }
  
  // Generic validation for other document types
  return data && Object.keys(data).length > 0;
}

/**
 * Legacy function for backward compatibility
 */
function isValidInvoice(data: RawDocumentData): boolean {
  // Must have vendor and total at minimum
  const hasVendor = data.vendor || data.vendor_name;
  const hasTotal = data.total || data.total_amount;
  const hasMinimumConfidence = (data.confidence || 0) >= 50;
  
  return !!(hasVendor && hasTotal && hasMinimumConfidence);
}

/**
 * Create a summary for multiple invoice processing
 * @param invoices - Array of processed invoices
 * @returns Summary statistics
 */
export function createInvoiceSummary(invoices: DocumentRecord[]): DocumentSummary {
  if (!invoices || invoices.length === 0) {
    return {
      total_count: 0,
      total_amount: 0,
      currencies: {},
      vendors: [],
      confidence_avg: 0
    };
  }
  
  const summary = {
    total_count: invoices.length,
    total_amount: 0,
    currencies: {} as Record<string, { count: number; total: number }>,
    vendors: new Set<string>(),
    confidence_sum: 0
  };
  
  invoices.forEach(inv => {
    const data = inv.data;
    const currency = data.currency || 'USD';
    const total = parseFloat(String(data.total)) || 0;
    
    summary.total_amount += total;
    summary.confidence_sum += inv.confidence || 0;
    
    if (!summary.currencies[currency]) {
      summary.currencies[currency] = { count: 0, total: 0 };
    }
    summary.currencies[currency].count++;
    summary.currencies[currency].total += total;
    
    if (data.vendor) {
      summary.vendors.add(data.vendor);
    }
  });
  
  return {
    total_count: summary.total_count,
    total_amount: summary.total_amount,
    currencies: summary.currencies,
    vendors: Array.from(summary.vendors),
    confidence_avg: Math.round(summary.confidence_sum / summary.total_count)
  };
}

/**
 * Main invoice receipt scenarios:
 * 1. Single PDF with one invoice
 * 2. Single PDF with multiple invoices (long document)
 * 3. Email with multiple PDF attachments
 * 4. ZIP file containing multiple PDFs/images
 * 5. Email with mixed file types (PDFs, images, docs)
 * 
 * This module ensures consistent processing across all scenarios
 */

// Add legacy function for backward compatibility
export function processMultipleInvoices(invoices: RawDocumentData[], sourceFilename: string): DocumentRecord[] {
  return processMultipleDocuments(invoices, sourceFilename, 'invoice');
}

export default {
  // New document-agnostic functions
  normalizeDocumentData,
  createDocumentRecord,
  processMultipleDocuments,
  isValidDocument,
  
  // Legacy invoice-specific functions (for backward compatibility)
  normalizeInvoiceData,
  createInvoiceRecord,
  processMultipleInvoices,
  isValidInvoice,
  createInvoiceSummary
};