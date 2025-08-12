/**
 * Mistral OCR Service for Full Document Processing
 * Uses mistral-ocr-latest model for high-accuracy OCR on complete PDFs
 */

import { Mistral } from '@mistralai/mistralai';
import dotenv from 'dotenv';
import fs from 'fs/promises';
import pdf from 'pdf-parse/lib/pdf-parse.js';
import { logProcessingEvent, EventTypes } from './loggingService.js';
import { splitPDFIntoChunks } from '../utils/pdfSplitter.js';
import { convertPDFToImages } from './pdfConverter.js';

dotenv.config();

const mistralClient = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY || ''
});

/**
 * Process a PDF with Mistral OCR API (up to 1000 pages)
 * @param {Buffer} pdfBuffer - PDF file buffer
 * @param {string} filename - Original filename
 * @param {Object} options - Processing options
 * @returns {Promise<Object>} OCR results with extracted text and structure
 */
export async function processWithMistralOCR(pdfBuffer, filename, options = {}) {
  try {
    console.log(`📄 Processing ${filename} with Sift AI...`);
    console.log(`   File size: ${(pdfBuffer.length / 1024 / 1024).toFixed(2)} MB`);
    
    // Convert PDF buffer to base64
    const base64Pdf = pdfBuffer.toString('base64');
    const dataUrl = `data:application/pdf;base64,${base64Pdf}`;
    
    console.log('🤖 Calling Sift AI OCR API...');
    const startTime = Date.now();
    
    try {
      // Use the OCR process method with retry logic for 503 errors
      let ocrResponse;
      let retries = 0;
      const maxRetries = 2;
      
      while (retries <= maxRetries) {
        try {
          ocrResponse = await mistralClient.ocr.process({
            model: 'mistral-ocr-latest',
            document: {
              type: 'document_url',
              documentUrl: dataUrl  // Note: documentUrl not document_url
            },
            includeImageBase64: false  // We don't need embedded images for invoice processing
          });
          break; // Success, exit retry loop
        } catch (apiError) {
          // Check for timeout errors or service unavailable
          const isTimeout = apiError.message?.includes('timeout') || 
                           apiError.message?.includes('Timeout') ||
                           apiError.message?.includes('Headers Timeout') ||
                           apiError.code === 'UND_ERR_HEADERS_TIMEOUT' ||
                           apiError.cause?.code === 'UND_ERR_HEADERS_TIMEOUT';
          
          const isServiceUnavailable = apiError.statusCode === 503;
          
          if ((isTimeout || isServiceUnavailable) && retries < maxRetries) {
            const errorType = isTimeout ? 'Connection timeout' : 'Service unavailable';
            const waitTime = 3000 * (retries + 1); // 3s, 6s, 9s
            console.log(`⚠️ ${errorType}, retrying in ${waitTime/1000} seconds... (${retries + 1}/${maxRetries})`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
            retries++;
          } else {
            throw apiError; // Re-throw if not retryable or max retries reached
          }
        }
      }
      
      const processingTime = Date.now() - startTime;
      console.log(`✅ OCR processing complete in ${processingTime}ms`);
      
      // The OCR response contains the extracted text and structure
      console.log('OCR Response keys:', Object.keys(ocrResponse));
      
      // Log usage information if available
      if (ocrResponse.usageInfo) {
        console.log('📊 OCR Usage:');
        console.log('   Usage Info:', JSON.stringify(ocrResponse.usageInfo, null, 2));
        
        // Calculate cost based on Mistral pricing
        // Mistral OCR pricing (as of 2024): 
        // - mistral-ocr-latest: $1 per 1000 pages = $0.001 per page
        const pages = ocrResponse.pages?.length || 0;
        const estimatedCost = pages * 0.001;
        console.log(`   Pages processed: ${pages}`);
        console.log(`   Estimated cost: $${estimatedCost.toFixed(4)}`);
      }
      
      // Debug the structure of the first page
      if (ocrResponse.pages && ocrResponse.pages.length > 0) {
        console.log('First page keys:', Object.keys(ocrResponse.pages[0]));
      }
      
      // Extract text from pages array
      let extractedContent = '';
      if (ocrResponse.pages && Array.isArray(ocrResponse.pages)) {
        // Each page has text content
        extractedContent = ocrResponse.pages
          .map(page => page.text || page.content || page.markdown || '')
          .join('\n\n');
      } else if (ocrResponse.documentAnnotation?.pages) {
        // Alternative structure
        extractedContent = ocrResponse.documentAnnotation.pages
          .map(page => page.text || page.content || '')
          .join('\n\n');
      } else {
        // Fallback to other fields
        extractedContent = ocrResponse.content || 
                          ocrResponse.text || 
                          ocrResponse.markdown ||
                          ocrResponse.extracted_text ||
                          (typeof ocrResponse === 'string' ? ocrResponse : '');
      }
      
      const pageCount = ocrResponse.pages?.length || 
                       ocrResponse.documentAnnotation?.pages?.length ||
                       ocrResponse.page_count || 
                       ocrResponse.metadata?.pages ||
                       null;
      
      console.log(`📊 OCR Results:`);
      console.log(`   Content length: ${extractedContent.length} characters`);
      console.log(`   Pages: ${pageCount || 'Unknown'}`);
      
      // If we didn't extract any text, throw error
      if (!extractedContent || extractedContent.length === 0) {
        throw new Error('No text extracted from OCR');
      }
      
      // Check for masking patterns that indicate incomplete OCR
      const maskingDetected = detectMaskingPatterns(extractedContent);
      if (maskingDetected) {
        console.log('⚠️ OCR masking detected:', maskingDetected);
        console.log('🔄 Falling back to Pixtral vision model for complete extraction...');
        
        // Convert PDF to images and use vision model
        const visionResult = await processWithPixtralVision(pdfBuffer, filename, options);
        if (visionResult.success) {
          return visionResult;
        }
        // If vision also fails, continue with OCR result
        console.log('⚠️ Vision fallback failed, continuing with OCR result');
      }
      
      // Now process the extracted text to identify invoices
      const invoices = await extractInvoicesFromOCRText(extractedContent, options.customFields);
      
      // Calculate total cost
      const ocrCost = (pageCount || 0) * 0.001; // $0.001 per page for OCR ($1 per 1000 pages)
      const extractionTokens = extractedContent.length / 4; // Rough estimate: 1 token ≈ 4 chars
      const extractionCost = (extractionTokens / 1000000) * 0.15; // mistral-small: $0.15/1M input tokens
      const totalCost = ocrCost + extractionCost;
      
      return {
        success: true,
        rawText: extractedContent,
        invoices: invoices,
        pageCount: pageCount,
        processingTime: processingTime,
        model: 'mistral-ocr-latest',
        method: 'ocr',
        usage: {
          ocrPages: pageCount,
          ocrCost: ocrCost,
          extractionTokens: Math.round(extractionTokens),
          extractionCost: extractionCost,
          totalCost: totalCost,
          usageInfo: ocrResponse.usageInfo
        }
      };
      
    } catch (error) {
      console.error('❌ OCR API error:', error);
      
      // If OCR fails, fall back to vision model
      if (options.fallbackToVision) {
        console.log('⚠️ Falling back to Pixtral vision model...');
        const { processWithMistral } = await import('./mistralService.js');
        return await processWithMistral(pdfBuffer, filename, options);
      }
      
      throw error;
    }
    
  } catch (error) {
    console.error('❌ Mistral OCR processing error:', error);
    return {
      success: false,
      error: error.message,
      model: 'mistral-ocr-latest'
    };
  }
}

/**
 * Extract invoice data from OCR text using Mistral chat model
 * @param {string} ocrText - Extracted text from OCR
 * @param {Array} customFields - Custom fields to extract
 * @returns {Promise<Array>} Array of extracted invoices
 */
async function extractInvoicesFromOCRText(ocrText, customFields = []) {
  try {
    console.log('🔍 Analyzing OCR text for invoices...');
    console.log(`   Text length: ${ocrText.length} characters`);
    
    // For very large texts, process in overlapping chunks
    const MAX_CHUNK_SIZE = 150000; // 150k chars per chunk
    const OVERLAP_SIZE = 5000; // 5k char overlap to avoid cutting invoices
    
    if (ocrText.length > MAX_CHUNK_SIZE) {
      console.log(`📊 Large text detected (${ocrText.length} chars), processing in chunks...`);
      
      const allInvoices = [];
      const seenInvoiceNumbers = new Set();
      let chunkStart = 0;
      let chunkNum = 0;
      
      while (chunkStart < ocrText.length) {
        chunkNum++;
        const chunkEnd = Math.min(chunkStart + MAX_CHUNK_SIZE, ocrText.length);
        const chunk = ocrText.substring(chunkStart, chunkEnd);
        
        console.log(`   Processing chunk ${chunkNum} (chars ${chunkStart}-${chunkEnd})...`);
        
        const chunkInvoices = await extractInvoicesFromChunk(chunk, customFields);
        
        // Deduplicate based on invoice number
        for (const invoice of chunkInvoices || []) {
          if (invoice.invoice_number && !seenInvoiceNumbers.has(invoice.invoice_number)) {
            seenInvoiceNumbers.add(invoice.invoice_number);
            allInvoices.push(invoice);
          } else if (!invoice.invoice_number) {
            // If no invoice number, add it anyway (might be legitimate)
            allInvoices.push(invoice);
          }
        }
        
        // Move to next chunk with overlap
        chunkStart = chunkEnd - OVERLAP_SIZE;
        if (chunkStart >= ocrText.length - OVERLAP_SIZE) break;
      }
      
      console.log(`✅ Extracted ${allInvoices.length} unique invoices from ${chunkNum} chunks`);
      
      return {
        invoices: allInvoices,
        confidence: 85,
        confidence_explanation: `Extracted from large document in ${chunkNum} chunks`
      };
    }
    
    // Process normally if text is small enough
    return await extractInvoicesFromChunk(ocrText, customFields);
    
  } catch (error) {
    console.error('❌ Invoice extraction error:', error);
    throw error;
  }
}

/**
 * Extract invoices from a single text chunk
 */
async function extractInvoicesFromChunk(ocrText, customFields = []) {
  try {
    // Build the extraction prompt
    let prompt = `You are an expert invoice data extractor. Analyze this OCR-extracted text and identify ALL invoices present.

IMPORTANT: This document may contain MULTIPLE INVOICES concatenated together. Look for:
- Invoice number changes
- Different vendor names
- Page breaks or section separators
- Multiple total amounts
- Different date patterns

OCR TEXT:
${ocrText}

For EACH invoice found, extract:
- Invoice number (REQUIRED - look for "Invoice No", "Invoice #", "Bill No", etc.)
- Invoice date (REQUIRED - in YYYY-MM-DD format, look for "Date", "Invoice Date", "Bill Date")
- Due date (in YYYY-MM-DD format)
- Vendor/supplier name and address
- Customer name (IMPORTANT - the company or person being billed, look for "Bill To", "Invoice To", "Customer", "Client")
- Customer address (full address of the customer)
- Currency (GBP, USD, EUR, AED, etc.)
- Line items with descriptions and amounts
- Subtotal, tax amount, tax rate
- Total amount
- Payment terms
- PO number if present
- Bank account number (CRITICAL - This is the VENDOR'S BANK ACCOUNT NUMBER for wire transfers/payments, NOT the customer reference. ALWAYS look for 8-digit numbers in payment/remittance/banking sections. Common labels: "Bank Account Number", "Account Number", "Account No", "A/C Number", "Bank A/C", "Account:", "Acc No", "Bank Details". Usually near sort code (XX-XX-XX). Example: "Account Number: 12345678" or "A/C: 12345678". CHECK EVERY PAGE for payment details, bank details, remittance advice sections)
- Bank name (CRITICAL - ALWAYS look for bank names like "Barclays", "HSBC", "Lloyds", "NatWest", "Santander", etc. Also check for "Bank:", "Payment to:", "Remit to:", IBAN, SWIFT, BIC, sort codes, account numbers in payment instructions. Extract the bank name from payment details)
- Sort code (IMPORTANT - Look for "Sort Code", "Sort-Code", "SC", or any 6-digit number in format XX-XX-XX or XXXXXX near bank details)
- SWIFT/BIC code (IMPORTANT - Look for "SWIFT", "SWIFT Code", "BIC", "BIC Code", typically 8-11 character alphanumeric code like "HBUKGB4B")
- Customer reference (OPTIONAL - The customer's account/reference number with the vendor, like "Customer No: SHG001" or "Account Ref: PCT02526")
- Country (IMPORTANT - extract from addresses or any country mentions)
- Description (IMPORTANT - Generate a brief 1-2 sentence description of what this invoice is for based on the line items and overall content. For example: "Landscaping services including supply and installation of pots and planting works" or "Monthly electricity supply charges for commercial property")`;

    if (customFields && customFields.length > 0) {
      prompt += '\n\nAlso extract these custom fields:\n';
      customFields.forEach(field => {
        prompt += `- ${field.name}: ${field.description || field.type}\n`;
      });
    }

    prompt += `

Return ONLY a valid JSON object (no markdown, no explanation) in this format:
{
  "invoices": [
    {
      "invoice_number": "actual invoice number from document (NOT empty string)",
      "invoice_date": "YYYY-MM-DD format (NOT empty string)",
      "due_date": "YYYY-MM-DD or null if not found", 
      "vendor_name": "company name issuing the invoice",
      "vendor_address": "full vendor address",
      "customer_name": "company/person being billed",
      "customer_address": "full customer address",
      "currency": "3-letter currency code",
      "line_items": [{"description": "string", "quantity": number, "unit_price": number, "total": number}],
      "subtotal": number,
      "tax_amount": number,
      "tax_rate": number,
      "total_amount": number,
      "payment_terms": "string or null",
      "po_number": "string or null",
      "bank_account_number": "vendor's BANK ACCOUNT NUMBER for wire transfers - 8 digits (REQUIRED - never null, use '-' if truly not present)",
      "bank_name": "bank name from payment details (REQUIRED - never null, use '-' if truly not present)",
      "sort_code": "bank sort code if present (format: XX-XX-XX or XXXXXX), null if not found",
      "swift_code": "SWIFT/BIC code if present, null if not found",
      "customer_reference": "customer's account/reference number with vendor, null if not found",
      "country": "country from address or context, null if not found",
      "description": "brief description of what the invoice is for based on line items",
      "custom_fields": {}
    }
  ],
  "confidence": 0-100,
  "confidence_explanation": "string"
}

CRITICAL INSTRUCTIONS:
1. For invoice_number and invoice_date: NEVER return empty strings. Use the actual values from the document.
2. For bank_account_number: This is the VENDOR'S BANK ACCOUNT NUMBER for wire transfers (NOT customer reference):
   - CRITICAL: This is for PAYING THE VENDOR - look for 8-digit numbers in banking sections
   - Search ALL pages for: "Bank Account Number", "Account Number", "Account No", "A/C Number", "Bank A/C", "Account:", "Acc No"
   - Usually an 8-digit number like "12345678" or "12 34 56 78"
   - Often near sort code (XX-XX-XX format) and bank name
   - Check sections labeled: "Payment Details", "Banking Details", "Bank Details", "Remittance", "How to Pay", "Payment Instructions"
   - May be at the bottom of the invoice or on a separate remittance slip
   - If truly not found anywhere after checking ALL pages, use "-" (never null or empty)
3. For bank_name: This is CRITICAL - search for:
   - Bank names in payment instructions (Barclays, HSBC, Lloyds, etc.)
   - Look for "Bank:", "Payment to:", "Remit to:" sections
   - Check for IBAN/SWIFT/BIC codes which indicate bank details
   - Extract bank name from any payment instructions
   - If truly not found anywhere, use "-" (never null or empty)
4. For sort_code and swift_code:
   - Sort code: Usually 6 digits like "40-47-84" or "404784" near bank details
   - SWIFT/BIC: Usually 8-11 characters like "HBUKGB4B" or "BARCGB22"
   - These are often in payment/remittance sections
4. For country: Extract from addresses (e.g., "UNITED KINGDOM" from "London W4 5PY UNITED KINGDOM")
5. For description: Generate based on line items - what service/product is being invoiced
6. DO NOT put these fields in custom_fields - use the main fields as shown above
7. Use null only for truly optional fields, NEVER for account_number or bank_name`;

    // Use Mistral chat for extraction
    const response = await mistralClient.chat.complete({
      model: 'mistral-small-latest', // Use small model for text extraction
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.1,
      response_format: { type: 'json_object' }
    });
    
    // Parse response
    let result = response.choices[0].message.content;
    
    // Remove markdown if present
    if (result.includes('```')) {
      result = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    }
    
    const extractedData = JSON.parse(result);
    
    // Debug: Log what the AI actually returned for key fields
    if (extractedData.invoices && extractedData.invoices[0]) {
      const firstInvoice = extractedData.invoices[0];
      console.log('🔍 AI Extraction Check:');
      console.log(`   Invoice #: ${firstInvoice.invoice_number || 'MISSING'}`);
      console.log(`   Date: ${firstInvoice.invoice_date || 'MISSING'}`);
      console.log(`   Bank Account: ${firstInvoice.bank_account_number || firstInvoice.account_number || 'MISSING'}`);
      console.log(`   Bank: ${firstInvoice.bank_name || 'MISSING'}`);
      console.log(`   Sort Code: ${firstInvoice.sort_code || 'NULL'}`);
      console.log(`   SWIFT: ${firstInvoice.swift_code || 'NULL'}`);
      console.log(`   Customer Ref: ${firstInvoice.customer_reference || 'NULL'}`);
      console.log(`   Country: ${firstInvoice.country || 'NULL'}`);
      console.log(`   Description: ${firstInvoice.description || 'MISSING'}`);
      if (firstInvoice.custom_fields && Object.keys(firstInvoice.custom_fields).length > 0) {
        console.log(`   Custom Fields:`, JSON.stringify(firstInvoice.custom_fields));
      }
    }
    
    console.log(`✅ Extracted ${extractedData.invoices?.length || 0} invoices`);
    console.log(`   Confidence: ${extractedData.confidence}%`);
    
    // Map the invoices to include confidence at invoice level
    const invoicesWithConfidence = (extractedData.invoices || []).map(invoice => ({
      ...invoice,
      confidence: invoice.confidence || extractedData.confidence || 90,
      confidence_explanation: invoice.confidence_explanation || extractedData.confidence_explanation || 'Extracted with Sift AI Premium'
    }));
    
    return invoicesWithConfidence;
    
  } catch (error) {
    console.error('Error extracting invoices from OCR text:', error);
    return [];
  }
}

/**
 * Test Mistral OCR with a sample document
 * @param {string} pdfPath - Path to PDF file
 * @returns {Promise<Object>} Test results
 */
export async function testMistralOCR(pdfPath) {
  try {
    console.log('🧪 Testing Mistral OCR...');
    
    const pdfBuffer = await fs.readFile(pdfPath);
    const filename = pdfPath.split('/').pop();
    
    const result = await processWithMistralOCR(pdfBuffer, filename, {
      customFields: [
        { name: 'Country', description: 'Country of origin' }
      ],
      fallbackToVision: false
    });
    
    if (result.success) {
      console.log('✅ OCR test successful');
      console.log(`   Invoices found: ${result.invoices?.length || 0}`);
      console.log(`   Processing time: ${result.processingTime}ms`);
      
      // Save results
      const resultsPath = pdfPath.replace('.pdf', '_ocr_results.json');
      await fs.writeFile(resultsPath, JSON.stringify(result, null, 2));
      console.log(`💾 Results saved to: ${resultsPath}`);
    } else {
      console.log('❌ OCR test failed:', result.error);
    }
    
    return result;
    
  } catch (error) {
    console.error('Test error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Compare OCR results with vision model results
 * @param {Buffer} pdfBuffer - PDF buffer
 * @param {string} filename - Filename
 * @returns {Promise<Object>} Comparison results
 */
export async function compareOCRWithVision(pdfBuffer, filename) {
  try {
    console.log('📊 Comparing Mistral OCR with Pixtral Vision...');
    
    // Process with OCR
    console.log('\n1️⃣ Processing with OCR...');
    const ocrResult = await processWithMistralOCR(pdfBuffer, filename);
    
    // Process with Vision
    console.log('\n2️⃣ Processing with Vision...');
    const { processWithMistral } = await import('./mistralService.js');
    const visionResult = await processWithMistral(pdfBuffer, filename);
    
    // Compare results
    const comparison = {
      ocr: {
        success: ocrResult.success,
        invoiceCount: ocrResult.invoices?.length || 0,
        processingTime: ocrResult.processingTime,
        pageCount: ocrResult.pageCount,
        model: ocrResult.model
      },
      vision: {
        success: visionResult.success,
        invoiceCount: visionResult.invoices?.length || 0,
        processingTime: visionResult.processingTime,
        pageCount: visionResult.pageCount,
        confidence: visionResult.confidence,
        model: visionResult.model || 'pixtral'
      }
    };
    
    console.log('\n📈 Comparison Results:');
    console.log('━'.repeat(50));
    console.log('Mistral OCR:');
    console.log(`  Success: ${comparison.ocr.success}`);
    console.log(`  Invoices: ${comparison.ocr.invoiceCount}`);
    console.log(`  Pages: ${comparison.ocr.pageCount || 'All'}`);
    console.log(`  Time: ${comparison.ocr.processingTime}ms`);
    console.log('\nPixtral Vision:');
    console.log(`  Success: ${comparison.vision.success}`);
    console.log(`  Invoices: ${comparison.vision.invoiceCount}`);
    console.log(`  Pages: ${comparison.vision.pageCount || 'Limited'}`);
    console.log(`  Confidence: ${comparison.vision.confidence}%`);
    console.log(`  Time: ${comparison.vision.processingTime}ms`);
    console.log('━'.repeat(50));
    
    // Determine winner
    if (comparison.ocr.invoiceCount > comparison.vision.invoiceCount) {
      console.log('\n🏆 OCR found more invoices!');
    } else if (comparison.vision.invoiceCount > comparison.ocr.invoiceCount) {
      console.log('\n🏆 Vision found more invoices!');
    } else {
      console.log('\n🤝 Both methods found the same number of invoices');
    }
    
    return comparison;
    
  } catch (error) {
    console.error('Comparison error:', error);
    return { error: error.message };
  }
}

/**
 * Detect masking patterns in OCR output that indicate incomplete processing
 * @param {string} content - OCR extracted content
 * @returns {Array|null} Array of detected patterns or null if no masking
 */
function detectMaskingPatterns(content) {
  const patterns = [
    {
      name: 'Excessive asterisks',
      test: () => {
        const asteriskCount = (content.match(/\*/g) || []).length;
        return asteriskCount > 50; // More than 50 asterisks is suspicious
      }
    },
    {
      name: 'Repeated asterisk patterns',
      test: () => /\*{10,}/.test(content) // 10+ consecutive asterisks
    },
    {
      name: 'Underscore patterns',
      test: () => /_{10,}/.test(content) // 10+ consecutive underscores
    },
    {
      name: 'Mixed masking patterns',
      test: () => /[\*_]{20,}/.test(content) // 20+ mixed asterisks/underscores
    },
    {
      name: 'Ends with masking',
      test: () => /[\*_]{10,}$/.test(content.trim()) // Ends with masking chars
    }
  ];
  
  const detected = patterns.filter(p => p.test());
  return detected.length > 0 ? detected.map(p => p.name) : null;
}

/**
 * Process PDF with Pixtral vision model when OCR has masking issues
 * @param {Buffer} pdfBuffer - PDF file buffer
 * @param {string} filename - Original filename
 * @param {Object} options - Processing options
 * @returns {Promise<Object>} Extraction results
 */
async function processWithPixtralVision(pdfBuffer, filename, options = {}) {
  try {
    console.log('🖼️ Converting PDF to images for vision processing...');
    
    // Convert PDF to images
    const images = await convertPDFToImages(pdfBuffer);
    console.log(`   Converted to ${images.length} image(s)`);
    
    // Process each page with vision model
    let allText = '';
    
    for (let i = 0; i < images.length; i++) {
      console.log(`   Processing page ${i + 1} with Pixtral...`);
      
      const imageDataUrl = `data:image/png;base64,${images[i].data}`;
      
      const response = await mistralClient.chat.complete({
        model: 'pixtral-12b-latest',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Extract ALL text from this invoice image. Pay special attention to:
- Payment details section at the bottom
- Bank name and address
- Sort code (format: XX-XX-XX)
- Bank account number (8 digits)
- SWIFT/BIC codes
- Payment instructions
- BACS payment details

Return the COMPLETE text content exactly as shown, including all payment details.`
              },
              {
                type: 'image_url',
                imageUrl: imageDataUrl
              }
            ]
          }
        ],
        temperature: 0.1
      });
      
      const pageText = response.choices[0].message.content;
      allText += pageText + '\n\n';
    }
    
    console.log('✅ Vision extraction complete');
    console.log(`   Total text length: ${allText.length} characters`);
    
    // Check if we got better results
    const hasBankDetails = allText.includes('Sort Code') || 
                           allText.includes('Bank Account Number') ||
                           /\d{2}-\d{2}-\d{2}/.test(allText) ||
                           /\d{8}/.test(allText);
    
    if (hasBankDetails) {
      console.log('✅ Vision model successfully extracted bank details');
    }
    
    // Extract invoices from the vision-extracted text
    const invoices = await extractInvoicesFromOCRText(allText, options.customFields);
    
    return {
      success: true,
      rawText: allText,
      invoices: invoices,
      pageCount: images.length,
      model: 'pixtral-12b-vision',
      method: 'vision',
      fallbackReason: 'OCR masking detected'
    };
    
  } catch (error) {
    console.error('❌ Vision processing error:', error);
    return {
      success: false,
      error: error.message,
      model: 'pixtral-12b-vision'
    };
  }
}

// Export for use in other services
export default {
  processWithMistralOCR,
  testMistralOCR,
  compareOCRWithVision
};