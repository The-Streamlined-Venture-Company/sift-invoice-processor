/**
 * Mistral AI Service for Document Processing
 * Uses Pixtral vision models for OCR and document understanding
 */

import { Mistral } from '@mistralai/mistralai';
import dotenv from 'dotenv';
import { pdf } from 'pdf-to-img';
import fs from 'fs/promises';
import { logProcessingEvent, EventTypes } from './loggingService.js';

dotenv.config();

const mistralClient = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY || ''
});

// Available Mistral vision models
const MISTRAL_MODELS = {
  PIXTRAL_12B: 'pixtral-12b-latest',
  PIXTRAL_LARGE: 'pixtral-large-latest',
  MISTRAL_MEDIUM: 'mistral-medium-latest',
  MISTRAL_SMALL: 'mistral-small-latest'
};

// Default model for document processing
// Using 12B for better performance with large documents
const DEFAULT_MODEL = MISTRAL_MODELS.PIXTRAL_12B;

/**
 * Convert PDF to images for Mistral processing
 * @param {Buffer} pdfBuffer - PDF file buffer
 * @param {string} filename - Original filename
 * @returns {Promise<Array>} Array of base64 encoded images
 */
async function pdfToImages(pdfBuffer, filename) {
  try {
    console.log(`📄 Converting PDF to images: ${filename}`);
    
    const images = [];
    // Lower resolution for large PDFs to avoid timeouts
    const document = await pdf(pdfBuffer, { scale: 1.0 });
    
    for await (const image of document) {
      // Convert to base64
      const base64Image = image.toString('base64');
      images.push(base64Image);
      console.log(`   ✅ Converted page ${images.length}`);
      
      // Limit to 4 images for large documents to avoid timeouts
      if (images.length >= 4) {
        console.log('   ⚠️ Limiting to 4 pages for large documents');
        break;
      }
    }
    
    console.log(`✅ Converted ${images.length} pages to images`);
    return images;
    
  } catch (error) {
    console.error('Error converting PDF to images:', error);
    throw error;
  }
}

/**
 * Extract invoice data using Mistral vision model
 * @param {Array<string>} base64Images - Array of base64 encoded images
 * @param {string} filename - Original filename
 * @param {Object} customFields - Custom fields to extract
 * @returns {Promise<Object>} Extracted invoice data
 */
async function extractWithMistral(base64Images, filename, customFields = []) {
  try {
    console.log(`🤖 Processing with Mistral ${DEFAULT_MODEL}...`);
    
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
    const messageContent = [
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
      response_format: { type: 'json_object' }
    });
    
    const processingTime = Date.now() - startTime;
    console.log(`✅ Mistral processing complete in ${processingTime}ms`);
    
    // Parse the response
    let result = response.choices[0].message.content;
    
    // Remove markdown code blocks if present
    if (result.includes('```json')) {
      result = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    } else if (result.includes('```')) {
      result = result.replace(/```\n?/g, '').trim();
    }
    
    const extractedData = JSON.parse(result);
    
    // Log token usage
    if (response.usage) {
      console.log(`📊 Token Usage:`);
      console.log(`   Input tokens: ${response.usage.prompt_tokens}`);
      console.log(`   Output tokens: ${response.usage.completion_tokens}`);
      console.log(`   Total tokens: ${response.usage.total_tokens}`);
    }
    
    return {
      success: true,
      data: extractedData,
      model: DEFAULT_MODEL,
      processingTime,
      tokenUsage: response.usage
    };
    
  } catch (error) {
    console.error('Error in Mistral extraction:', error);
    return {
      success: false,
      error: error.message,
      model: DEFAULT_MODEL
    };
  }
}

/**
 * Process a PDF with Mistral vision model
 * @param {Buffer} pdfBuffer - PDF file buffer
 * @param {string} filename - Original filename
 * @param {Object} options - Processing options
 * @returns {Promise<Object>} Processing results
 */
export async function processWithMistral(pdfBuffer, filename, options = {}) {
  try {
    console.log(`🎯 Processing ${filename} with Mistral...`);
    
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
    
    if (!extractionResult.success) {
      throw new Error(extractionResult.error || 'Mistral extraction failed');
    }
    
    const { invoices, confidence, confidence_explanation } = extractionResult.data;
    
    console.log(`📊 Mistral Results:`);
    console.log(`   Invoices found: ${invoices?.length || 0}`);
    console.log(`   Confidence: ${confidence}%`);
    console.log(`   Explanation: ${confidence_explanation}`);
    
    // Transform to our standard format
    const processedInvoices = invoices?.map(invoice => ({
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
    
  } catch (error) {
    console.error('❌ Mistral processing error:', error);
    return {
      success: false,
      error: error.message,
      invoices: []
    };
  }
}

/**
 * Process a single image with Mistral
 * @param {Buffer} imageBuffer - Image file buffer
 * @param {string} filename - Original filename
 * @param {Object} options - Processing options
 * @returns {Promise<Object>} Processing results
 */
export async function processImageWithMistral(imageBuffer, filename, options = {}) {
  try {
    console.log(`🖼️ Processing image ${filename} with Mistral...`);
    
    const base64Image = imageBuffer.toString('base64');
    const extractionResult = await extractWithMistral(
      [base64Image],
      filename,
      options.customFields
    );
    
    if (!extractionResult.success) {
      throw new Error(extractionResult.error || 'Mistral extraction failed');
    }
    
    return {
      success: true,
      ...extractionResult.data,
      processingTime: extractionResult.processingTime,
      tokenUsage: extractionResult.tokenUsage
    };
    
  } catch (error) {
    console.error('❌ Mistral image processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Test Mistral connection and model availability
 * @returns {Promise<Object>} Test results
 */
export async function testMistralConnection() {
  try {
    console.log('🔍 Testing Mistral connection...');
    
    const response = await mistralClient.chat.complete({
      model: DEFAULT_MODEL,
      messages: [
        {
          role: 'user',
          content: 'Hello, please confirm you can process images.'
        }
      ],
      max_tokens: 50
    });
    
    if (response.choices && response.choices.length > 0) {
      console.log('✅ Mistral connection successful');
      console.log(`   Model: ${DEFAULT_MODEL}`);
      console.log(`   Response: ${response.choices[0].message.content}`);
      return {
        success: true,
        model: DEFAULT_MODEL,
        message: response.choices[0].message.content
      };
    }
    
    throw new Error('No response from Mistral');
    
  } catch (error) {
    console.error('❌ Mistral connection test failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Compare Mistral with other AI providers
 * @param {Buffer} pdfBuffer - PDF to process
 * @param {string} filename - Filename
 * @param {Object} anthropicResult - Result from Anthropic
 * @returns {Promise<Object>} Comparison results
 */
export async function compareMistralWithAnthropic(pdfBuffer, filename, anthropicResult) {
  try {
    console.log('📊 Comparing Mistral with Anthropic...');
    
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
    
    console.log('\n📈 Comparison Results:');
    console.log('━'.repeat(50));
    console.log('Mistral:');
    console.log(`  Success: ${comparison.mistral.success}`);
    console.log(`  Invoices: ${comparison.mistral.invoiceCount}`);
    console.log(`  Confidence: ${comparison.mistral.confidence}%`);
    console.log(`  Time: ${comparison.mistral.processingTime}ms`);
    console.log('\nAnthropic:');
    console.log(`  Success: ${comparison.anthropic.success}`);
    console.log(`  Invoices: ${comparison.anthropic.invoiceCount}`);
    console.log(`  Confidence: ${comparison.anthropic.confidence}%`);
    console.log(`  Time: ${comparison.anthropic.processingTime}ms`);
    console.log('━'.repeat(50));
    
    return comparison;
    
  } catch (error) {
    console.error('Error in comparison:', error);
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