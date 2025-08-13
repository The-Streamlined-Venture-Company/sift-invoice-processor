/**
 * Currency detection and normalization utility
 * Ensures proper currency codes even when AI fails to extract them
 */

import { logger } from '../services/logger.js';

interface InvoiceData {
  currency?: string;
  vendor?: string;
  [key: string]: any;
}

/**
 * Detect currency from various clues in the invoice data
 */
export function detectCurrency(data: InvoiceData | null): string {
  if (!data) return 'USD'; // Default fallback
  
  // If currency is already properly set, validate and return it
  if (data.currency) {
    const normalized = normalizeCurrencyCode(data.currency);
    if (normalized) return normalized;
  }
  
  // Check for currency symbols in amounts or text
  const textToSearch = JSON.stringify(data).toLowerCase();
  
  // Currency symbol detection
  if (textToSearch.includes('£') || textToSearch.includes('gbp')) {
    return 'GBP';
  }
  if (textToSearch.includes('€') || textToSearch.includes('eur')) {
    return 'EUR';
  }
  if (textToSearch.includes('$')) {
    // Need to distinguish between USD, CAD, AUD, etc.
    if (hasUSIndicators(data)) return 'USD';
    if (hasCanadianIndicators(data)) return 'CAD';
    if (hasAustralianIndicators(data)) return 'AUD';
    return 'USD'; // Default for $
  }
  if (textToSearch.includes('¥') || textToSearch.includes('jpy')) {
    return 'JPY';
  }
  if (textToSearch.includes('₹') || textToSearch.includes('inr')) {
    return 'INR';
  }
  
  // Country/location-based detection
  if (hasUKIndicators(data)) return 'GBP';
  if (hasEUIndicators(data)) return 'EUR';
  if (hasUSIndicators(data)) return 'USD';
  
  // Vendor-based detection
  const vendorCurrencyMap: Record<string, string> = {
    'crown gas': 'GBP',
    'british gas': 'GBP',
    'bt': 'GBP',
    'virgin media': 'GBP',
    'vodafone uk': 'GBP',
    'edf energy': 'GBP',
    'thames water': 'GBP',
    'rentokil': 'GBP',
    'first mile': 'GBP',
    'vinyl factory': 'GBP'
  };
  
  const vendorLower = (data.vendor || '').toLowerCase();
  for (const [vendor, currency] of Object.entries(vendorCurrencyMap)) {
    if (vendorLower.includes(vendor)) {
      return currency;
    }
  }
  
  // Default based on common patterns
  return 'USD';
}

/**
 * Normalize currency codes to ISO 4217 standard
 */
function normalizeCurrencyCode(currency: string | undefined | null): string | null {
  if (!currency) return null;
  
  const normalized = currency.toString().toUpperCase().trim();
  
  // Direct ISO codes
  const validCodes = [
    'USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD',
    'CNY', 'INR', 'KRW', 'SGD', 'HKD', 'NOK', 'SEK', 'DKK',
    'PLN', 'THB', 'IDR', 'HUF', 'CZK', 'ILS', 'CLP', 'PHP',
    'AED', 'COP', 'SAR', 'MYR', 'RON', 'ZAR', 'RUB', 'BRL'
  ];
  
  if (validCodes.includes(normalized)) {
    return normalized;
  }
  
  // Common variations
  const currencyMap: Record<string, string> = {
    'POUNDS': 'GBP',
    'POUND': 'GBP',
    'STERLING': 'GBP',
    'POUNDS STERLING': 'GBP',
    'BRITISH POUNDS': 'GBP',
    'UK POUNDS': 'GBP',
    'EUROS': 'EUR',
    'EURO': 'EUR',
    'DOLLARS': 'USD',
    'DOLLAR': 'USD',
    'US DOLLARS': 'USD',
    'US DOLLAR': 'USD',
    'YEN': 'JPY',
    'RUPEES': 'INR',
    'RUPEE': 'INR'
  };
  
  return currencyMap[normalized] || null;
}

/**
 * Check for UK indicators in the data
 */
function hasUKIndicators(data: InvoiceData): boolean {
  const text = JSON.stringify(data).toLowerCase();
  const ukIndicators = [
    'united kingdom', 'uk', 'london', 'manchester', 'birmingham',
    'glasgow', 'edinburgh', 'liverpool', 'bristol', 'cardiff',
    'england', 'scotland', 'wales', 'northern ireland',
    'wc1', 'wc2', 'ec1', 'ec2', 'sw1', 'nw1', 'se1', // London postcodes
    'vat', 'hmrc', 'ltd', 'plc', 'limited'
  ];
  
  return ukIndicators.some(indicator => text.includes(indicator));
}

/**
 * Check for EU indicators in the data
 */
function hasEUIndicators(data: InvoiceData): boolean {
  const text = JSON.stringify(data).toLowerCase();
  const euIndicators = [
    'germany', 'france', 'italy', 'spain', 'netherlands',
    'belgium', 'austria', 'greece', 'portugal', 'ireland',
    'berlin', 'paris', 'rome', 'madrid', 'amsterdam',
    'brussels', 'vienna', 'athens', 'lisbon', 'dublin',
    'gmbh', 'sarl', 'srl', 'bv', 'nv', 'ag', 'sa'
  ];
  
  return euIndicators.some(indicator => text.includes(indicator));
}

/**
 * Check for US indicators in the data
 */
function hasUSIndicators(data: InvoiceData): boolean {
  const text = JSON.stringify(data).toLowerCase();
  const usIndicators = [
    'united states', 'usa', 'u.s.', 'us',
    'new york', 'los angeles', 'chicago', 'houston', 'phoenix',
    'philadelphia', 'san antonio', 'san diego', 'dallas', 'san jose',
    'ca ', 'ny ', 'tx ', 'fl ', 'il ', 'pa ', 'oh ', 'ga ', 'nc ', 'mi ',
    'inc', 'corp', 'llc', 'incorporated', 'corporation',
    'ein', 'federal tax', 'irs'
  ];
  
  return usIndicators.some(indicator => text.includes(indicator));
}

/**
 * Check for Canadian indicators
 */
function hasCanadianIndicators(data: InvoiceData): boolean {
  const text = JSON.stringify(data).toLowerCase();
  const canadianIndicators = [
    'canada', 'canadian', 'toronto', 'vancouver', 'montreal',
    'calgary', 'ottawa', 'edmonton', 'winnipeg', 'quebec',
    'on ', 'qc ', 'bc ', 'ab ', 'mb ', 'sk ', 'ns ', 'nb ',
    'gst', 'hst', 'pst'
  ];
  
  return canadianIndicators.some(indicator => text.includes(indicator));
}

/**
 * Check for Australian indicators
 */
function hasAustralianIndicators(data: InvoiceData): boolean {
  const text = JSON.stringify(data).toLowerCase();
  const australianIndicators = [
    'australia', 'australian', 'sydney', 'melbourne', 'brisbane',
    'perth', 'adelaide', 'gold coast', 'canberra', 'hobart',
    'nsw', 'vic', 'qld', 'wa', 'sa', 'tas', 'act', 'nt',
    'abn', 'acn', 'gst', 'pty ltd'
  ];
  
  return australianIndicators.some(indicator => text.includes(indicator));
}

/**
 * Ensure extracted data has proper currency
 */
export function ensureCurrency(data: InvoiceData | null): InvoiceData | null {
  if (!data) return data;
  
  const dataCopy = { ...data };
  
  // Detect and set currency if missing or invalid
  if (!dataCopy.currency || !normalizeCurrencyCode(dataCopy.currency)) {
    dataCopy.currency = detectCurrency(dataCopy);
    
    logger.info(`💱 Currency detection: ${dataCopy.currency} (vendor: ${dataCopy.vendor || 'unknown'})`);
  }
  
  return dataCopy;
}

export default {
  detectCurrency,
  ensureCurrency
};