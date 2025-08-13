/**
 * Mistral AI Service for Document Processing
 * Uses Pixtral vision models for OCR and document understanding
 */

import { Mistral } from '@mistralai/mistralai';
import dotenv from 'dotenv';
import { pdf } from 'pdf-to-img';
import fs from 'fs/promises';
import { logProcessingEvent, EventTypes } from './loggingService.js';
import { logger } from './logger.js';

dotenv.config();

const mistralClient = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY || ''
});

// Available Mistral vision models
export const MISTRAL_MODELS = {
  PIXTRAL_12B: 'pixtral-12b-latest',
  PIXTRAL_LARGE: 'pixtral-large-latest',
  MISTRAL_MEDIUM: 'mistral-medium-latest',
  MISTRAL_SMALL: 'mistral-small-latest'
} as const;

// Default model for document processing
// Using 12B for better performance with large documents
const DEFAULT_MODEL = MISTRAL_MODELS.PIXTRAL_12B;

interface CustomField {
  name: string;
  type?: string;
  description?: string;
}

interface LineItem {
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

interface Invoice {
  invoice_number: string | null;
  invoice_date: string | null;
  due_date: string | null;
  vendor_name: string | null;
  vendor_address: string | null;
  customer_name: string | null;
  customer_address: string | null;
  currency: string | null;
  line_items: LineItem[];
  subtotal: number | null;
  tax_amount: number | null;
  tax_rate: number | null;
  total_amount: number | null;
  payment_terms: string | null;
  po_number: string | null;
  account_number: string | null;
  bank_name: string | null;
  bank?: string | null;
  country: string | null;
  description: string | null;
  custom_fields?: Record<string, any>;
  page_numbers?: number[];
}

interface ExtractedData {
  invoices: Invoice[];
  confidence: number;
  confidence_explanation: string;
}

interface ExtractionResult {
  success: boolean;
  data?: ExtractedData;
  error?: string;
  model: string;
  processingTime?: number;
  tokenUsage?: any;
}

interface ProcessedInvoice extends Partial<Invoice> {
  extraction_method: string;
  model: string;
}

interface ProcessingResult {
  success: boolean;
  invoices?: ProcessedInvoice[];
  confidence?: number;
  confidence_explanation?: string;
  processingTime?: number;
  tokenUsage?: any;
  pageCount?: number;
  error?: string;
}

interface ProcessingOptions {
  customFields?: CustomField[];
}

/**
 * Convert PDF to images for Mistral processing
 */
async function pdfToImages(pdfBuffer: Buffer, filename: string): Promise<string[]> {
  try {
    logger.info(`📄 Converting PDF to images: ${filename}`);
    
    const images: string[] = [];
    // Lower resolution for large PDFs to avoid timeouts
    const document = await pdf(pdfBuffer, { scale: 1.0 });
    
    for await (const image of document) {
      // Convert to base64
      const base64Image = image.toString('base64');
      images.push(base64Image);
      logger.info(`   ✅ Converted page ${images.length}`);
      
      // Limit to 4 images for large documents to avoid timeouts
      if (images.length >= 4) {
        logger.info('   ⚠️ Limiting to 4 pages for large documents');
        break;
      }
    }
    
    logger.info(`✅ Converted ${images.length} pages to images`);
    return images;
    
  } catch (error) {
    logger.error('Error converting PDF to images:', error);
    throw error;
  }
}

/**
 * Extract invoice data using Mistral vision model
 */
async function extractWithMistral(
  base64Images: string[], 
  filename: string, 
  customFields: CustomField[] = []
): Promise<ExtractionResult> {
  try {
    logger.info(`🤖 Processing with Mistral ${DEFAULT_MODEL}...`);
    
    // Build the prompt for invoice extraction
    let prompt = `You are an expert invoice data extractor. Analyze these document images and extract ALL invoice information.

IMPORTANT: This document may contain MULTIPLE INVOICES. Carefully identify and extract each invoice separately.

For EACH invoice found, extract:
- Invoice number
- Invoice date (in YYYY-MM-DD format)
- Due date (in YYYY-MM-DD format)
- Vendor/supplier name
- Vendor address
- Customer/bill to name
- Customer address
- Currency (GBP, USD, EUR, etc.)
- Line items (description, quantity, unit price, total)
- Subtotal
- Tax/VAT amount and rate
- Total amount
- Payment terms
- Any reference numbers (PO number, etc.)
- Account number (CRITICAL - customer account number, client number, reference number - check entire document)
- Bank name (CRITICAL - bank name from payment details, check for Barclays, HSBC, Lloyds, etc.)
- Country (vendor or customer country)
- Description (Generate a brief description of what this invoice is for based on line items)`;

    // Add custom fields if provided
    if (customFields && customFields.length > 0) {
      prompt += '\n\nAlso extract these custom fields:\n';
      customFields.forEach(field => {
        prompt += `- ${field.name}: ${field.description || field.type}\n`;
      });
    }

    prompt += `

Return the data in this exact JSON format:
{
  "invoices": [
    {
      "invoice_number": "string",
      "invoice_date": "YYYY-MM-DD",
      "due_date": "YYYY-MM-DD",
      "vendor_name": "string",
      "vendor_address": "string",
      "customer_name": "string",
      "customer_address": "string",
      "currency": "string",
      "line_items": [
        {
          "description": "string",
          "quantity": number,
          "unit_price": number,
          "total": number
        }
      ],
      "subtotal": number,
      "tax_amount": number,
      "tax_rate": number,
      "total_amount": number,
      "payment_terms": "string",
      "po_number": "string",
      "account_number": "string (REQUIRED - use 'NOTFOUND' if not present)",
      "bank_name": "string (REQUIRED - use 'NOTFOUND' if not present)",
      "country": "string or null",
      "description": "string (brief description of invoice contents)",
      "custom_fields": {},
      "page_numbers": [1, 2]
    }
  ],
  "confidence": 0-100,
  "confidence_explanation": "string explaining confidence level"
}

If you cannot find a field, use null. Be precise with numbers and dates.`;

    // Build the message content with images (Mistral format)
    const messageContent: any[] = [
      { type: 'text', text: prompt }
    ];
    
    // Add each image to the message
    base64Images.forEach((base64Image, index) => {
      messageContent.push({
        type: 'image_url',
        imageUrl: `data:image/png;base64,${base64Image}`  // Note: imageUrl not image_url
      });
    });
    
    // Call Mistral API
    const startTime = Date.now();
    const response = await mistralClient.chat.complete({
      model: DEFAULT_MODEL,
      messages: [
        {
          role: 'user',
          content: messageContent
        }
      ],
      temperature: 0.1, // Low temperature for consistent extraction
      responseFormat: { type: 'json_object' }
    });
    
    const processingTime = Date.now() - startTime;
    logger.info(`✅ Mistral processing complete in ${processingTime}ms`);
    
    // Parse the response
    let result = response.choices[0].message.content;
    
    // Remove markdown code blocks if present
    if (typeof result === 'string') {
      if (result.includes('```json')) {
        result = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      } else if (result.includes('```')) {
        result = result.replace(/```\n?/g, '').trim();
      }
    }
    
    const extractedData: ExtractedData = JSON.parse(result as string);
    
    // Log token usage
    if (response.usage) {
      logger.info(`📊 Token Usage:`);
      logger.info(`   Input tokens: ${response.usage.promptTokens}`);
      logger.info(`   Output tokens: ${response.usage.completionTokens}`);
      logger.info(`   Total tokens: ${response.usage.totalTokens}`);
    }
    
    return {
      success: true,
      data: extractedData,
      model: DEFAULT_MODEL,
      processingTime,
      tokenUsage: response.usage
    };
    
  } catch (error: any) {
    logger.error('Error in Mistral extraction:', error);
    return {
      success: false,
      error: error.message,
      model: DEFAULT_MODEL
    };
  }
}

/**
 * Process a PDF with Mistral vision model
 */
export async function processWithMistral(
  pdfBuffer: Buffer, 
  filename: string, 
  options: ProcessingOptions = {}
): Promise<ProcessingResult> {
  try {
    logger.info(`🎯 Processing ${filename} with Mistral...`);
    
    // Convert PDF to images
    const images = await pdfToImages(pdfBuffer, filename);
    
    if (images.length === 0) {
      throw new Error('No images extracted from PDF');
    }
    
    // Extract data with Mistral
    const extractionResult = await extractWithMistral(
      images,
      filename,
      options.customFields
    );
    
    if (!extractionResult.success || !extractionResult.data) {
      throw new Error(extractionResult.error || 'Mistral extraction failed');
    }
    
    const { invoices, confidence, confidence_explanation } = extractionResult.data;
    
    logger.info(`📊 Mistral Results:`);
    logger.info(`   Invoices found: ${invoices?.length || 0}`);
    logger.info(`   Confidence: ${confidence}%`);
    logger.info(`   Explanation: ${confidence_explanation}`);
    
    // Transform to our standard format
    const processedInvoices: ProcessedInvoice[] = invoices?.map(invoice => ({
      // Core fields
      invoice_number: invoice.invoice_number,
      invoice_date: invoice.invoice_date,
      due_date: invoice.due_date,
      vendor_name: invoice.vendor_name,
      vendor_address: invoice.vendor_address,
      customer_name: invoice.customer_name,
      customer_address: invoice.customer_address,
      currency: invoice.currency,
      total_amount: invoice.total_amount,
      subtotal: invoice.subtotal,
      tax_amount: invoice.tax_amount,
      tax_rate: invoice.tax_rate,
      payment_terms: invoice.payment_terms,
      po_number: invoice.po_number,
      
      // Additional important fields
      account_number: invoice.account_number !== 'NOTFOUND' ? invoice.account_number : null,
      bank: invoice.bank_name !== 'NOTFOUND' ? invoice.bank_name : (invoice.bank !== 'NOTFOUND' ? invoice.bank : null),
      country: invoice.country || null,
      description: invoice.description || null,
      
      // Line items
      line_items: invoice.line_items,
      
      // Custom fields
      custom_fields: invoice.custom_fields,
      
      // Metadata
      page_numbers: invoice.page_numbers,
      extraction_method: 'mistral',
      model: DEFAULT_MODEL
    })) || [];
    
    return {
      success: true,
      invoices: processedInvoices,
      confidence,
      confidence_explanation,
      processingTime: extractionResult.processingTime,
      tokenUsage: extractionResult.tokenUsage,
      pageCount: images.length
    };
    
  } catch (error: any) {
    logger.error('❌ Mistral processing error:', error);
    return {
      success: false,
      error: error.message,
      invoices: []
    };
  }
}

/**
 * Process a single image with Mistral
 */
export async function processImageWithMistral(
  imageBuffer: Buffer, 
  filename: string, 
  options: ProcessingOptions = {}
): Promise<ProcessingResult> {
  try {
    logger.info(`🖼️ Processing image ${filename} with Mistral...`);
    
    const base64Image = imageBuffer.toString('base64');
    const extractionResult = await extractWithMistral(
      [base64Image],
      filename,
      options.customFields
    );
    
    if (!extractionResult.success || !extractionResult.data) {
      throw new Error(extractionResult.error || 'Mistral extraction failed');
    }
    
    return {
      success: true,
      ...extractionResult.data,
      processingTime: extractionResult.processingTime,
      tokenUsage: extractionResult.tokenUsage
    };
    
  } catch (error: any) {
    logger.error('❌ Mistral image processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Test Mistral connection and model availability
 */
export async function testMistralConnection(): Promise<{ success: boolean; model?: string; message?: string; error?: string }> {
  try {
    logger.info('🔍 Testing Mistral connection...');
    
    const response = await mistralClient.chat.complete({
      model: DEFAULT_MODEL,
      messages: [
        {
          role: 'user',
          content: 'Hello, please confirm you can process images.'
        }
      ],
      maxTokens: 50
    });
    
    if (response.choices && response.choices.length > 0) {
      logger.info('✅ Mistral connection successful');
      logger.info(`   Model: ${DEFAULT_MODEL}`);
      logger.info(`   Response: ${response.choices[0].message.content}`);
      return {
        success: true,
        model: DEFAULT_MODEL,
        message: response.choices[0].message.content as string
      };
    }
    
    throw new Error('No response from Mistral');
    
  } catch (error: any) {
    logger.error('❌ Mistral connection test failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Compare Mistral with other AI providers
 */
export async function compareMistralWithAnthropic(
  pdfBuffer: Buffer, 
  filename: string, 
  anthropicResult: any
): Promise<any> {
  try {
    logger.info('📊 Comparing Mistral with Anthropic...');
    
    const mistralResult = await processWithMistral(pdfBuffer, filename);
    
    const comparison = {
      mistral: {
        success: mistralResult.success,
        invoiceCount: mistralResult.invoices?.length || 0,
        confidence: mistralResult.confidence,
        processingTime: mistralResult.processingTime,
        tokenUsage: mistralResult.tokenUsage
      },
      anthropic: {
        success: anthropicResult.success,
        invoiceCount: anthropicResult.invoices?.length || 0,
        confidence: anthropicResult.confidence,
        processingTime: anthropicResult.processingTime
      }
    };
    
    logger.info('\n📈 Comparison Results:');
    logger.info('━'.repeat(50));
    logger.info('Mistral:');
    logger.info(`  Success: ${comparison.mistral.success}`);
    logger.info(`  Invoices: ${comparison.mistral.invoiceCount}`);
    logger.info(`  Confidence: ${comparison.mistral.confidence}%`);
    logger.info(`  Time: ${comparison.mistral.processingTime}ms`);
    logger.info('\nAnthropic:');
    logger.info(`  Success: ${comparison.anthropic.success}`);
    logger.info(`  Invoices: ${comparison.anthropic.invoiceCount}`);
    logger.info(`  Confidence: ${comparison.anthropic.confidence}%`);
    logger.info(`  Time: ${comparison.anthropic.processingTime}ms`);
    logger.info('━'.repeat(50));
    
    return comparison;
    
  } catch (error: any) {
    logger.error('Error in comparison:', error);
    return { error: error.message };
  }
}

// Export for use in other services
export default {
  processWithMistral,
  processImageWithMistral,
  testMistralConnection,
  compareMistralWithAnthropic,
  MISTRAL_MODELS
};