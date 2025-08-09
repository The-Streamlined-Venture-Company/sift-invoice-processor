import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const INVOICE_EXTRACTION_PROMPT = `
Extract structured data from this invoice. Return ONLY valid JSON with no additional text or markdown:

{
  "vendor": "Company Name",
  "invoice_number": "INV-001", 
  "date": "2025-01-15",
  "due_date": "2025-02-15",
  "total": 1250.00,
  "tax": 125.00,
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
  "currency": "USD"
}

CRITICAL: 
- For currency, use standard codes: USD for $, GBP for £, EUR for €, JPY for ¥, etc.
- If no currency is specified, infer from context (company location, currency symbols used)
- All amounts should be numeric values without currency symbols
- Extract all available fields. If a field is not found, use null.
`;

export const extractInvoiceData = async (documentText, documentImages = [], aiConfig = null) => {
  try {
    const {
      model = documentImages.length > 0 ? 'gpt-4o' : 'gpt-4-turbo-preview',
      temperature = 0.3,
      extractionMode = 'automatic',
      customPrompt = null
    } = aiConfig || {};

    let prompt = customPrompt || INVOICE_EXTRACTION_PROMPT;
    
    // Prepare messages for OpenAI
    const messages = [
      {
        role: 'system',
        content: 'You are an expert at extracting structured data from invoices. Always return valid JSON only, with no additional text or formatting.'
      },
      {
        role: 'user',
        content: `${prompt}\n\nInvoice text:\n${documentText}`
      }
    ];

    // Determine actual model to use
    let actualModel = model;
    
    // If there are images or PDFs, use vision API format
    if (documentImages.length > 0) {
      // Force vision model if images/PDFs are present
      actualModel = model.includes('vision') || model === 'gpt-4o' || model === 'gpt-4o-mini'
        ? model 
        : 'gpt-4o';
      
      messages[1] = {
        role: 'user',
        content: [
          { type: 'text', text: `${prompt}\n\nInvoice text (if any):\n${documentText || 'No text content'}` },
          ...documentImages.map(img => ({
            type: img.type === 'application/pdf' ? 'image_url' : 'image_url',
            image_url: {
              url: `data:${img.type};base64,${img.data}`,
              detail: 'high'
            }
          }))
        ]
      };
      
      // Log model switch
      if (actualModel !== model) {
        console.log(`Switching from ${model} to ${actualModel} for image/PDF processing`);
      }
    }

    console.log('Processing invoice with OpenAI:', actualModel);

    const response = await openai.chat.completions.create({
      model: actualModel,
      messages: messages,
      temperature: temperature,
      max_tokens: 2000,
      response_format: { type: "json_object" }  // Force JSON response
    });

    const extractedData = JSON.parse(response.choices[0].message.content);
    
    // Calculate confidence score based on completeness
    const confidence = calculateConfidence(extractedData);

    return {
      data: extractedData,
      confidence,
      model_used: actualModel,
      tokens_used: response.usage?.total_tokens || 0
    };

  } catch (error) {
    console.error('OpenAI extraction error:', error);
    
    // Fallback to a simpler model if GPT-4 fails
    if (error.code === 'model_not_found' || error.code === 'invalid_request_error') {
      console.log('Falling back to GPT-3.5-turbo...');
      return extractWithFallbackModel(documentText, aiConfig);
    }
    
    throw new Error(`AI extraction failed: ${error.message}`);
  }
};

// Fallback function for simpler model
const extractWithFallbackModel = async (documentText, aiConfig) => {
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'Extract invoice data and return as JSON.'
        },
        {
          role: 'user',
          content: `Extract invoice details from this text and return ONLY valid JSON:\n\n${documentText}`
        }
      ],
      temperature: 0.3,
      max_tokens: 1500
    });

    const content = response.choices[0].message.content;
    // Clean up the response to ensure valid JSON
    const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const extractedData = JSON.parse(jsonStr);
    
    return {
      data: extractedData,
      confidence: calculateConfidence(extractedData),
      model_used: 'gpt-3.5-turbo',
      tokens_used: response.usage?.total_tokens || 0
    };
  } catch (error) {
    console.error('Fallback extraction failed:', error);
    return {
      data: {
        error: 'Extraction failed',
        raw_text: documentText.substring(0, 500)
      },
      confidence: 0,
      model_used: 'failed',
      tokens_used: 0
    };
  }
};

// Calculate confidence based on extracted data completeness
const calculateConfidence = (data) => {
  if (!data) return 0;
  
  const requiredFields = ['vendor', 'invoice_number', 'date', 'total'];
  const optionalFields = ['due_date', 'tax', 'line_items', 'category', 'payment_terms'];
  
  let score = 0;
  let maxScore = 0;
  
  // Check required fields (worth more points)
  requiredFields.forEach(field => {
    maxScore += 20;
    if (data[field] && data[field] !== null) {
      score += 20;
    }
  });
  
  // Check optional fields
  optionalFields.forEach(field => {
    maxScore += 5;
    if (data[field] && data[field] !== null) {
      score += 5;
    }
  });
  
  // Check line items quality
  if (data.line_items && Array.isArray(data.line_items) && data.line_items.length > 0) {
    score += 10;
  }
  maxScore += 10;
  
  return Math.round((score / maxScore) * 100);
};

// Test the connection
export const testOpenAIConnection = async () => {
  try {
    const response = await openai.models.list();
    console.log('✅ OpenAI connection successful');
    return true;
  } catch (error) {
    console.error('❌ OpenAI connection failed:', error.message);
    return false;
  }
};

export default {
  extractInvoiceData,
  testOpenAIConnection
};