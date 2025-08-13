/**
 * Unified Document Processing Utilities
 * Ensures consistent handling across all document types (invoices, contracts, receipts, etc.)
 */

/**
 * Normalize document data from various AI extraction results
 * @param {Object} document - Raw document data from AI
 * @param {String} documentType - Type of document (invoice, contract, receipt, etc.)
 * @returns {Object} Normalized document data
 */
export function normalizeDocumentData(document, documentType = 'invoice') {
  // Handle different document types
  if (documentType === 'invoice') {
    return normalizeInvoiceData(document);
  }
  
  // Default normalization for other document types
  return {
    document_type: documentType,
    ...document,
    custom_fields: document.custom_fields || {}
  };
}

/**
 * Normalize invoice-specific data
 * @param {Object} invoice - Raw invoice data from AI
 * @returns {Object} Normalized invoice data  
 */
function normalizeInvoiceData(invoice) {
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
 * @param {string} value - Raw field value
 * @returns {string|null} Cleaned value or null
 */
function cleanBankingField(value) {
  if (!value) return null;
  if (value === 'NOTFOUND' || value === '-' || value === 'null') return null;
  return value;
}

/**
 * Create document record structure for database
 * @param {Object} document - Normalized document data
 * @param {number} confidence - Confidence score
 * @param {string} confidence_explanation - Explanation for confidence
 * @param {string} filename - Source filename
 * @param {string} documentType - Type of document
 * @returns {Object} Document record ready for database
 */
export function createDocumentRecord(document, confidence, confidence_explanation, filename, documentType = 'invoice') {
  return {
    filename: filename,
    document_type: documentType,
    data: document,
    confidence: confidence || 95,
    confidence_explanation: confidence_explanation || 'Extracted with Sift AI Premium'
  };
}

/**
 * Legacy function for backward compatibility
 */
export function createInvoiceRecord(invoice, confidence, confidence_explanation, filename) {
  return createDocumentRecord(invoice, confidence, confidence_explanation, filename, 'invoice');
}

/**
 * Process multiple documents from various sources
 * @param {Array} documents - Array of raw document data
 * @param {string} sourceFilename - Source file name
 * @param {string} documentType - Type of documents
 * @returns {Array} Array of processed document records
 */
export function processMultipleDocuments(documents, sourceFilename, documentType = 'invoice') {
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
 * @param {Object} data - Document data to validate
 * @param {string} documentType - Type of document
 * @returns {boolean} True if valid document
 */
export function isValidDocument(data, documentType = 'invoice') {
  if (documentType === 'invoice') {
    return isValidInvoice(data);
  }
  
  // Generic validation for other document types
  return data && Object.keys(data).length > 0;
}

/**
 * Legacy function for backward compatibility
 */
function isValidInvoice(data) {
  // Must have vendor and total at minimum
  const hasVendor = data.vendor || data.vendor_name;
  const hasTotal = data.total || data.total_amount;
  const hasMinimumConfidence = (data.confidence || 0) >= 50;
  
  return !!(hasVendor && hasTotal && hasMinimumConfidence);
}

/**
 * Create a summary for multiple invoice processing
 * @param {Array} invoices - Array of processed invoices
 * @returns {Object} Summary statistics
 */
export function createInvoiceSummary(invoices) {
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
    currencies: {},
    vendors: new Set(),
    confidence_sum: 0
  };
  
  invoices.forEach(inv => {
    const data = inv.data;
    const currency = data.currency || 'USD';
    const total = parseFloat(data.total) || 0;
    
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
export function processMultipleInvoices(invoices, sourceFilename) {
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