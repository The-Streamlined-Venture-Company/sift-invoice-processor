import { google } from 'googleapis';
import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

// Define logger
const logger = global.logger || console;

let authClient = null;
let sheetsConfigured = false;

// Check if Google Sheets is configured at startup
const checkSheetsConfiguration = async () => {
  try {
    const serviceAccountPath = process.env.GOOGLE_SERVICE_ACCOUNT_PATH || './google-service-account.json';
    await fs.access(path.resolve(serviceAccountPath));
    sheetsConfigured = true;
    logger.info('✅ Google Sheets integration available');
  } catch {
    sheetsConfigured = false;
    logger.info('⚠️  Google Sheets not configured - app will work without sheet export');
    logger.info('   To enable: Follow docs/guides/GOOGLE_SHEETS_SETUP.md');
  }
};

// Check configuration on module load
checkSheetsConfiguration();

const initializeAuth = async () => {
  if (authClient) return authClient;

  try {
    const serviceAccountPath = process.env.GOOGLE_SERVICE_ACCOUNT_PATH || './google-service-account.json';
    
    const credentials = JSON.parse(
      await fs.readFile(path.resolve(serviceAccountPath), 'utf8')
    );

    authClient = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/spreadsheets']
    });

    return authClient;
  } catch (error) {
    console.error('Error initializing Google auth:', error.message);
    throw error;
  }
};

export const addToGoogleSheet = async (spreadsheetId, invoiceData, sheetSettings = {}) => {
  // Skip if Google Sheets not configured
  if (!sheetsConfigured) {
    logger.info('📊 Skipping Google Sheets export (not configured)');
    return { 
      success: false, 
      skipped: true,
      message: 'Google Sheets not configured - data saved to database only' 
    };
  }

  // Also skip if no spreadsheet ID provided
  if (!spreadsheetId) {
    logger.info('📊 No spreadsheet ID provided - skipping export');
    return { 
      success: false, 
      skipped: true,
      message: 'No spreadsheet ID configured for this client' 
    };
  }

  try {
    const auth = await initializeAuth();
    const sheets = google.sheets({ version: 'v4', auth });

    const columns = sheetSettings.columns || [
      'Date',
      'Invoice Number',
      'Vendor',
      'Category',
      'Subtotal',
      'Tax',
      'Total',
      'Due Date',
      'Payment Terms',
      'Confidence Score',
      'Processed At'
    ];

    const values = [[
      invoiceData.date || new Date().toISOString().split('T')[0],
      invoiceData.invoice_number || 'N/A',
      invoiceData.vendor || 'Unknown Vendor',
      invoiceData.category || 'Uncategorized',
      invoiceData.subtotal || invoiceData.total || 0,
      invoiceData.tax || 0,
      invoiceData.total || 0,
      invoiceData.due_date || 'N/A',
      invoiceData.payment_terms || 'N/A',
      invoiceData.confidence || 0,
      new Date().toISOString()
    ]];

    const sheetName = sheetSettings.sheetName || 'Sheet1';
    const range = `${sheetName}!A:K`;

    // Try to append data to the sheet
    const response = await sheets.spreadsheets.values.append({
      spreadsheetId,
      range,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values }
    });

    logger.info('✅ Data added to Google Sheet successfully');
    return { 
      success: true, 
      updatedRange: response.data.updates.updatedRange,
      updatedRows: response.data.updates.updatedRows
    };

  } catch (error) {
    console.error('Error adding to Google Sheet:', error.message);
    
    // Don't throw - just log and return failure
    // This allows the app to continue working even if Sheets fails
    return { 
      success: false, 
      error: error.message,
      message: 'Failed to export to Google Sheets - data saved to database only'
    };
  }
};

// Function to create a new spreadsheet
export const createSpreadsheet = async (title, clientEmail) => {
  if (!sheetsConfigured) {
    return { 
      success: false, 
      message: 'Google Sheets not configured' 
    };
  }

  try {
    const auth = await initializeAuth();
    const sheets = google.sheets({ version: 'v4', auth });

    const response = await sheets.spreadsheets.create({
      requestBody: {
        properties: { title },
        sheets: [{
          properties: {
            title: 'Invoices',
            gridProperties: { rowCount: 1000, columnCount: 12 }
          }
        }]
      }
    });

    const spreadsheetId = response.data.spreadsheetId;
    
    // Add headers
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: 'Invoices!A1:K1',
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [[
          'Date', 'Invoice Number', 'Vendor', 'Category', 
          'Subtotal', 'Tax', 'Total', 'Due Date', 
          'Payment Terms', 'Confidence Score', 'Processed At'
        ]]
      }
    });

    logger.info(`✅ Created new spreadsheet: ${title}`);
    return { 
      success: true, 
      spreadsheetId,
      url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}`
    };

  } catch (error) {
    logger.error('Error creating spreadsheet:', error);
    return { 
      success: false, 
      error: error.message 
    };
  }
};

// Function to test connection
export const testGoogleSheetsConnection = async () => {
  if (!sheetsConfigured) {
    return { 
      success: false, 
      configured: false,
      message: 'Google Sheets not configured - follow setup guide' 
    };
  }

  try {
    const auth = await initializeAuth();
    const sheets = google.sheets({ version: 'v4', auth });
    
    // Try to get spreadsheet list (minimal API call)
    await sheets.spreadsheets.create({
      requestBody: {
        properties: { title: 'Sift Connection Test' }
      }
    });
    
    return { 
      success: true, 
      configured: true,
      message: 'Google Sheets connection successful' 
    };
  } catch (error) {
    return { 
      success: false,
      configured: true, 
      message: `Connection failed: ${error.message}` 
    };
  }
};

export default {
  addToGoogleSheet,
  createSpreadsheet,
  testGoogleSheetsConnection
};