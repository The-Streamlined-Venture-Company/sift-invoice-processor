/**
 * Unified Invoice Processing Utilities
 * Ensures consistent handling across all invoice receipt scenarios
 */

/**
 * Normalize invoice data from various AI extraction results
 * @param {Object} invoice - Raw invoice data from AI
 * @returns {Object} Normalized invoice data
 */
export function normalizeInvoiceData(invoice) {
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
 * Create invoice record structure for database
 * @param {Object} invoice - Normalized invoice data
 * @param {number} confidence - Confidence score
 * @param {string} confidence_explanation - Explanation for confidence
 * @param {string} filename - Source filename
 * @returns {Object} Invoice record ready for database
 */
export function createInvoiceRecord(invoice, confidence, confidence_explanation, filename) {
  return {
    filename: filename,
    data: invoice,
    confidence: confidence || 95,
    confidence_explanation: confidence_explanation || 'Extracted with Sift AI Premium'
  };
}

/**
 * Process multiple invoices from various sources
 * @param {Array} invoices - Array of raw invoice data
 * @param {string} sourceFilename - Source file name
 * @returns {Array} Array of processed invoice records
 */
export function processMultipleInvoices(invoices, sourceFilename) {
  if (!invoices || !Array.isArray(invoices) || invoices.length === 0) {
    return [];
  }
  
  return invoices.map((invoice, index) => {
    const normalized = normalizeInvoiceData(invoice);
    const filename = invoices.length > 1 
      ? `${sourceFilename}_Invoice_${index + 1}` 
      : sourceFilename;
    
    return createInvoiceRecord(
      normalized,
      invoice.confidence,
      invoice.confidence_explanation,
      filename
    );
  });
}

/**
 * Determine if data represents a valid invoice
 * @param {Object} data - Invoice data to validate
 * @returns {boolean} True if valid invoice
 */
export function isValidInvoice(data) {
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

export default {
  normalizeInvoiceData,
  createInvoiceRecord,
  processMultipleInvoices,
  isValidInvoice,
  createInvoiceSummary
};