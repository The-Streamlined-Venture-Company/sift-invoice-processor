import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';
import { normalizeDates } from '../utils/dateParser.js';
import { ensureCurrency } from '../utils/currencyDetector.js';

dotenv.config();

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const INVOICE_EXTRACTION_PROMPT = `IMPORTANT: This PDF might contain MULTIPLE INVOICES concatenated together.
Carefully analyze EACH PAGE to identify if there are multiple separate invoices.

Look for signs of multiple invoices:
- Different invoice numbers on different pages
- Page numbering resets (e.g., "Page 1 of 2" followed later by another "Page 1 of 3")
- Multiple final totals or payment sections
- Different vendor names or customer accounts
- Clear document boundaries (e.g., remittance slips, then new invoice headers)

If you find MULTIPLE invoices, return this structure:
{
  "multiple_invoices": true,
  "invoice_count": 2,
  "page_ranges": [
    {"invoice": 1, "pages": "1-2", "vendor": "Company A"},
    {"invoice": 2, "pages": "3-4", "vendor": "Company B"}
  ],
  "invoices": [
    { /* complete data for first invoice */ },
    { /* complete data for second invoice */ }
  ]
}

If there's only ONE invoice, extract structured data and return ONLY valid JSON:

{
  "vendor": "Company Name",
  "invoice_number": "INV-001", 
  "date": "2025-01-15",
  "due_date": "2025-02-15",
  "total": 1250.00,
  "tax": 125.00,
  "subtotal": 1125.00,
  "line_items": [
    {
      "description": "Service/Product",
      "quantity": 1,
      "rate": 1125.00,
      "amount": 1125.00
    }
  ],
  "category": "Software/Office Supplies/Utilities/etc",
  "payment_terms": "Net 30",
  "currency": "USD",
  "project": "Project name or code if shown",
  "description": "Overall description of services/goods",
  "account_number": "Customer/account number if shown",
  "bank_name": "Vendor's bank name if shown",
  "sort_code": "Bank sort code or SWIFT if shown"
}

CRITICAL DATE FORMATTING RULES:
- ALL dates MUST be in ISO format: YYYY-MM-DD
- Examples: "2025-08-05" NOT "5th August 2025" or "05/08/2025" or "Aug 5, 2025"
- Convert any date you find to YYYY-MM-DD format
- If only month/year given, use last day of month
- If date is unclear, use null instead of guessing

CRITICAL CURRENCY RULES:
- ALWAYS include the "currency" field - NEVER omit it
- Use ISO 4217 codes: USD for $, GBP for £, EUR for €, JPY for ¥, etc.
- UK companies/addresses = GBP (NOT USD)
- EU companies/addresses = EUR
- If no symbol visible, infer from:
  - Company location (UK company = GBP)
  - Address (London, UK = GBP)
  - VAT presence usually = GBP or EUR
- Common UK vendors: Crown Gas, British Gas, BT, Virgin Media, Rentokil, First Mile = GBP
- All amounts should be numeric values without currency symbols

BANK DETAILS EXTRACTION:
- Look for bank details section (often labeled "Payment Details", "Bank Details", "How to Pay")
- Extract bank_name if shown (e.g., "Barclays Bank", "HSBC", "Lloyds Bank")
- Extract sort_code if shown (UK format: XX-XX-XX or XXXXXX)
- Extract account_number if shown
- Common UK sort code to bank mappings:
  - 20-XX-XX = Barclays Bank
  - 30-XX-XX = Lloyds Bank
  - 40-XX-XX = HSBC
  - 60-XX-XX = NatWest
- If you see a sort code but no bank name, infer the bank from the sort code prefix`;

const MULTI_PDF_EXTRACTION_PROMPT = `You are receiving multiple PDF documents. Your task is to:

1. Identify ALL documents that are invoices/bills that need to be processed
2. IMPORTANT: Each PDF might contain MULTIPLE invoices concatenated together
3. Extract structured invoice data from EACH invoice found (including multiple per PDF)
4. Ignore supporting documents, quotes, proposals, or other non-invoice attachments (like logos, banners, etc.)

For EACH PDF, check if it contains multiple invoices by looking for:
- Page numbering resets
- Different invoice numbers
- Multiple payment sections
- Clear document boundaries

Return a JSON response with this structure:
{
  "invoices_found": true/false,
  "invoice_count": number,
  "invoices": [
    {
      "filename": "filename of the invoice",
      "extracted_data": {
        // Standard invoice data structure here
        "vendor": "...",
        "invoice_number": "...",
        "date": "YYYY-MM-DD",
        "due_date": "YYYY-MM-DD",
        "total": ...,
        "tax": ...,
        "subtotal": ...,
        "currency": "GBP/USD/EUR",
        "project": "...",
        "description": "...",
        "account_number": "...",
        "bank_name": "...",
        "sort_code": "...",
        // etc.
      }
    },
    // ... more invoices if found
  ],
  "non_invoice_files": ["list of files that were not invoices"],
  "reason": "brief explanation of file selection"
}

CRITICAL DATE FORMATTING:
- ALL dates MUST be in ISO format: YYYY-MM-DD (e.g., "2025-08-05")
- Convert "5th August 2025" to "2025-08-05"
- Convert "05/08/2025" or "08/05/2025" to correct YYYY-MM-DD
- If date is ambiguous or missing, use null

CRITICAL CURRENCY RULES:
- ALWAYS include "currency" field for EVERY invoice
- UK companies (Crown Gas, British Gas, etc.) = "GBP"
- EU companies = "EUR"
- US companies = "USD"
- Look for address clues: London/UK = GBP, Germany/France = EUR, USA = USD

BANK DETAILS (IMPORTANT):
- Extract bank_name, sort_code, and account_number from payment section
- If sort code starts with 20 = "Barclays Bank"
- If sort code starts with 30 = "Lloyds Bank"
- If sort code starts with 40 = "HSBC"
- If sort code starts with 60 = "NatWest"

IMPORTANT: If there are multiple legitimate invoices (e.g., for different locations, accounts, or periods), extract ALL of them.
Focus on documents that show amounts due, payment terms, and invoice numbers.`;

export const extractInvoiceData = async (documentText, documentImages = [], aiConfig = {}) => {
  try {
    const customRules = aiConfig?.custom_extraction_rules || {};
    const customCategories = aiConfig?.custom_categories || [];
    const customFields = aiConfig?.custom_fields || [];
    
    let prompt = INVOICE_EXTRACTION_PROMPT;
    
    // Add custom fields to the prompt
    if (customFields.length > 0) {
      const enabledFields = customFields.filter(f => f.enabled);
      if (enabledFields.length > 0) {
        prompt += `\n\nCUSTOM FIELDS TO EXTRACT (in addition to standard fields):\n`;
        enabledFields.forEach(field => {
          const fieldKey = field.name.toLowerCase().replace(/\s+/g, '_');
          const required = field.required ? ' (REQUIRED)' : '';
          prompt += `- "${fieldKey}"${required}: ${field.description || field.name}\n`;
        });
        prompt += `\nInclude these custom fields in your JSON response alongside the standard fields.`;
      }
    }
    
    if (customCategories.length > 0) {
      prompt += `\n\nUse one of these categories if applicable: ${customCategories.join(', ')}`;
    }
    
    if (Object.keys(customRules).length > 0) {
      prompt += `\n\nAdditional extraction rules:\n${JSON.stringify(customRules, null, 2)}`;
    }
    
    prompt += `\n\nInvoice text:\n${documentText}`;

    const messages = [
      {
        role: 'user',
        content: prompt
      }
    ];

    if (documentImages.length > 0) {
      messages[0].content = [
        { type: 'text', text: prompt },
        ...documentImages.map(img => ({
          type: 'image',
          source: {
            type: 'base64',
            media_type: img.type,
            data: img.data
          }
        }))
      ];
    }

    const response = await anthropic.messages.create({
      model: aiConfig?.model || 'claude-3-5-sonnet-20241022',
      max_tokens: 2000,
      temperature: aiConfig?.temperature || 0.3,
      messages
    });

    const responseText = response.content[0].text;
    
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON found in response');
    }

    const extractedData = JSON.parse(jsonMatch[0]);
    
    // Normalize dates and ensure currency
    const normalizedData = normalizeExtractedData(extractedData);
    
    const confidenceResult = calculateConfidence(normalizedData);

    return {
      data: normalizedData,
      confidence: confidenceResult.score,
      confidence_explanation: confidenceResult.explanation,
      confidence_issues: confidenceResult.issues,
      raw_response: responseText
    };
  } catch (error) {
    console.error('Error extracting invoice data:', error);
    throw error;
  }
};

/**
 * Normalize extracted data to ensure dates and currency are valid
 */
const normalizeExtractedData = (data) => {
  if (!data) return data;
  
  // TEMPORARILY DISABLED for testing AI instructions
  console.log('🔍 Raw AI extraction (no auto-fixes):');
  console.log('  Date:', data.date || data.invoice_date || 'missing');
  console.log('  Due date:', data.due_date || 'missing');
  console.log('  Currency:', data.currency || 'MISSING!');
  
  // Return data as-is without normalization
  return data;
  
  // DISABLED FOR TESTING:
  // // First normalize dates
  // let normalized = normalizeDates(data);
  // 
  // // Then ensure currency
  // normalized = ensureCurrency(normalized);
  // 
  // return normalized;
};

const calculateConfidence = (data) => {
  let score = 100;
  const issues = [];
  
  const requiredFields = [
    { field: 'vendor', penalty: 15, description: 'vendor name' },
    { field: 'invoice_number', penalty: 15, description: 'invoice number' },
    { field: 'date', penalty: 15, description: 'invoice date' },
    { field: 'total', penalty: 15, description: 'total amount' }
  ];
  
  const importantFields = [
    { field: 'line_items', penalty: 5, description: 'itemized charges' },
    { field: 'tax', penalty: 5, description: 'tax amount' },
    { field: 'due_date', penalty: 5, description: 'payment due date' }
  ];
  
  // Check required fields
  for (const { field, penalty, description } of requiredFields) {
    if (!data[field]) {
      score -= penalty;
      issues.push(`missing ${description}`);
    }
  }
  
  // Check important fields
  for (const { field, penalty, description } of importantFields) {
    if (!data[field]) {
      score -= penalty;
      issues.push(`no ${description}`);
    }
  }
  
  // Check line items specifically
  if (!Array.isArray(data.line_items) || data.line_items.length === 0) {
    score -= 10;
    if (!issues.includes('no itemized charges')) {
      issues.push('no detailed breakdown of charges');
    }
  }
  
  // Generate explanation
  let explanation = '';
  if (score === 100) {
    explanation = 'All invoice fields extracted successfully';
  } else if (score >= 90) {
    explanation = `Minor extraction gaps: ${issues.join(', ')}`;
  } else if (score >= 80) {
    explanation = `Some fields not extracted: ${issues.join(', ')}`;
  } else if (score >= 70) {
    explanation = `Multiple fields missing: ${issues.join(', ')}`;
  } else {
    explanation = `Significant extraction issues: ${issues.join(', ')}`;
  }
  
  return {
    score: Math.max(0, Math.min(100, score)),
    explanation,
    issues
  };
};

/**
 * Process PDF directly with Anthropic (no conversion needed!)
 */
export const extractInvoiceFromPDF = async (pdfBuffer, aiConfig = {}) => {
  try {
    const {
      model = 'claude-3-5-sonnet-20241022',
      temperature = 0.3,
      customPrompt = null,
      custom_fields = []
    } = aiConfig || {};

    let prompt = customPrompt || INVOICE_EXTRACTION_PROMPT;
    
    // Add custom fields to the prompt (same as in extractInvoiceData)
    if (custom_fields.length > 0) {
      const enabledFields = custom_fields.filter(f => f.enabled);
      if (enabledFields.length > 0) {
        prompt += `\n\nCUSTOM FIELDS TO EXTRACT (in addition to standard fields):\n`;
        enabledFields.forEach(field => {
          const fieldKey = field.name.toLowerCase().replace(/\s+/g, '_');
          const required = field.required ? ' (REQUIRED)' : '';
          prompt += `- "${fieldKey}"${required}: ${field.description || field.name}\n`;
        });
        prompt += `\nInclude these custom fields in your JSON response alongside the standard fields.`;
      }
    }
    
    console.log('Processing PDF with Anthropic:', model);
    
    // Convert buffer to base64
    const base64Data = pdfBuffer.toString('base64');
    
    // Anthropic can handle PDFs directly!
    const response = await anthropic.messages.create({
      model: model,
      max_tokens: 4000,
      temperature: temperature,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'document',
              source: {
                type: 'base64',
                media_type: 'application/pdf',
                data: base64Data
              }
            },
            {
              type: 'text',
              text: prompt
            }
          ]
        }
      ]
    });
    
    const responseText = response.content[0].text;
    
    // Extract JSON from response
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON found in response');
    }
    
    const extractedData = JSON.parse(jsonMatch[0]);
    
    // Calculate cost FIRST (Claude 3.5 Sonnet pricing as of 2024)
    const inputTokens = response.usage?.input_tokens || 0;
    const outputTokens = response.usage?.output_tokens || 0;
    const totalTokens = inputTokens + outputTokens;
    
    // Claude 3.5 Sonnet: $3 per million input tokens, $15 per million output tokens
    const inputCost = (inputTokens / 1000000) * 3.00;
    const outputCost = (outputTokens / 1000000) * 15.00;
    const totalCost = inputCost + outputCost;
    
    // Check if multiple invoices were found in the single PDF
    if (extractedData.multiple_invoices && extractedData.invoices) {
      console.log(`📄 Found ${extractedData.invoice_count} invoices in single PDF`);
      if (extractedData.page_ranges) {
        console.log('   Page ranges:', extractedData.page_ranges);
      }
      
      // Process each invoice separately
      const processedInvoices = extractedData.invoices.map((invoiceData, index) => {
        const normalizedData = normalizeExtractedData(invoiceData);
        const confidenceResult = calculateConfidence(normalizedData);
        
        return {
          data: normalizedData,
          confidence: confidenceResult.score,
          confidence_explanation: confidenceResult.explanation,
          confidence_issues: confidenceResult.issues,
          page_info: extractedData.page_ranges?.[index],
          filename: `Invoice ${index + 1} of ${extractedData.invoice_count}`
        };
      });
      
      // Return multiple invoices structure similar to multi-PDF processing
      return {
        multiple_invoices: true,
        invoice_count: extractedData.invoice_count,
        invoices: processedInvoices,
        model_used: model,
        raw_response: responseText,
        usage: {
          input_tokens: inputTokens,
          output_tokens: outputTokens,
          total_tokens: totalTokens,
          cost_usd: totalCost
        }
      };
    }
    
    // Single invoice case (original logic)
    const normalizedData = normalizeExtractedData(extractedData);
    const confidenceResult = calculateConfidence(normalizedData);
    
    console.log('✅ Anthropic PDF extraction complete. Confidence:', confidenceResult.score + '%');
    console.log('📊 Token Usage:');
    console.log(`   Input tokens: ${inputTokens.toLocaleString()}`);
    console.log(`   Output tokens: ${outputTokens.toLocaleString()}`);
    console.log(`   Total tokens: ${totalTokens.toLocaleString()}`);
    console.log(`💰 Cost: $${totalCost.toFixed(4)} (Input: $${inputCost.toFixed(4)}, Output: $${outputCost.toFixed(4)})`);

    return {
      data: normalizedData,
      confidence: confidenceResult.score,
      confidence_explanation: confidenceResult.explanation,
      confidence_issues: confidenceResult.issues,
      model_used: model,
      raw_response: responseText,
      usage: {
        input_tokens: inputTokens,
        output_tokens: outputTokens,
        total_tokens: totalTokens,
        cost_usd: totalCost
      }
    };

  } catch (error) {
    console.error('Anthropic PDF extraction error:', error);
    throw new Error(`PDF extraction failed: ${error.message}`);
  }
};

/**
 * Process multiple PDFs and intelligently select the invoice
 */
export const extractInvoiceFromMultiplePDFs = async (pdfAttachments, aiConfig = {}) => {
  const maxRetries = 3;
  let lastError = null;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const {
        model = 'claude-3-5-sonnet-20241022',
        temperature = 0.3,
        custom_fields = []
      } = aiConfig || {};

      console.log(`🤖 Using Anthropic to intelligently process ${pdfAttachments.length} PDFs (Attempt ${attempt}/${maxRetries})`);
      
      // Log PDF details for debugging
      console.log('📄 PDF Details:');
      pdfAttachments.forEach((pdf, i) => {
        console.log(`   ${i+1}. ${pdf.filename} (${(pdf.buffer.length / 1024).toFixed(1)} KB)`);
      });
      
      // Build prompt with custom fields if provided
      let prompt = MULTI_PDF_EXTRACTION_PROMPT;
      
      if (custom_fields.length > 0) {
        const enabledFields = custom_fields.filter(f => f.enabled);
        if (enabledFields.length > 0) {
          prompt += `\n\nCUSTOM FIELDS TO EXTRACT (in addition to standard fields):\n`;
          enabledFields.forEach(field => {
            const fieldKey = field.name.toLowerCase().replace(/\s+/g, '_');
            const required = field.required ? ' (REQUIRED)' : '';
            prompt += `- "${fieldKey}"${required}: ${field.description || field.name}\n`;
          });
          prompt += `\nInclude these custom fields in the extracted_data for EACH invoice found.`;
        }
      }
      
      // Create content array with all PDFs
      const content = [
        {
          type: 'text',
          text: prompt + '\n\nDocuments provided:\n' + 
                pdfAttachments.map((pdf, i) => `${i+1}. ${pdf.filename}`).join('\n')
        }
      ];
      
      // Add all PDFs as documents
      pdfAttachments.forEach((pdf, index) => {
        content.push({
          type: 'text',
          text: `\n--- Document ${index + 1}: ${pdf.filename} ---\n`
        });
        content.push({
          type: 'document',
          source: {
            type: 'base64',
            media_type: 'application/pdf',
            data: pdf.buffer.toString('base64')
          }
        });
      });
      
      const response = await anthropic.messages.create({
        model: model,
        max_tokens: 4000,
        temperature: temperature,
        messages: [
          {
            role: 'user',
            content: content
          }
        ]
      });
    
      const responseText = response.content[0].text;
      
      // Extract JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }
      
      const result = JSON.parse(jsonMatch[0]);
      
      // Handle both old format (single invoice) and new format (multiple invoices)
      if (!result.invoices_found && !result.invoice_found) {
        console.log('⚠️ No invoice found among the PDFs');
        throw new Error('No invoice found in the provided documents');
      }
      
      // Check if we have multiple invoices
      if (result.invoices && result.invoices.length > 0) {
        console.log(`✅ Anthropic found ${result.invoice_count || result.invoices.length} invoice(s)`);
        console.log(`   Reason: ${result.reason}`);
        
        // Return all invoices for processing
        return {
          multiple_invoices: true,
          invoice_count: result.invoice_count || result.invoices.length,
          invoices: result.invoices.map(inv => {
            const normalized = normalizeExtractedData(inv.extracted_data);
            const confidenceResult = calculateConfidence(normalized);
            return {
              filename: inv.filename,
              data: normalized,
              confidence: confidenceResult.score,
              confidence_explanation: confidenceResult.explanation,
              confidence_issues: confidenceResult.issues
            };
          }),
          non_invoice_files: result.non_invoice_files || [],
          model_used: model,
          usage: {
            input_tokens: response.usage?.input_tokens || 0,
            output_tokens: response.usage?.output_tokens || 0,
            total_tokens: (response.usage?.input_tokens || 0) + (response.usage?.output_tokens || 0),
            cost_usd: ((response.usage?.input_tokens || 0) / 1000000 * 3.00) + 
                     ((response.usage?.output_tokens || 0) / 1000000 * 15.00)
          }
        };
      }
      
      // Fallback to old single-invoice format
      console.log(`✅ Anthropic selected: ${result.selected_document || 'invoice'}`);
      console.log(`   Reason: ${result.reason || 'Single invoice found'}`);
      
      const extractedData = result.extracted_data || result;
      const normalizedData = normalizeExtractedData(extractedData);
      const confidenceResult = calculateConfidence(normalizedData);
      
      // Calculate cost
      const inputTokens = response.usage?.input_tokens || 0;
      const outputTokens = response.usage?.output_tokens || 0;
      const totalTokens = inputTokens + outputTokens;
      
      const inputCost = (inputTokens / 1000000) * 3.00;
      const outputCost = (outputTokens / 1000000) * 15.00;
      const totalCost = inputCost + outputCost;
      
      console.log('📊 Token Usage:');
      console.log(`   Input tokens: ${inputTokens.toLocaleString()}`);
      console.log(`   Output tokens: ${outputTokens.toLocaleString()}`);
      console.log(`   Total tokens: ${totalTokens.toLocaleString()}`);
      console.log(`💰 Cost: $${totalCost.toFixed(4)} (Input: $${inputCost.toFixed(4)}, Output: $${outputCost.toFixed(4)})`);

      return {
        data: normalizedData,
        confidence: confidenceResult.score,
        confidence_explanation: confidenceResult.explanation,
        confidence_issues: confidenceResult.issues,
        model_used: model,
        selected_document: result.selected_document,
        selection_reason: result.reason,
        raw_response: responseText,
        usage: {
          input_tokens: inputTokens,
          output_tokens: outputTokens,
          total_tokens: totalTokens,
          cost_usd: totalCost
        }
      };
      
    } catch (error) {
      lastError = error;
      console.error(`❌ Anthropic multi-PDF extraction error (Attempt ${attempt}/${maxRetries}):`);
      console.error('   Error type:', error.name);
      console.error('   Error message:', error.message);
      console.error('   Status code:', error.status || 'N/A');
      console.error('   Response:', error.response?.data || error.response || 'N/A');
      
      // If it's a 500 error and we have more retries, wait before retrying
      if (error.status === 500 && attempt < maxRetries) {
        const waitTime = attempt * 2000; // Exponential backoff: 2s, 4s, 6s
        console.log(`⏳ Waiting ${waitTime/1000}s before retry...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      } else if (attempt === maxRetries) {
        // Final attempt failed
        console.error('🚫 All retry attempts exhausted');
        
        // Log detailed error for debugging
        const errorDetails = {
          message: error.message,
          status: error.status,
          type: error.name,
          timestamp: new Date().toISOString(),
          pdfCount: pdfAttachments.length,
          pdfFiles: pdfAttachments.map(p => ({ name: p.filename, size: p.buffer.length }))
        };
        
        console.error('📝 Full error details:', JSON.stringify(errorDetails, null, 2));
        
        // Fallback: Try processing PDFs individually
        console.log('🔄 Attempting fallback: Processing PDFs individually...');
        try {
          return await fallbackIndividualPDFProcessing(pdfAttachments, aiConfig);
        } catch (fallbackError) {
          console.error('❌ Fallback processing also failed:', fallbackError.message);
          throw new Error(`Multi-PDF extraction failed after ${maxRetries} attempts: ${error.status || ''} ${error.message}. Fallback also failed: ${fallbackError.message}`);
        }
      }
    }
  }
};

/**
 * Fallback function to process PDFs individually when multi-PDF fails
 */
const fallbackIndividualPDFProcessing = async (pdfAttachments, aiConfig = {}) => {
  console.log('🔍 Analyzing PDFs individually to find the invoice...');
  
  const results = [];
  
  // Process each PDF individually
  for (const pdf of pdfAttachments) {
    try {
      console.log(`   Processing: ${pdf.filename}`);
      const result = await extractInvoiceFromPDF(pdf.buffer, aiConfig);
      
      // Check if this looks like an invoice (has key fields)
      const hasInvoiceFields = result.data.vendor && 
                               result.data.total && 
                               (result.data.invoice_number || result.data.date);
      
      if (hasInvoiceFields) {
        results.push({
          filename: pdf.filename,
          confidence: result.confidence,
          data: result.data,
          usage: result.usage
        });
      }
    } catch (err) {
      console.log(`   ⚠️ Could not process ${pdf.filename}: ${err.message}`);
    }
  }
  
  if (results.length === 0) {
    throw new Error('No valid invoice found in any of the PDFs');
  }
  
  // Select the result with highest confidence
  const bestResult = results.sort((a, b) => b.confidence - a.confidence)[0];
  
  console.log(`✅ Fallback selected: ${bestResult.filename} (Confidence: ${bestResult.confidence}%)`);
  
  return {
    data: bestResult.data,
    confidence: bestResult.confidence,
    model_used: aiConfig.model || 'claude-3-5-sonnet-20241022',
    selected_document: bestResult.filename,
    selection_reason: `Fallback processing: Highest confidence (${bestResult.confidence}%) among ${results.length} valid invoices`,
    usage: bestResult.usage,
    fallback_used: true
  };
};

export const processCustomDocument = async (documentText, documentType, extractionTemplate) => {
  try {
    const prompt = `Extract structured data from this ${documentType} document according to this template:\n\n${JSON.stringify(extractionTemplate, null, 2)}\n\nDocument text:\n${documentText}\n\nReturn ONLY valid JSON matching the template structure.`;

    const response = await anthropic.messages.create({
      model: 'claude-3-sonnet-20240229',
      max_tokens: 2000,
      temperature: 0.3,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    });

    const responseText = response.content[0].text;
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    
    if (!jsonMatch) {
      throw new Error('No JSON found in response');
    }

    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Error processing custom document:', error);
    throw error;
  }
};