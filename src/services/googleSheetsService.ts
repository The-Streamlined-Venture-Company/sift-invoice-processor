/**
 * Google Sheets Service
 * Handles exporting invoice data to Google Sheets
 */

import { google, sheets_v4 } from 'googleapis';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Config } from '../config/config.service';
import { logger } from './loggingService';
import type {
  GoogleSheetsConfig,
  SheetSettings,
  SheetRow,
  SheetUpdateResult,
  GoogleServiceAccount,
  CreateSpreadsheetResult,
  ConnectionTestResult,
  AppendDataOptions
} from '../types/googleSheets';

/**
 * Google Sheets service state
 */
class GoogleSheetsServiceState {
  private authClient: any = null;
  private sheetsConfigured: boolean = false;
  private configChecked: boolean = false;

  async checkConfiguration(): Promise<boolean> {
    if (this.configChecked) {
      return this.sheetsConfigured;
    }

    try {
      const serviceAccountPath = Config.get('googleSheets').serviceAccountPath;
      await fs.access(path.resolve(serviceAccountPath));
      this.sheetsConfigured = true;
      this.configChecked = true;
      logger.info('Google Sheets integration available');
      return true;
    } catch {
      this.sheetsConfigured = false;
      this.configChecked = true;
      logger.warn('Google Sheets not configured - app will work without sheet export');
      logger.info('To enable: Follow docs/guides/GOOGLE_SHEETS_SETUP.md');
      return false;
    }
  }

  async getAuthClient() {
    if (this.authClient) {
      return this.authClient;
    }

    const serviceAccountPath = Config.get('googleSheets').serviceAccountPath;
    
    const credentials: GoogleServiceAccount = JSON.parse(
      await fs.readFile(path.resolve(serviceAccountPath), 'utf8')
    );

    this.authClient = new google.auth.GoogleAuth({
      credentials,
      scopes: Config.get('googleSheets').scopes
    });

    return this.authClient;
  }

  isConfigured(): boolean {
    return this.sheetsConfigured;
  }

  reset(): void {
    this.authClient = null;
    this.sheetsConfigured = false;
    this.configChecked = false;
  }
}

// Service state instance
const serviceState = new GoogleSheetsServiceState();

// Initialize on module load
serviceState.checkConfiguration();

/**
 * Get Google Sheets API client
 */
async function getSheetsClient(): Promise<sheets_v4.Sheets> {
  const auth = await serviceState.getAuthClient();
  return google.sheets({ version: 'v4', auth });
}

/**
 * Format invoice data for Google Sheets
 */
function formatInvoiceRow(
  invoiceData: any,
  columns: string[]
): any[] {
  const columnMapping: Record<string, () => any> = {
    'Date': () => invoiceData.date || invoiceData.invoice_date || new Date().toISOString().split('T')[0],
    'Invoice Number': () => invoiceData.invoice_number || 'N/A',
    'Vendor': () => invoiceData.vendor || invoiceData.vendor_name || 'Unknown Vendor',
    'Customer': () => invoiceData.customer_name || 'N/A',
    'Category': () => invoiceData.category || 'Uncategorized',
    'Subtotal': () => formatCurrency(invoiceData.subtotal || invoiceData.total || 0),
    'Tax': () => formatCurrency(invoiceData.tax || invoiceData.tax_amount || 0),
    'Total': () => formatCurrency(invoiceData.total || invoiceData.total_amount || 0),
    'Currency': () => invoiceData.currency || 'GBP',
    'Due Date': () => invoiceData.due_date || 'N/A',
    'Payment Terms': () => invoiceData.payment_terms || 'N/A',
    'Description': () => invoiceData.description || '',
    'Bank Account': () => invoiceData.bank_account_number || '',
    'Sort Code': () => invoiceData.sort_code || '',
    'Confidence Score': () => invoiceData.confidence || 0,
    'Processed At': () => new Date().toISOString(),
    'Email Subject': () => invoiceData.email_subject || '',
    'PDF Filename': () => invoiceData.pdf_filename || ''
  };

  return columns.map(column => {
    const formatter = columnMapping[column];
    return formatter ? formatter() : '';
  });
}

/**
 * Format currency values
 */
function formatCurrency(value: number | string): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const num = parseFloat(value.replace(/[£€$,]/g, ''));
    return isNaN(num) ? 0 : num;
  }
  return 0;
}

/**
 * Get default columns for invoice sheet
 */
function getDefaultColumns(): string[] {
  return [
    'Date',
    'Invoice Number',
    'Vendor',
    'Customer',
    'Description',
    'Total',
    'Currency',
    'Tax',
    'Due Date',
    'Payment Terms',
    'Bank Account',
    'Sort Code',
    'Confidence Score',
    'Email Subject',
    'PDF Filename',
    'Processed At'
  ];
}

/**
 * Add invoice data to Google Sheet
 */
export async function addToGoogleSheet(
  spreadsheetId: string,
  invoiceData: any,
  sheetSettings: SheetSettings = {}
): Promise<SheetUpdateResult> {
  // Check if configured
  const isConfigured = await serviceState.checkConfiguration();
  
  if (!isConfigured) {
    logger.info('Skipping Google Sheets export (not configured)');
    return {
      success: false,
      skipped: true,
      message: 'Google Sheets not configured - data saved to database only'
    };
  }

  // Check spreadsheet ID
  if (!spreadsheetId) {
    logger.info('No spreadsheet ID provided - skipping export');
    return {
      success: false,
      skipped: true,
      message: 'No spreadsheet ID configured for this client'
    };
  }

  try {
    const sheets = await getSheetsClient();
    
    // Get columns configuration
    const columns = sheetSettings.columns || getDefaultColumns();
    const values = [formatInvoiceRow(invoiceData, columns)];
    
    // Determine sheet name and range
    const sheetName = sheetSettings.sheetName || 'Invoices';
    const columnLetter = String.fromCharCode(65 + columns.length - 1); // A=65
    const range = `${sheetName}!A:${columnLetter}`;

    // Append data to sheet
    const response = await sheets.spreadsheets.values.append({
      spreadsheetId,
      range,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values }
    });

    logger.info('Data added to Google Sheet successfully', {
      spreadsheetId,
      updatedRange: response.data.updates?.updatedRange
    });

    return {
      success: true,
      updatedRange: response.data.updates?.updatedRange,
      updatedRows: response.data.updates?.updatedRows || 0
    };

  } catch (error: any) {
    logger.error('Error adding to Google Sheet', error);
    
    // Return error without throwing
    return {
      success: false,
      error: error.message,
      message: 'Failed to export to Google Sheets - data saved to database only'
    };
  }
}

/**
 * Create a new spreadsheet with invoice template
 */
export async function createSpreadsheet(
  title: string,
  clientEmail?: string
): Promise<CreateSpreadsheetResult> {
  const isConfigured = await serviceState.checkConfiguration();
  
  if (!isConfigured) {
    return {
      success: false,
      message: 'Google Sheets not configured'
    };
  }

  try {
    const sheets = await getSheetsClient();
    const columns = getDefaultColumns();

    // Create spreadsheet with initial sheet
    const response = await sheets.spreadsheets.create({
      requestBody: {
        properties: {
          title,
          locale: 'en_GB',
          timeZone: 'Europe/London'
        },
        sheets: [{
          properties: {
            title: 'Invoices',
            gridProperties: {
              rowCount: 1000,
              columnCount: columns.length + 2
            }
          }
        }]
      }
    });

    const spreadsheetId = response.data.spreadsheetId!;
    
    // Add headers
    const columnLetter = String.fromCharCode(65 + columns.length - 1);
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `Invoices!A1:${columnLetter}1`,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [columns]
      }
    });

    // Apply formatting
    await applySpreadsheetFormatting(sheets, spreadsheetId, columns.length);

    // Share with client if email provided
    if (clientEmail) {
      await shareSpreadsheet(spreadsheetId, clientEmail);
    }

    logger.info(`Created new spreadsheet: ${title}`, { spreadsheetId });
    
    return {
      success: true,
      spreadsheetId,
      url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}`
    };

  } catch (error: any) {
    logger.error('Error creating spreadsheet', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Apply formatting to spreadsheet
 */
async function applySpreadsheetFormatting(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  columnCount: number
): Promise<void> {
  try {
    const requests = [
      // Bold headers
      {
        repeatCell: {
          range: {
            sheetId: 0,
            startRowIndex: 0,
            endRowIndex: 1,
            startColumnIndex: 0,
            endColumnIndex: columnCount
          },
          cell: {
            userEnteredFormat: {
              textFormat: { bold: true },
              backgroundColor: { red: 0.9, green: 0.9, blue: 0.9 }
            }
          },
          fields: 'userEnteredFormat.textFormat,userEnteredFormat.backgroundColor'
        }
      },
      // Freeze header row
      {
        updateSheetProperties: {
          properties: {
            sheetId: 0,
            gridProperties: {
              frozenRowCount: 1
            }
          },
          fields: 'gridProperties.frozenRowCount'
        }
      },
      // Auto-resize columns
      {
        autoResizeDimensions: {
          dimensions: {
            sheetId: 0,
            dimension: 'COLUMNS',
            startIndex: 0,
            endIndex: columnCount
          }
        }
      }
    ];

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests }
    });

  } catch (error) {
    logger.warn('Failed to apply spreadsheet formatting', error);
    // Non-critical error - continue
  }
}

/**
 * Share spreadsheet with email
 */
async function shareSpreadsheet(
  spreadsheetId: string,
  email: string,
  role: 'reader' | 'writer' = 'writer'
): Promise<void> {
  try {
    const auth = await serviceState.getAuthClient();
    const drive = google.drive({ version: 'v3', auth });

    await drive.permissions.create({
      fileId: spreadsheetId,
      requestBody: {
        type: 'user',
        role,
        emailAddress: email
      }
    });

    logger.info(`Shared spreadsheet with ${email}`, { spreadsheetId, role });
  } catch (error) {
    logger.warn(`Failed to share spreadsheet with ${email}`, error);
    // Non-critical error - continue
  }
}

/**
 * Test Google Sheets connection
 */
export async function testGoogleSheetsConnection(): Promise<ConnectionTestResult> {
  const isConfigured = await serviceState.checkConfiguration();
  
  if (!isConfigured) {
    return {
      success: false,
      configured: false,
      message: 'Google Sheets not configured - follow setup guide'
    };
  }

  try {
    const sheets = await getSheetsClient();
    
    // Create test spreadsheet
    const response = await sheets.spreadsheets.create({
      requestBody: {
        properties: {
          title: `Sift Connection Test - ${new Date().toISOString()}`
        }
      }
    });

    // Delete test spreadsheet
    if (response.data.spreadsheetId) {
      try {
        const auth = await serviceState.getAuthClient();
        const drive = google.drive({ version: 'v3', auth });
        await drive.files.delete({
          fileId: response.data.spreadsheetId
        });
      } catch {
        // Ignore deletion errors
      }
    }
    
    return {
      success: true,
      configured: true,
      message: 'Google Sheets connection successful'
    };
  } catch (error: any) {
    return {
      success: false,
      configured: true,
      message: `Connection failed: ${error.message}`
    };
  }
}

/**
 * Batch append multiple rows
 */
export async function batchAppendRows(
  spreadsheetId: string,
  rows: any[],
  sheetSettings: SheetSettings = {}
): Promise<SheetUpdateResult> {
  const isConfigured = await serviceState.checkConfiguration();
  
  if (!isConfigured || !spreadsheetId || rows.length === 0) {
    return {
      success: false,
      skipped: true,
      message: 'Cannot append rows - missing configuration or data'
    };
  }

  try {
    const sheets = await getSheetsClient();
    const columns = sheetSettings.columns || getDefaultColumns();
    
    // Format all rows
    const values = rows.map(row => formatInvoiceRow(row, columns));
    
    const sheetName = sheetSettings.sheetName || 'Invoices';
    const columnLetter = String.fromCharCode(65 + columns.length - 1);
    const range = `${sheetName}!A:${columnLetter}`;

    const response = await sheets.spreadsheets.values.append({
      spreadsheetId,
      range,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values }
    });

    logger.info(`Batch added ${rows.length} rows to Google Sheet`, {
      spreadsheetId,
      updatedRange: response.data.updates?.updatedRange
    });

    return {
      success: true,
      updatedRange: response.data.updates?.updatedRange,
      updatedRows: response.data.updates?.updatedRows || 0
    };

  } catch (error: any) {
    logger.error('Error batch appending to Google Sheet', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get spreadsheet data
 */
export async function getSpreadsheetData(
  spreadsheetId: string,
  range: string = 'Invoices!A:Z'
): Promise<any[][]> {
  const isConfigured = await serviceState.checkConfiguration();
  
  if (!isConfigured) {
    throw new Error('Google Sheets not configured');
  }

  try {
    const sheets = await getSheetsClient();
    
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range
    });

    return response.data.values || [];
  } catch (error: any) {
    logger.error('Error reading spreadsheet', error);
    throw error;
  }
}

/**
 * Export for testing
 */
export async function testExport(testData: any): Promise<void> {
  const config = Config.get('googleSheets');
  
  if (!config.testSpreadsheetId) {
    logger.info('❌ No test spreadsheet ID configured');
    logger.info('   Set GOOGLE_SHEETS_TEST_ID in .env');
    return;
  }

  logger.info('🧪 Testing Google Sheets export...');
  
  const result = await addToGoogleSheet(
    config.testSpreadsheetId,
    testData
  );

  if (result.success) {
    logger.info('✅ Test successful!');
    logger.info(`   Updated range: ${result.updatedRange}`);
    logger.info(`   Rows added: ${result.updatedRows}`);
  } else if (result.skipped) {
    logger.info('⏭️  Test skipped:', { message: result.message });
  } else {
    logger.error('❌ Test failed:', result.error as Error);
  }
}

// Default export for compatibility
export default {
  addToGoogleSheet,
  createSpreadsheet,
  testGoogleSheetsConnection,
  batchAppendRows,
  getSpreadsheetData
};