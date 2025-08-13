/**
 * Invoice Processor
 * Specialized processor for invoice documents
 */

import { DocumentProcessor, DocumentSchema, ProcessingResult } from './documentProcessor.js';
import { DocumentType } from './documentService.js';
import { logger } from './logger.js';

// Invoice-specific schema
const invoiceSchema: DocumentSchema = {
  type: DocumentType.INVOICE,
  requiredFields: [
    'vendor',
    'total'
  ],
  optionalFields: [
    'invoice_number',
    'invoice_date',
    'due_date',
    'customer_name',
    'customer_address',
    'vendor_address',
    'line_items',
    'subtotal',
    'tax',
    'tax_rate',
    'discount',
    'payment_terms',
    'payment_method',
    'currency',
    'notes',
    'po_number',
    'reference_number'
  ],
  validationRules: {
    total: {
      type: 'number',
      min: 0,
      validator: (value: any) => {
        if (typeof value === 'number' && value >= 0) return true;
        return 'Total must be a positive number';
      }
    },
    invoice_date: {
      validator: (value: any) => {
        if (!value) return true; // Optional field
        const date = new Date(value);
        if (isNaN(date.getTime())) return 'Invalid date format';
        if (date > new Date()) return 'Invoice date cannot be in the future';
        return true;
      }
    },
    due_date: {
      validator: (value: any, data: any) => {
        if (!value) return true; // Optional field
        const dueDate = new Date(value);
        if (isNaN(dueDate.getTime())) return 'Invalid date format';
        
        if (data.invoice_date) {
          const invoiceDate = new Date(data.invoice_date);
          if (dueDate < invoiceDate) {
            return 'Due date cannot be before invoice date';
          }
        }
        return true;
      }
    },
    tax_rate: {
      type: 'number',
      min: 0,
      max: 100,
      validator: (value: any) => {
        if (value === undefined || value === null) return true; // Optional
        if (typeof value === 'number' && value >= 0 && value <= 100) return true;
        return 'Tax rate must be between 0 and 100';
      }
    }
  },
  extractionPrompt: `Extract invoice information from this document.

Focus on identifying:
- Vendor/Supplier name and address
- Customer/Bill-to name and address  
- Invoice number and date
- Due date and payment terms
- Line items with descriptions, quantities, and amounts
- Subtotal, tax, and total amounts
- Currency (if not USD)
- Any reference or PO numbers

Return as JSON with field names matching the schema.`,
  confidenceThreshold: 70
};

export class InvoiceProcessor extends DocumentProcessor {
  constructor() {
    super(invoiceSchema);
  }

  /**
   * Process invoice document
   */
  async process(
    fileBuffer: Buffer,
    filename: string,
    options?: Record<string, any>
  ): Promise<ProcessingResult> {
    const startTime = Date.now();
    
    try {
      logger.info('Processing invoice', { filename });

      // Pre-process if needed
      const processedBuffer = await this.preProcess(fileBuffer, filename);

      // Extract data using Mistral OCR
      const extractedData = await this.extractWithOCR(processedBuffer, filename);

      // Normalize the data
      const normalizedData = this.normalize(extractedData);

      // Enhance with calculated fields
      const enhancedData = this.enhanceInvoiceData(normalizedData);

      // Validate against schema
      const validationResult = this.validate(enhancedData);

      // Post-process
      const finalData = await this.postProcess(enhancedData);

      // Calculate confidence
      const confidence = this.calculateConfidence(finalData, validationResult);

      // Generate metadata
      const processingTime = Date.now() - startTime;
      const metadata = this.generateMetadata(filename, finalData, processingTime);

      return {
        success: validationResult.isValid,
        data: finalData,
        confidence,
        errors: validationResult.errors,
        warnings: validationResult.warnings,
        metadata
      };
    } catch (error) {
      logger.error('Invoice processing failed', error, { filename });
      
      return {
        success: false,
        data: {},
        confidence: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
        metadata: {
          filename,
          documentType: this.type,
          error: true
        }
      };
    }
  }

  /**
   * Extract data using Mistral OCR
   */
  private async extractWithOCR(
    fileBuffer: Buffer,
    filename: string
  ): Promise<Record<string, any>> {
    // Import the existing OCR service
    const { processInvoiceWithOCR } = await import('./mistralOCRService.js');
    
    // Process with OCR
    const result = await processInvoiceWithOCR(fileBuffer, filename);
    
    return result;
  }

  /**
   * Enhance invoice data with calculated fields
   */
  private enhanceInvoiceData(data: Record<string, any>): Record<string, any> {
    const enhanced = { ...data };

    // Calculate tax if we have subtotal and total but no tax
    if (enhanced.subtotal && enhanced.total && !enhanced.tax) {
      enhanced.tax = enhanced.total - enhanced.subtotal;
    }

    // Calculate tax rate if we have tax and subtotal
    if (enhanced.tax && enhanced.subtotal && !enhanced.tax_rate) {
      enhanced.tax_rate = (enhanced.tax / enhanced.subtotal) * 100;
    }

    // Calculate subtotal if we have total and tax but no subtotal
    if (enhanced.total && enhanced.tax && !enhanced.subtotal) {
      enhanced.subtotal = enhanced.total - enhanced.tax;
    }

    // Extract payment terms from notes if not explicitly set
    if (!enhanced.payment_terms && enhanced.notes) {
      const termsMatch = enhanced.notes.match(/net\s*(\d+)/i);
      if (termsMatch) {
        enhanced.payment_terms = `Net ${termsMatch[1]}`;
      }
    }

    // Ensure line items are properly formatted
    if (enhanced.line_items && Array.isArray(enhanced.line_items)) {
      enhanced.line_items = enhanced.line_items.map((item: any) => ({
        description: item.description || item.name || '',
        quantity: parseFloat(item.quantity) || 1,
        unit_price: parseFloat(item.unit_price) || parseFloat(item.price) || 0,
        amount: parseFloat(item.amount) || parseFloat(item.total) || 0
      }));
    }

    return enhanced;
  }

  /**
   * Invoice-specific validation
   */
  protected validate(data: Record<string, any>): { 
    isValid: boolean; 
    errors: string[]; 
    warnings: string[] 
  } {
    // Start with base validation
    const result = super.validate(data);

    // Add invoice-specific validations
    
    // Check if total matches line items sum (if line items exist)
    if (data.line_items && Array.isArray(data.line_items) && data.line_items.length > 0) {
      const calculatedTotal = data.line_items.reduce((sum: number, item: any) => {
        return sum + (parseFloat(item.amount) || 0);
      }, 0);

      const tax = parseFloat(data.tax) || 0;
      const expectedTotal = calculatedTotal + tax;
      const actualTotal = parseFloat(data.total) || 0;

      // Allow for small rounding differences (1% tolerance)
      const tolerance = actualTotal * 0.01;
      if (Math.abs(expectedTotal - actualTotal) > tolerance) {
        result.warnings.push(
          `Total amount (${actualTotal}) doesn't match calculated sum (${expectedTotal})`
        );
      }
    }

    // Warn if no invoice number
    if (!data.invoice_number) {
      result.warnings.push('Invoice number not found - this may cause duplicate processing');
    }

    // Warn if amounts are suspiciously high
    if (data.total > 1000000) {
      result.warnings.push('Total amount is unusually high - please verify');
    }

    return result;
  }

  /**
   * Post-process invoice data
   */
  protected async postProcess(data: Record<string, any>): Promise<Record<string, any>> {
    const processed = { ...data };

    // Ensure consistent field names
    if (processed.vendor_name && !processed.vendor) {
      processed.vendor = processed.vendor_name;
    }
    if (processed.supplier && !processed.vendor) {
      processed.vendor = processed.supplier;
    }

    // Format currency
    if (!processed.currency) {
      // Try to detect from total string if available
      const totalStr = String(processed.total_original || processed.total || '');
      if (totalStr.includes('€')) processed.currency = 'EUR';
      else if (totalStr.includes('£')) processed.currency = 'GBP';
      else if (totalStr.includes('¥')) processed.currency = 'JPY';
      else processed.currency = 'USD';
    }

    // Round numeric values to 2 decimal places
    ['total', 'subtotal', 'tax', 'discount'].forEach(field => {
      if (typeof processed[field] === 'number') {
        processed[field] = Math.round(processed[field] * 100) / 100;
      }
    });

    return processed;
  }

  /**
   * Check if this processor can handle the file
   */
  canProcess(filename: string, mimetype?: string): boolean {
    // Can process PDFs and common document formats
    const supportedExtensions = ['.pdf', '.doc', '.docx'];
    const supportedMimetypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    const hasValidExtension = supportedExtensions.some(ext => 
      filename.toLowerCase().endsWith(ext)
    );
    
    const hasValidMimetype = mimetype ? 
      supportedMimetypes.includes(mimetype) : false;

    return hasValidExtension || hasValidMimetype;
  }
}

// Export singleton instance
export const invoiceProcessor = new InvoiceProcessor();

export default invoiceProcessor;