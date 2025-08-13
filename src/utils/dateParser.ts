/**
 * Date parser utility to convert various date formats to ISO format (YYYY-MM-DD)
 * This ensures database compatibility regardless of how AI extracts dates
 */

import { logger } from '../services/logger.js';

interface InvoiceData {
  date?: string | null;
  due_date?: string | null;
  invoice_date?: string | null;
  billing_date?: string | null;
  payment_date?: string | null;
  line_items?: Array<{
    date?: string | null;
    service_date?: string | null;
    [key: string]: any;
  }>;
  [key: string]: any;
}

interface DatePattern {
  regex: RegExp;
  handler: (match: RegExpMatchArray) => string | null;
}

/**
 * Parse various date formats and convert to ISO format
 */
export function parseToISO(dateString: string | null | undefined): string | null {
  if (!dateString || dateString === 'null' || dateString === 'undefined') {
    return null;
  }
  
  // If already in ISO format, validate and return
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    const date = new Date(dateString + 'T00:00:00');
    if (!isNaN(date.getTime())) {
      return dateString;
    }
  }
  
  // Remove ordinal indicators (1st, 2nd, 3rd, 4th, etc.)
  let cleaned = dateString.replace(/(\d+)(st|nd|rd|th)/gi, '$1');
  
  // Common date patterns to try
  const patterns: DatePattern[] = [
    // "5 August 2025" or "5th August 2025"
    {
      regex: /(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})/i,
      handler: (match) => {
        const months: Record<string, string> = {
          'january': '01', 'february': '02', 'march': '03', 'april': '04',
          'may': '05', 'june': '06', 'july': '07', 'august': '08',
          'september': '09', 'october': '10', 'november': '11', 'december': '12'
        };
        const day = match[1].padStart(2, '0');
        const month = months[match[2].toLowerCase()];
        const year = match[3];
        return `${year}-${month}-${day}`;
      }
    },
    // "August 5, 2025"
    {
      regex: /(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})/i,
      handler: (match) => {
        const months: Record<string, string> = {
          'january': '01', 'february': '02', 'march': '03', 'april': '04',
          'may': '05', 'june': '06', 'july': '07', 'august': '08',
          'september': '09', 'october': '10', 'november': '11', 'december': '12'
        };
        const day = match[2].padStart(2, '0');
        const month = months[match[1].toLowerCase()];
        const year = match[3];
        return `${year}-${month}-${day}`;
      }
    },
    // "05/08/2025" (assuming DD/MM/YYYY for UK format)
    {
      regex: /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
      handler: (match) => {
        const day = match[1].padStart(2, '0');
        const month = match[2].padStart(2, '0');
        const year = match[3];
        
        // Validate the date is reasonable
        if (parseInt(month) <= 12 && parseInt(day) <= 31) {
          return `${year}-${month}-${day}`;
        }
        // Try MM/DD/YYYY format if day > 12
        if (parseInt(day) > 12 && parseInt(month) <= 31) {
          return `${year}-${day}-${month}`;
        }
        return null;
      }
    },
    // "2025-08-05" or "2025/08/05"
    {
      regex: /^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/,
      handler: (match) => {
        const year = match[1];
        const month = match[2].padStart(2, '0');
        const day = match[3].padStart(2, '0');
        return `${year}-${month}-${day}`;
      }
    },
    // "05-08-2025" or "05.08.2025"
    {
      regex: /^(\d{1,2})[-.](\d{1,2})[-.](\d{4})$/,
      handler: (match) => {
        const day = match[1].padStart(2, '0');
        const month = match[2].padStart(2, '0');
        const year = match[3];
        return `${year}-${month}-${day}`;
      }
    },
    // "Aug 5, 2025" or "Aug 05 2025"
    {
      regex: /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*\s+(\d{1,2}),?\s+(\d{4})/i,
      handler: (match) => {
        const monthMap: Record<string, string> = {
          'jan': '01', 'feb': '02', 'mar': '03', 'apr': '04',
          'may': '05', 'jun': '06', 'jul': '07', 'aug': '08',
          'sep': '09', 'oct': '10', 'nov': '11', 'dec': '12'
        };
        const month = monthMap[match[1].toLowerCase().substring(0, 3)];
        const day = match[2].padStart(2, '0');
        const year = match[3];
        return `${year}-${month}-${day}`;
      }
    },
    // "5 Aug 2025"
    {
      regex: /(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*\s+(\d{4})/i,
      handler: (match) => {
        const monthMap: Record<string, string> = {
          'jan': '01', 'feb': '02', 'mar': '03', 'apr': '04',
          'may': '05', 'jun': '06', 'jul': '07', 'aug': '08',
          'sep': '09', 'oct': '10', 'nov': '11', 'dec': '12'
        };
        const day = match[1].padStart(2, '0');
        const month = monthMap[match[2].toLowerCase().substring(0, 3)];
        const year = match[3];
        return `${year}-${month}-${day}`;
      }
    }
  ];
  
  // Try each pattern
  for (const pattern of patterns) {
    const match = cleaned.match(pattern.regex);
    if (match) {
      const result = pattern.handler(match);
      if (result) {
        // Validate the date
        const date = new Date(result + 'T00:00:00');
        if (!isNaN(date.getTime())) {
          return result;
        }
      }
    }
  }
  
  // Last resort: try native Date parsing
  const date = new Date(dateString);
  if (!isNaN(date.getTime())) {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    
    // Only return if year is reasonable (between 2000 and 2100)
    if (year >= 2000 && year <= 2100) {
      return `${year}-${month}-${day}`;
    }
  }
  
  logger.warn(`Could not parse date: "${dateString}"`);
  return null;
}

/**
 * Normalize extracted invoice data to ensure all dates are in ISO format
 */
export function normalizeDates(data: InvoiceData | null): InvoiceData | null {
  if (!data) return data;
  
  const normalized = { ...data };
  
  // Fields that should be dates
  const dateFields: Array<keyof InvoiceData> = ['date', 'due_date', 'invoice_date', 'billing_date', 'payment_date'];
  
  dateFields.forEach(field => {
    if (normalized[field]) {
      normalized[field] = parseToISO(normalized[field] as string);
    }
  });
  
  // Also check line items if they have dates
  if (Array.isArray(normalized.line_items)) {
    normalized.line_items = normalized.line_items.map(item => ({
      ...item,
      date: item.date ? parseToISO(item.date) : item.date,
      service_date: item.service_date ? parseToISO(item.service_date) : item.service_date
    }));
  }
  
  return normalized;
}

export default {
  parseToISO,
  normalizeDates
};