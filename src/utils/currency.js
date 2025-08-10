/**
 * Currency formatting utilities
 */

// Currency symbols mapping
const CURRENCY_SYMBOLS = {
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
 * @param {number} amount - The amount to format
 * @param {string} currency - The currency code (e.g., 'USD', 'GBP', 'EUR')
 * @returns {string} Formatted amount with currency symbol
 */
export function formatCurrency(amount, currency = 'USD') {
  if (amount === null || amount === undefined) {
    return '-';
  }
  
  const symbol = CURRENCY_SYMBOLS[currency?.toUpperCase()] || currency || '$';
  const formattedAmount = parseFloat(amount).toLocaleString(undefined, {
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
 * @param {string} currency - The currency code
 * @returns {string} Currency symbol
 */
export function getCurrencySymbol(currency = 'USD') {
  return CURRENCY_SYMBOLS[currency?.toUpperCase()] || currency || '$';
}

/**
 * Calculate total amount across different currencies
 * Returns an object with totals per currency
 */
export function calculateCurrencyTotals(emails) {
  const totals = {};
  
  emails.forEach(email => {
    // Check for total in multiple places based on data structure
    const total = email.total || email.extracted_data?.data?.total || email.extracted_data?.total;
    const currency = email.currency || email.extracted_data?.data?.currency || email.extracted_data?.currency || 'USD';
    
    if (total) {
      if (!totals[currency]) {
        totals[currency] = 0;
      }
      totals[currency] += parseFloat(total);
    }
  });
  
  return totals;
}

export default {
  formatCurrency,
  getCurrencySymbol,
  calculateCurrencyTotals
};