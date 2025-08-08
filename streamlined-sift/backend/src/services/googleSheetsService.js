import { google } from 'googleapis';
import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

let authClient = null;

const initializeAuth = async () => {
  if (authClient) return authClient;

  try {
    const serviceAccountPath = process.env.GOOGLE_SERVICE_ACCOUNT_PATH;
    
    if (!serviceAccountPath) {
      throw new Error('Google service account path not configured');
    }

    const credentials = JSON.parse(
      await fs.readFile(path.resolve(serviceAccountPath), 'utf8')
    );

    authClient = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/spreadsheets']
    });

    return authClient;
  } catch (error) {
    console.error('Error initializing Google auth:', error);
    throw error;
  }
};

export const addToGoogleSheet = async (spreadsheetId, invoiceData, sheetSettings = {}) => {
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
      'Status'
    ];

    const values = [[
      formatDate(invoiceData.date, sheetSettings.dateFormat),
      invoiceData.invoice_number || '',
      invoiceData.vendor || '',
      invoiceData.category || '',
      formatCurrency(invoiceData.subtotal || invoiceData.total - invoiceData.tax, sheetSettings.currency),
      formatCurrency(invoiceData.tax || 0, sheetSettings.currency),
      formatCurrency(invoiceData.total || 0, sheetSettings.currency),
      formatDate(invoiceData.due_date, sheetSettings.dateFormat),
      invoiceData.payment_terms || '',
      'Pending'
    ]];

    const sheetName = sheetSettings.sheetName || 'Invoices';
    const range = `${sheetName}!A:J`;

    const headerCheck = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${sheetName}!A1:J1`
    });

    if (!headerCheck.data.values || headerCheck.data.values.length === 0) {
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${sheetName}!A1:J1`,
        valueInputOption: 'RAW',
        requestBody: {
          values: [columns]
        }
      });

      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: 0,
                  startRowIndex: 0,
                  endRowIndex: 1
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: {
                      red: 0.95,
                      green: 0.95,
                      blue: 0.95
                    },
                    textFormat: {
                      bold: true
                    }
                  }
                },
                fields: 'userEnteredFormat(backgroundColor,textFormat)'
              }
            }
          ]
        }
      });
    }

    const response = await sheets.spreadsheets.values.append({
      spreadsheetId,
      range,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: {
        values
      }
    });

    return {
      success: true,
      updatedRange: response.data.updates.updatedRange,
      updatedRows: response.data.updates.updatedRows
    };
  } catch (error) {
    console.error('Error adding to Google Sheet:', error);
    throw error;
  }
};

export const createClientSpreadsheet = async (clientName) => {
  try {
    const auth = await initializeAuth();
    const sheets = google.sheets({ version: 'v4', auth });
    const drive = google.drive({ version: 'v3', auth });

    const response = await sheets.spreadsheets.create({
      requestBody: {
        properties: {
          title: `${clientName} - Invoices`
        },
        sheets: [
          {
            properties: {
              title: 'Invoices',
              gridProperties: {
                frozenRowCount: 1
              }
            }
          },
          {
            properties: {
              title: 'Summary'
            }
          }
        ]
      }
    });

    const spreadsheetId = response.data.spreadsheetId;

    const headers = [
      ['Date', 'Invoice Number', 'Vendor', 'Category', 'Subtotal', 'Tax', 'Total', 'Due Date', 'Payment Terms', 'Status']
    ];

    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: 'Invoices!A1:J1',
      valueInputOption: 'RAW',
      requestBody: {
        values: headers
      }
    });

    return {
      spreadsheetId,
      spreadsheetUrl: response.data.spreadsheetUrl
    };
  } catch (error) {
    console.error('Error creating spreadsheet:', error);
    throw error;
  }
};

const formatDate = (dateString, format = 'MM/DD/YYYY') => {
  if (!dateString) return '';
  
  const date = new Date(dateString);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const year = date.getFullYear();

  switch (format) {
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`;
    case 'YYYY-MM-DD':
      return `${year}-${month}-${day}`;
    default:
      return `${month}/${day}/${year}`;
  }
};

const formatCurrency = (amount, currency = 'USD') => {
  if (amount === null || amount === undefined) return '$0.00';
  
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency
  });
  
  return formatter.format(amount);
};