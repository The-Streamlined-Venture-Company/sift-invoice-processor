/**
 * Document Processor Base Class
 * Abstract base for all document type processors
 */

import { logger } from './logger.js';
import { DocumentType } from './documentService.js';

export interface ProcessingResult {
  success: boolean;
  data: Record<string, any>;
  confidence: number;
  errors?: string[];
  warnings?: string[];
  metadata?: Record<string, any>;
}

export interface DocumentSchema {
  type: DocumentType;
  requiredFields: string[];
  optionalFields: string[];
  validationRules?: Record<string, any>;
  extractionPrompt?: string;
  confidenceThreshold?: number;
}

export abstract class DocumentProcessor {
  protected schema: DocumentSchema;
  protected type: DocumentType;

  constructor(schema: DocumentSchema) {
    this.schema = schema;
    this.type = schema.type;
  }

  /**
   * Main processing method - must be implemented by subclasses
   */
  abstract process(
    fileBuffer: Buffer,
    filename: string,
    options?: Record<string, any>
  ): Promise<ProcessingResult>;

  /**
   * Validate extracted data against schema
   */
  protected validate(data: Record<string, any>): { 
    isValid: boolean; 
    errors: string[]; 
    warnings: string[] 
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check required fields
    for (const field of this.schema.requiredFields) {
      if (!data[field] || data[field] === '') {
        errors.push(`Missing required field: ${field}`);
      }
    }

    // Check optional fields (just warnings)
    for (const field of this.schema.optionalFields) {
      if (!data[field]) {
        warnings.push(`Missing optional field: ${field}`);
      }
    }

    // Apply custom validation rules
    if (this.schema.validationRules) {
      const validationResults = this.applyValidationRules(data);
      errors.push(...validationResults.errors);
      warnings.push(...validationResults.warnings);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Apply custom validation rules
   */
  protected applyValidationRules(data: Record<string, any>): {
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!this.schema.validationRules) {
      return { errors, warnings };
    }

    for (const [field, rules] of Object.entries(this.schema.validationRules)) {
      const value = data[field];
      
      // Type validation
      if (rules.type && typeof value !== rules.type) {
        errors.push(`Field ${field} must be of type ${rules.type}`);
      }

      // Pattern validation
      if (rules.pattern && value) {
        const regex = new RegExp(rules.pattern);
        if (!regex.test(String(value))) {
          errors.push(`Field ${field} does not match required pattern`);
        }
      }

      // Range validation
      if (rules.min !== undefined && value < rules.min) {
        errors.push(`Field ${field} must be at least ${rules.min}`);
      }
      if (rules.max !== undefined && value > rules.max) {
        errors.push(`Field ${field} must be at most ${rules.max}`);
      }

      // Custom validator function
      if (rules.validator && typeof rules.validator === 'function') {
        const result = rules.validator(value, data);
        if (result !== true) {
          errors.push(typeof result === 'string' ? result : `Field ${field} validation failed`);
        }
      }
    }

    return { errors, warnings };
  }

  /**
   * Normalize extracted data
   */
  protected normalize(data: Record<string, any>): Record<string, any> {
    const normalized = { ...data };

    // Normalize dates
    if (normalized.date) {
      normalized.date = this.normalizeDate(normalized.date);
    }

    // Normalize amounts
    if (normalized.amount || normalized.total) {
      const amount = normalized.amount || normalized.total;
      const { value, currency } = this.normalizeAmount(amount);
      normalized.amount = value;
      normalized.currency = currency;
    }

    // Trim string fields
    for (const [key, value] of Object.entries(normalized)) {
      if (typeof value === 'string') {
        normalized[key] = value.trim();
      }
    }

    return normalized;
  }

  /**
   * Normalize date string to ISO format
   */
  protected normalizeDate(dateStr: any): string {
    if (!dateStr) return '';
    
    try {
      const date = new Date(dateStr);
      if (!isNaN(date.getTime())) {
        return date.toISOString().split('T')[0]; // YYYY-MM-DD
      }
    } catch {
      // Fall through
    }
    
    return String(dateStr);
  }

  /**
   * Normalize amount and extract currency
   */
  protected normalizeAmount(amountStr: any): { value: number; currency: string } {
    if (typeof amountStr === 'number') {
      return { value: amountStr, currency: 'USD' };
    }

    const str = String(amountStr);
    
    // Detect currency
    let currency = 'USD';
    if (str.includes('€')) currency = 'EUR';
    else if (str.includes('£')) currency = 'GBP';
    else if (str.includes('¥')) currency = 'JPY';
    else if (str.includes('$')) currency = 'USD';

    // Extract numeric value
    const cleanStr = str.replace(/[^0-9.-]/g, '');
    const value = parseFloat(cleanStr) || 0;

    return { value, currency };
  }

  /**
   * Calculate confidence score
   */
  protected calculateConfidence(
    data: Record<string, any>,
    validationResult: { isValid: boolean; errors: string[]; warnings: string[] }
  ): number {
    let confidence = 100;

    // Reduce confidence for validation errors
    confidence -= validationResult.errors.length * 10;
    
    // Reduce confidence for warnings
    confidence -= validationResult.warnings.length * 5;

    // Reduce confidence for missing optional fields
    const missingOptional = this.schema.optionalFields.filter(f => !data[f]);
    confidence -= missingOptional.length * 2;

    // Ensure confidence is between 0 and 100
    return Math.max(0, Math.min(100, confidence));
  }

  /**
   * Get extraction prompt for AI
   */
  getExtractionPrompt(): string {
    if (this.schema.extractionPrompt) {
      return this.schema.extractionPrompt;
    }

    // Build default prompt from schema
    const required = this.schema.requiredFields.join(', ');
    const optional = this.schema.optionalFields.join(', ');
    
    return `Extract the following information from this ${this.type} document:
    
Required fields: ${required}
Optional fields (if present): ${optional}

Return the data as a JSON object with these field names.`;
  }

  /**
   * Get schema information
   */
  getSchema(): DocumentSchema {
    return this.schema;
  }

  /**
   * Get document type
   */
  getType(): DocumentType {
    return this.type;
  }

  /**
   * Check if processor can handle a file
   */
  canProcess(filename: string, mimetype?: string): boolean {
    // Default implementation - check for PDF
    const isPdf = filename.toLowerCase().endsWith('.pdf') || 
                  mimetype === 'application/pdf';
    
    // Can be overridden by subclasses for specific requirements
    return isPdf;
  }

  /**
   * Pre-process file before extraction
   */
  protected async preProcess(
    fileBuffer: Buffer,
    filename: string
  ): Promise<Buffer> {
    // Default implementation returns buffer as-is
    // Can be overridden for specific preprocessing needs
    return fileBuffer;
  }

  /**
   * Post-process extracted data
   */
  protected async postProcess(
    data: Record<string, any>
  ): Promise<Record<string, any>> {
    // Default implementation returns data as-is
    // Can be overridden for specific post-processing needs
    return data;
  }

  /**
   * Generate metadata for the processed document
   */
  protected generateMetadata(
    filename: string,
    data: Record<string, any>,
    processingTime: number
  ): Record<string, any> {
    return {
      filename,
      documentType: this.type,
      processedAt: new Date().toISOString(),
      processingTimeMs: processingTime,
      fieldCount: Object.keys(data).length,
      requiredFieldsPresent: this.schema.requiredFields.filter(f => data[f]).length,
      optionalFieldsPresent: this.schema.optionalFields.filter(f => data[f]).length
    };
  }
}

export default DocumentProcessor;