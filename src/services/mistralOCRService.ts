/**
 * Mistral OCR Service
 * Handles PDF text extraction and invoice data processing using Mistral AI
 */

import { Mistral } from '@mistralai/mistralai';
import { Config } from '../config/config.service';
import { logger } from './loggingService';
import { convertPDFToImages } from '../utils/pdfToImage';
import type {
  MistralOCROptions,
  MistralOCRResult,
  MistralInvoice,
  OCRResponse,
  ExtractionResult,
  VisionProcessingOptions
} from '../types/mistral';

// Initialize Mistral client
const mistralClient = new Mistral({
  apiKey: Config.get('mistral').apiKey
});

/**
 * Main entry point for processing PDFs with Mistral OCR
 */
export async function processWithMistralOCR(
  pdfBuffer: Buffer,
  filename: string,
  options: MistralOCROptions = {}
): Promise<MistralOCRResult> {
  const startTime = Date.now();
  
  try {
    logger.info(`Processing ${filename} with Mistral OCR`, {
      fileSize: `${(pdfBuffer.length / 1024 / 1024).toFixed(2)} MB`
    });

    // Step 1: Extract text from PDF using OCR
    const ocrResponse = await extractTextWithOCR(pdfBuffer, filename);
    
    if (!ocrResponse.success || !ocrResponse.text) {
      throw new Error(ocrResponse.error || 'OCR extraction failed');
    }

    const extractedText = ocrResponse.text;
    const pageCount = ocrResponse.pages?.length || 0;

    // Step 2: Check if we need vision processing (for masked content)
    const needsVision = checkIfNeedsVisionProcessing(extractedText);
    
    if (needsVision) {
      logger.info('Privacy masking detected, using vision model');
      return await processWithVision(pdfBuffer, filename, options);
    }

    // Step 3: Extract invoice data from text
    const invoices = await extractInvoicesFromText(extractedText, options.customFields);

    // Step 4: Calculate costs
    const usage = calculateUsage(pageCount, extractedText.length);

    const processingTime = Date.now() - startTime;
    logger.info(`OCR processing complete`, {
      processingTime: `${processingTime}ms`,
      pageCount,
      invoiceCount: invoices.invoices.length,
      totalCost: `$${usage.totalCost.toFixed(4)}`
    });

    return {
      success: true,
      invoices: invoices.invoices,
      usage,
      processingTime,
      pageCount
    };

  } catch (error: any) {
    logger.error('Mistral OCR processing failed', error);
    
    return {
      success: false,
      error: error.message,
      processingTime: Date.now() - startTime
    };
  }
}

/**
 * Extract text from PDF using Mistral OCR API
 */
async function extractTextWithOCR(
  pdfBuffer: Buffer,
  filename: string
): Promise<OCRResponse> {
  const base64Pdf = pdfBuffer.toString('base64');
  const dataUrl = `data:application/pdf;base64,${base64Pdf}`;
  
  const maxRetries = Config.get('mistral').maxRetries;
  let retries = 0;

  while (retries <= maxRetries) {
    try {
      const response = await mistralClient.chat.complete({
        model: Config.get('mistral').ocrModel,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract all text from this document. Return the complete text content.'
            },
            {
              type: 'image_url',
              image_url: dataUrl
            }
          ]
        }],
        temperature: 0.1,
        max_tokens: 32000
      });

      const extractedText = response.choices?.[0]?.message?.content || '';
      
      return {
        success: true,
        text: extractedText,
        usageInfo: response.usage
      };

    } catch (error: any) {
      const isRetryable = error.message?.includes('timeout') || 
                         error.message?.includes('unavailable') ||
                         error.code === 'ECONNRESET';
      
      if (isRetryable && retries < maxRetries) {
        const waitTime = Config.get('mistral').retryDelay * (retries + 1);
        logger.warn(`OCR retry ${retries + 1}/${maxRetries} after ${waitTime}ms`);
        await sleep(waitTime);
        retries++;
      } else {
        throw error;
      }
    }
  }

  return { success: false, error: 'Max retries exceeded' };
}

/**
 * Extract invoice data from OCR text
 */
async function extractInvoicesFromText(
  ocrText: string,
  customFields?: any[]
): Promise<ExtractionResult> {
  const config = Config.get('mistral');
  const maxChunkSize = config.maxChunkSize;

  // Handle large texts by chunking
  if (ocrText.length > maxChunkSize) {
    return await processLargeText(ocrText, customFields);
  }

  // Build extraction prompt
  const prompt = buildExtractionPrompt(ocrText, customFields);

  try {
    const response = await mistralClient.chat.complete({
      model: config.extractionModel,
      messages: [{
        role: 'user',
        content: prompt
      }],
      temperature: 0.1,
      max_tokens: 8000,
      response_format: { type: 'json_object' }
    });

    const content = response.choices?.[0]?.message?.content || '{}';
    const extractedData = JSON.parse(content);

    // Validate and normalize the extracted data
    const invoices = normalizeInvoices(extractedData.invoices || []);

    return {
      invoices,
      confidence: extractedData.confidence || 95,
      confidence_explanation: extractedData.confidence_explanation
    };

  } catch (error: any) {
    logger.error('Invoice extraction failed', error);
    return {
      invoices: [],
      confidence: 0,
      confidence_explanation: 'Failed to extract invoice data'
    };
  }
}

/**
 * Process large text in chunks
 */
async function processLargeText(
  ocrText: string,
  customFields?: any[]
): Promise<ExtractionResult> {
  const config = Config.get('mistral');
  const chunkSize = config.maxChunkSize;
  const overlap = 500; // Characters to overlap between chunks
  
  const allInvoices: MistralInvoice[] = [];
  let chunkNum = 0;

  for (let i = 0; i < ocrText.length; i += chunkSize - overlap) {
    chunkNum++;
    const chunk = ocrText.substring(i, i + chunkSize);
    
    logger.info(`Processing chunk ${chunkNum}`, {
      start: i,
      end: Math.min(i + chunkSize, ocrText.length)
    });

    const result = await extractInvoicesFromText(chunk, customFields);
    
    // Deduplicate invoices based on invoice number
    for (const invoice of result.invoices) {
      const isDuplicate = allInvoices.some(
        existing => existing.invoice_number === invoice.invoice_number &&
                   invoice.invoice_number !== undefined
      );
      
      if (!isDuplicate) {
        allInvoices.push(invoice);
      }
    }
  }

  return {
    invoices: allInvoices,
    confidence: 85,
    confidence_explanation: `Extracted from large document in ${chunkNum} chunks`
  };
}

/**
 * Build extraction prompt
 */
function buildExtractionPrompt(ocrText: string, customFields?: any[]): string {
  let prompt = `You are an expert invoice data extractor. Analyze the following OCR text and extract all invoice information.

IMPORTANT: There may be MULTIPLE invoices in this text. Extract data for EACH invoice found.

OCR TEXT:
${ocrText}

For EACH invoice found, extract:
- invoice_number
- invoice_date (YYYY-MM-DD format)
- due_date (YYYY-MM-DD format)
- vendor (company name issuing the invoice)
- vendor_address
- customer_name (who is being billed)
- customer_address
- total (total amount including tax)
- subtotal (amount before tax)
- tax_amount
- currency (3-letter code)
- payment_terms
- description (brief summary of what the invoice is for)
- bank_account_number (vendor's account, 8 digits typical)
- bank_name
- sort_code (format: XX-XX-XX)
- swift_code
- country
- line_items (array of items with description, quantity, unit_price, total)`;

  if (customFields && customFields.length > 0) {
    prompt += '\n\nAlso extract these custom fields:\n';
    customFields.forEach(field => {
      prompt += `- ${field.name}: ${field.description || field.type}\n`;
    });
  }

  prompt += `

Return JSON in this exact format:
{
  "invoices": [
    {
      "invoice_number": "string",
      "invoice_date": "YYYY-MM-DD",
      "vendor": "string",
      // ... all other fields
    }
  ],
  "confidence": 0-100,
  "confidence_explanation": "explanation if confidence < 100"
}

IMPORTANT: 
- Use null for missing fields, not "NOTFOUND" or empty strings
- Ensure dates are in YYYY-MM-DD format
- Currency should be 3-letter ISO code (GBP, EUR, USD, etc.)
- Include ALL invoices found in the text`;

  return prompt;
}

/**
 * Process with vision model for masked content
 */
async function processWithVision(
  pdfBuffer: Buffer,
  filename: string,
  options: MistralOCROptions
): Promise<MistralOCRResult> {
  try {
    // Convert PDF to images
    const images = await convertPDFToImages(pdfBuffer);
    logger.info(`Converted PDF to ${images.length} images for vision processing`);

    const allInvoices: MistralInvoice[] = [];

    for (let i = 0; i < images.length; i++) {
      const imageDataUrl = `data:image/png;base64,${images[i].data}`;
      
      const response = await mistralClient.chat.complete({
        model: Config.get('mistral').visionModel,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract all invoice data from this image. Return structured JSON with all invoice fields.'
            },
            {
              type: 'image_url',
              image_url: imageDataUrl
            }
          ]
        }],
        temperature: 0.1,
        response_format: { type: 'json_object' }
      });

      const content = response.choices?.[0]?.message?.content || '{}';
      const pageData = JSON.parse(content);
      
      if (pageData.invoice) {
        allInvoices.push(pageData.invoice);
      }
    }

    const usage = calculateUsage(images.length, 0);

    return {
      success: true,
      invoices: allInvoices,
      usage,
      pageCount: images.length
    };

  } catch (error: any) {
    logger.error('Vision processing failed', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Check if text needs vision processing (has privacy masking)
 */
function checkIfNeedsVisionProcessing(text: string): boolean {
  const maskingPatterns = [
    /\*{10,}/g,           // Ten or more asterisks
    /_{10,}/g,            // Ten or more underscores  
    /X{10,}/g,            // Ten or more X's
    /REDACTED/gi,         // Word "REDACTED"
    /MASKED/gi,           // Word "MASKED"
    /\[PRIVATE\]/gi,      // [PRIVATE] tags
  ];

  return maskingPatterns.some(pattern => pattern.test(text));
}

/**
 * Normalize extracted invoices
 */
function normalizeInvoices(invoices: any[]): MistralInvoice[] {
  return invoices.map(invoice => ({
    ...invoice,
    // Normalize vendor name
    vendor: invoice.vendor || invoice.vendor_name || invoice.supplier,
    // Normalize total
    total: invoice.total || invoice.total_amount || invoice.amount,
    // Normalize dates
    invoice_date: normalizeDate(invoice.invoice_date || invoice.date),
    due_date: normalizeDate(invoice.due_date),
    // Normalize currency
    currency: normalizeCurrency(invoice.currency),
    // Clean up NOTFOUND values
    bank_account_number: cleanValue(invoice.bank_account_number || invoice.account_number),
    bank_name: cleanValue(invoice.bank_name || invoice.bank),
    sort_code: cleanValue(invoice.sort_code),
    swift_code: cleanValue(invoice.swift_code || invoice.bic)
  }));
}

/**
 * Calculate usage and costs
 */
function calculateUsage(pageCount: number, textLength: number) {
  const config = Config.get('mistral');
  
  const ocrCost = pageCount * config.ocrCostPerPage;
  const extractionTokens = textLength / 4; // Rough estimate
  const extractionCost = (extractionTokens / 1000000) * config.extractionCostPerMillionTokens;
  
  return {
    ocrPages: pageCount,
    ocrCost,
    extractionTokens,
    extractionCost,
    totalCost: ocrCost + extractionCost
  };
}

/**
 * Helper functions
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function normalizeDate(date: string | undefined): string | undefined {
  if (!date) return undefined;
  // Add date normalization logic here
  return date;
}

function normalizeCurrency(currency: string | undefined): string | undefined {
  if (!currency) return undefined;
  return currency.toUpperCase().substring(0, 3);
}

function cleanValue(value: string | undefined): string | undefined {
  if (!value || value === 'NOTFOUND' || value === 'N/A') {
    return undefined;
  }
  return value;
}

/**
 * Export for testing
 */
export async function testOCR(pdfPath: string): Promise<void> {
  const fs = await import('fs/promises');
  const path = await import('path');
  
  try {
    const pdfBuffer = await fs.readFile(pdfPath);
    const filename = path.basename(pdfPath);
    
    console.log(`Testing OCR with: ${filename}`);
    const result = await processWithMistralOCR(pdfBuffer, filename);
    
    if (result.success) {
      console.log('✅ OCR test successful');
      console.log(`   Invoices found: ${result.invoices?.length || 0}`);
      console.log(`   Processing time: ${result.processingTime}ms`);
      
      const resultsPath = pdfPath.replace('.pdf', '_ocr_results.json');
      await fs.writeFile(resultsPath, JSON.stringify(result, null, 2));
      console.log(`💾 Results saved to: ${resultsPath}`);
    } else {
      console.log('❌ OCR test failed:', result.error);
    }
  } catch (error) {
    console.error('Test failed:', error);
  }
}