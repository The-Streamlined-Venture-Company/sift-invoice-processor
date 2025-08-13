/**
 * Extraction Service
 * Orchestrates document extraction from emails
 */

import { logger } from './logger.js';
import { documentService, DocumentType } from './documentService.js';
import { attachmentService, Attachment } from './attachmentService.js';
import { db } from '../repositories/database.repository.js';
import type { Invoice, Email } from '../repositories/database.repository.js';

export interface ExtractionResult {
  documentType: DocumentType;
  filename: string;
  data: Record<string, any>;
  confidence: number;
  metadata?: Record<string, any>;
}

export interface ExtractionOptions {
  documentTypes?: DocumentType[];
  minConfidence?: number;
  processImages?: boolean;
  ocrEnabled?: boolean;
  parallelProcessing?: boolean;
}

export class ExtractionService {
  private readonly DEFAULT_MIN_CONFIDENCE = 70;
  private readonly MAX_PARALLEL_EXTRACTIONS = 3;

  /**
   * Extract documents from email attachments
   */
  async extractFromEmail(
    emailId: string,
    attachments: Attachment[],
    options?: ExtractionOptions
  ): Promise<ExtractionResult[]> {
    const opts = {
      documentTypes: [DocumentType.INVOICE], // Default to invoice for now
      minConfidence: this.DEFAULT_MIN_CONFIDENCE,
      processImages: false,
      ocrEnabled: true,
      parallelProcessing: true,
      ...options
    };

    logger.info('Starting extraction', {
      emailId,
      attachmentCount: attachments.length,
      options: opts
    });

    // Filter for document attachments
    const documents = attachmentService.filterDocuments(attachments);
    
    if (documents.length === 0) {
      logger.info('No documents found in attachments', { emailId });
      return [];
    }

    // Process documents
    const results: ExtractionResult[] = [];
    
    if (opts.parallelProcessing) {
      // Process in parallel with concurrency limit
      const batches = this.createBatches(documents, this.MAX_PARALLEL_EXTRACTIONS);
      
      for (const batch of batches) {
        const batchResults = await Promise.all(
          batch.map(doc => this.extractDocument(doc, opts))
        );
        results.push(...batchResults.filter(r => r !== null) as ExtractionResult[]);
      }
    } else {
      // Process sequentially
      for (const doc of documents) {
        const result = await this.extractDocument(doc, opts);
        if (result) results.push(result);
      }
    }

    // Filter by confidence
    const filteredResults = results.filter(r => r.confidence >= opts.minConfidence);

    logger.info('Extraction completed', {
      emailId,
      totalDocuments: documents.length,
      extractedCount: results.length,
      passedConfidence: filteredResults.length
    });

    // Save results to database
    await this.saveExtractionResults(emailId, filteredResults);

    return filteredResults;
  }

  /**
   * Extract data from a single document
   */
  private async extractDocument(
    attachment: Attachment,
    options: ExtractionOptions
  ): Promise<ExtractionResult | null> {
    try {
      logger.debug('Extracting document', { 
        filename: attachment.filename,
        size: attachment.size 
      });

      // Use document service for extraction
      const result = await documentService.processDocument(
        attachment.buffer,
        attachment.filename
      );

      // Check if document type is allowed
      if (options.documentTypes && !options.documentTypes.includes(result.type)) {
        logger.debug('Document type not in allowed list', {
          filename: attachment.filename,
          type: result.type,
          allowed: options.documentTypes
        });
        return null;
      }

      return {
        documentType: result.type,
        filename: result.filename,
        data: result.extractedData,
        confidence: result.confidence,
        metadata: {
          originalFilename: attachment.filename,
          fileSize: attachment.size,
          mimetype: attachment.mimetype,
          extractionDate: new Date().toISOString()
        }
      };
    } catch (error) {
      logger.error('Failed to extract document', error, {
        filename: attachment.filename
      });
      return null;
    }
  }

  /**
   * Save extraction results to database
   */
  private async saveExtractionResults(
    emailId: string,
    results: ExtractionResult[]
  ): Promise<void> {
    try {
      // Convert to invoice format (for now, until we have generic document table)
      const invoices: Partial<Invoice>[] = results.map(result => ({
        email_id: emailId,
        filename: result.filename,
        data: result.data,
        confidence: result.confidence,
        confidence_explanation: `Extracted with ${result.confidence}% confidence`,
        document_type: result.documentType,
        reference_number: result.data.invoice_number || result.data.reference_number,
        document_date: result.data.invoice_date || result.data.date,
        parties: {
          vendor: result.data.vendor,
          customer: result.data.customer_name
        },
        metadata: result.metadata
      }));

      if (invoices.length > 0) {
        await db.invoices.createMultiple(invoices);
        
        // Update email with document info
        await db.emails.update(emailId, {
          document_types: [...new Set(results.map(r => r.documentType))],
          document_count: results.length
        });
      }
    } catch (error) {
      logger.error('Failed to save extraction results', error, { emailId });
      throw error;
    }
  }

  /**
   * Create batches for parallel processing
   */
  private createBatches<T>(items: T[], batchSize: number): T[][] {
    const batches: T[][] = [];
    
    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }
    
    return batches;
  }

  /**
   * Reprocess failed extractions
   */
  async reprocessFailed(emailId: string): Promise<ExtractionResult[]> {
    try {
      logger.info('Reprocessing failed extractions', { emailId });

      // Get email with attachments
      const email = await db.emails.findById(emailId);
      if (!email || !email.attachments) {
        logger.warn('Email not found or has no attachments', { emailId });
        return [];
      }

      // Process attachments
      const attachments = await attachmentService.processAttachments(email.attachments);
      
      // Extract with higher tolerance
      return this.extractFromEmail(emailId, attachments, {
        minConfidence: 50, // Lower threshold for reprocessing
        parallelProcessing: false // Sequential for debugging
      });
    } catch (error) {
      logger.error('Failed to reprocess extractions', error, { emailId });
      return [];
    }
  }

  /**
   * Get extraction statistics
   */
  async getStatistics(clientId?: string): Promise<any> {
    try {
      const filter = clientId ? { client_id: clientId } : {};
      const emails = await db.emails.findAll(filter);
      
      let totalDocuments = 0;
      const documentTypes = new Map<string, number>();
      const confidenceScores: number[] = [];

      for (const email of emails) {
        if (email.document_count) {
          totalDocuments += email.document_count;
        }
        
        if (email.document_types) {
          email.document_types.forEach(type => {
            documentTypes.set(type, (documentTypes.get(type) || 0) + 1);
          });
        }

        // Get invoices for confidence scores
        const invoices = await db.invoices.findByEmailId(email.id);
        invoices.forEach(inv => {
          if (inv.confidence) {
            confidenceScores.push(inv.confidence);
          }
        });
      }

      const avgConfidence = confidenceScores.length > 0
        ? confidenceScores.reduce((a, b) => a + b, 0) / confidenceScores.length
        : 0;

      return {
        totalEmails: emails.length,
        totalDocuments,
        documentTypes: Object.fromEntries(documentTypes),
        averageConfidence: Math.round(avgConfidence),
        processedToday: emails.filter(e => {
          const today = new Date().toDateString();
          return new Date(e.created_at).toDateString() === today;
        }).length
      };
    } catch (error) {
      logger.error('Failed to get extraction statistics', error);
      return {};
    }
  }

  /**
   * Validate extraction result
   */
  validateExtraction(result: ExtractionResult): boolean {
    // Check required fields based on document type
    const schema = documentService.getExtractionSchema(result.documentType);
    
    if (!schema.required) return true;

    for (const field of schema.required) {
      if (!result.data[field]) {
        logger.warn('Missing required field in extraction', {
          documentType: result.documentType,
          field,
          filename: result.filename
        });
        return false;
      }
    }

    return true;
  }

  /**
   * Enhance extraction with additional processing
   */
  async enhanceExtraction(result: ExtractionResult): Promise<ExtractionResult> {
    // Add any post-processing enhancement here
    // For example: currency conversion, date normalization, etc.
    
    // Normalize dates
    if (result.data.date) {
      result.data.normalized_date = this.normalizeDate(result.data.date);
    }

    // Extract currency if present
    if (result.data.total && typeof result.data.total === 'string') {
      const { amount, currency } = this.extractCurrency(result.data.total);
      result.data.total_amount = amount;
      result.data.currency = currency;
    }

    return result;
  }

  /**
   * Normalize date formats
   */
  private normalizeDate(dateStr: string): string {
    try {
      const date = new Date(dateStr);
      if (!isNaN(date.getTime())) {
        return date.toISOString().split('T')[0]; // YYYY-MM-DD
      }
    } catch {
      // Fall through
    }
    return dateStr;
  }

  /**
   * Extract currency from amount string
   */
  private extractCurrency(amountStr: string): { amount: number; currency: string } {
    const currencySymbols: Record<string, string> = {
      '$': 'USD',
      '€': 'EUR',
      '£': 'GBP',
      '¥': 'JPY'
    };

    let currency = 'USD'; // Default
    let cleanAmount = amountStr;

    // Check for currency symbols
    for (const [symbol, code] of Object.entries(currencySymbols)) {
      if (amountStr.includes(symbol)) {
        currency = code;
        cleanAmount = amountStr.replace(symbol, '');
        break;
      }
    }

    // Remove commas and spaces
    cleanAmount = cleanAmount.replace(/[,\s]/g, '');
    
    // Parse amount
    const amount = parseFloat(cleanAmount) || 0;

    return { amount, currency };
  }
}

// Export singleton instance
export const extractionService = new ExtractionService();

export default extractionService;