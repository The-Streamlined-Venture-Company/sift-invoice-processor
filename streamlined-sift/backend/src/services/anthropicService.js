import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';

dotenv.config();

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const INVOICE_EXTRACTION_PROMPT = `Extract structured data from this invoice. Return ONLY valid JSON:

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
  "payment_method": "Bank Transfer/Credit Card/Check/etc"
}`;

export const extractInvoiceData = async (documentText, documentImages = [], aiConfig = {}) => {
  try {
    const customRules = aiConfig?.extraction_rules || {};
    const customCategories = aiConfig?.custom_categories || [];
    
    let prompt = INVOICE_EXTRACTION_PROMPT;
    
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
      model: aiConfig?.model || 'claude-3-sonnet-20240229',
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
    
    const confidence = calculateConfidence(extractedData);

    return {
      data: extractedData,
      confidence,
      raw_response: responseText
    };
  } catch (error) {
    console.error('Error extracting invoice data:', error);
    throw error;
  }
};

const calculateConfidence = (data) => {
  let score = 100;
  const requiredFields = ['vendor', 'invoice_number', 'date', 'total'];
  const importantFields = ['line_items', 'tax', 'due_date'];
  
  for (const field of requiredFields) {
    if (!data[field]) {
      score -= 15;
    }
  }
  
  for (const field of importantFields) {
    if (!data[field]) {
      score -= 5;
    }
  }
  
  if (!Array.isArray(data.line_items) || data.line_items.length === 0) {
    score -= 10;
  }
  
  return Math.max(0, Math.min(100, score));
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