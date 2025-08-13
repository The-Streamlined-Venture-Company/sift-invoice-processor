/**
 * Currency formatting utilities
 */

import { CurrencyInfo, Invoice, ProcessedEmail } from '../types/index.js';

// Currency symbols mapping
const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  GBP: '£',
  EUR: '€',
  JPY: '¥',
  CAD: 'C$',
  AUD: 'A$',
  CHF: 'Fr',
  CNY: '¥',
  INR: '₹',
  // Add more as needed
};

/**
 * Format amount with appropriate currency symbol
 * @param amount - The amount to format
 * @param currency - The currency code (e.g., 'USD', 'GBP', 'EUR')
 * @returns Formatted amount with currency symbol
 */
export function formatCurrency(amount: number | string | null | undefined, currency: string = 'USD'): string {
  if (amount === null || amount === undefined) {
    return '-';
  }
  
  const symbol = CURRENCY_SYMBOLS[currency?.toUpperCase()] || currency || '$';
  const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  
  if (isNaN(numericAmount)) {
    return '-';
  }
  
  const formattedAmount = numericAmount.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
  
  // For currencies like EUR, the symbol sometimes goes after
  if (currency === 'EUR') {
    return `€${formattedAmount}`;
  }
  
  return `${symbol}${formattedAmount}`;
}

/**
 * Get currency symbol from currency code
 * @param currency - The currency code
 * @returns Currency symbol
 */
export function getCurrencySymbol(currency: string = 'USD'): string {
  return CURRENCY_SYMBOLS[currency?.toUpperCase()] || currency || '$';
}

/**
 * Calculate total amount across different currencies
 * Returns an object with totals per currency
 */
export function calculateCurrencyTotals(emails: (Invoice | ProcessedEmail)[]): Record<string, { total: number; count: number }> {
  const totals: Record<string, { total: number; count: number }> = {};
  
  emails.forEach(email => {
    // Check for total in multiple places based on data structure
    const total = email.total || (email as any).extracted_data?.data?.total || (email as any).extracted_data?.total;
    const currency = email.currency || (email as any).extracted_data?.data?.currency || (email as any).extracted_data?.currency || 'USD';
    
    if (total) {
      if (!totals[currency]) {
        totals[currency] = { total: 0, count: 0 };
      }
      totals[currency].total += typeof total === 'string' ? parseFloat(total) : total;
      totals[currency].count += 1;
    }
  });
  
  return totals;
}

/**
 * Get currency information
 */
export function getCurrencyInfo(currencyCode: string): CurrencyInfo {
  const code = currencyCode.toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] || code;
  
  const currencyNames: Record<string, string> = {
    USD: 'US Dollar',
    GBP: 'British Pound',
    EUR: 'Euro',
    JPY: 'Japanese Yen',
    CAD: 'Canadian Dollar',
    AUD: 'Australian Dollar',
    CHF: 'Swiss Franc',
    CNY: 'Chinese Yuan',
    INR: 'Indian Rupee'
  };
  
  return {
    code,
    symbol,
    name: currencyNames[code] || code
  };
}

export default {
  formatCurrency,
  getCurrencySymbol,
  calculateCurrencyTotals,
  getCurrencyInfo
};