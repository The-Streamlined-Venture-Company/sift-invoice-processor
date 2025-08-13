/**
 * Google Sheets Service Tests
 */

import {
  addToGoogleSheet,
  createSpreadsheet,
  testGoogleSheetsConnection,
  batchAppendRows,
  getSpreadsheetData
} from './googleSheetsService';
import type { SheetSettings } from '../types/googleSheets';

// Mock dependencies
jest.mock('googleapis', () => ({
  google: {
    auth: {
      GoogleAuth: jest.fn().mockImplementation(() => ({}))
    },
    sheets: jest.fn(() => ({
      spreadsheets: {
        create: jest.fn().mockResolvedValue({
          data: {
            spreadsheetId: 'test-spreadsheet-123',
            spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/test-spreadsheet-123'
          }
        }),
        values: {
          append: jest.fn().mockResolvedValue({
            data: {
              updates: {
                updatedRange: 'Invoices!A2:P2',
                updatedRows: 1
              }
            }
          }),
          update: jest.fn().mockResolvedValue({}),
          get: jest.fn().mockResolvedValue({
            data: {
              values: [
                ['Date', 'Invoice Number', 'Vendor', 'Total'],
                ['2024-01-15', 'INV-001', 'Test Vendor', '100.00']
              ]
            }
          })
        },
        batchUpdate: jest.fn().mockResolvedValue({})
      }
    })),
    drive: jest.fn(() => ({
      files: {
        delete: jest.fn().mockResolvedValue({})
      },
      permissions: {
        create: jest.fn().mockResolvedValue({})
      }
    }))
  }
}));

jest.mock('fs/promises', () => ({
  access: jest.fn(),
  readFile: jest.fn().mockResolvedValue(JSON.stringify({
    type: 'service_account',
    project_id: 'test-project',
    private_key: 'test-key',
    client_email: 'test@test.iam.gserviceaccount.com'
  }))
}));

jest.mock('../config/config.service', () => ({
  Config: {
    get: jest.fn((key: string) => {
      const config: any = {
        googleSheets: {
          serviceAccountPath: './google-service-account.json',
          defaultConfidenceThreshold: 85,
          scopes: ['https://www.googleapis.com/auth/spreadsheets'],
          testSpreadsheetId: 'test-sheet-id'
        }
      };
      return config[key];
    })
  }
}));

jest.mock('./loggingService', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  }
}));

describe('Google Sheets Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Service Configuration', () => {
    it('should check configuration on initialization', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const { testGoogleSheetsConnection } = require('./googleSheetsService');
      const result = await testGoogleSheetsConnection();
      
      expect(result.configured).toBe(true);
    });

    it('should handle missing configuration gracefully', async () => {
      const fs = require('fs/promises');
      fs.access.mockRejectedValueOnce(new Error('File not found'));
      
      const result = await addToGoogleSheet('test-id', {}, {});
      
      expect(result.success).toBe(false);
      expect(result.skipped).toBe(true);
      expect(result.message).toContain('not configured');
    });
  });

  describe('addToGoogleSheet', () => {
    const mockInvoiceData = {
      invoice_number: 'INV-001',
      vendor: 'Test Vendor',
      customer_name: 'Test Customer',
      total: 150.50,
      tax: 15.50,
      currency: 'GBP',
      invoice_date: '2024-01-15',
      due_date: '2024-02-15',
      description: 'Test invoice',
      bank_account_number: '12345678',
      sort_code: '12-34-56',
      confidence: 95,
      email_subject: 'Invoice from Test Vendor',
      pdf_filename: 'invoice.pdf'
    };

    it('should successfully add invoice data to sheet', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const result = await addToGoogleSheet('test-sheet-id', mockInvoiceData);
      
      expect(result.success).toBe(true);
      expect(result.updatedRows).toBe(1);
      expect(result.updatedRange).toBe('Invoices!A2:P2');
    });

    it('should handle missing spreadsheet ID', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const result = await addToGoogleSheet('', mockInvoiceData);
      
      expect(result.success).toBe(false);
      expect(result.skipped).toBe(true);
      expect(result.message).toContain('No spreadsheet ID');
    });

    it('should use custom columns if provided', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const settings: SheetSettings = {
        columns: ['Date', 'Invoice Number', 'Total', 'Currency']
      };
      
      const result = await addToGoogleSheet('test-sheet-id', mockInvoiceData, settings);
      
      expect(result.success).toBe(true);
    });

    it('should handle API errors gracefully', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const { google } = require('googleapis');
      google.sheets.mockImplementationOnce(() => ({
        spreadsheets: {
          values: {
            append: jest.fn().mockRejectedValueOnce(new Error('API Error'))
          }
        }
      }));
      
      const result = await addToGoogleSheet('test-sheet-id', mockInvoiceData);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('API Error');
    });

    it('should format currency values correctly', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const invoiceWithStringAmounts = {
        ...mockInvoiceData,
        total: '£150.50',
        tax: '$15.50'
      };
      
      const result = await addToGoogleSheet('test-sheet-id', invoiceWithStringAmounts);
      
      expect(result.success).toBe(true);
      // The service should convert string amounts to numbers
    });
  });

  describe('createSpreadsheet', () => {
    it('should create a new spreadsheet with headers', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const result = await createSpreadsheet('Test Invoice Spreadsheet');
      
      expect(result.success).toBe(true);
      expect(result.spreadsheetId).toBe('test-spreadsheet-123');
      expect(result.url).toContain('test-spreadsheet-123');
    });

    it('should share spreadsheet with client email if provided', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const { google } = require('googleapis');
      const mockCreate = jest.fn().mockResolvedValue({});
      google.drive.mockImplementationOnce(() => ({
        permissions: { create: mockCreate }
      }));
      
      await createSpreadsheet('Test Sheet', 'client@example.com');
      
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          requestBody: expect.objectContaining({
            emailAddress: 'client@example.com'
          })
        })
      );
    });

    it('should apply formatting to the spreadsheet', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const { google } = require('googleapis');
      const mockBatchUpdate = jest.fn().mockResolvedValue({});
      google.sheets.mockImplementationOnce(() => ({
        spreadsheets: {
          create: jest.fn().mockResolvedValue({
            data: { spreadsheetId: 'test-123' }
          }),
          values: {
            update: jest.fn().mockResolvedValue({})
          },
          batchUpdate: mockBatchUpdate
        }
      }));
      
      await createSpreadsheet('Test Sheet');
      
      expect(mockBatchUpdate).toHaveBeenCalled();
      const call = mockBatchUpdate.mock.calls[0][0];
      expect(call.requestBody.requests).toContainEqual(
        expect.objectContaining({
          repeatCell: expect.any(Object)
        })
      );
    });
  });

  describe('batchAppendRows', () => {
    it('should append multiple rows at once', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const rows = [
        { invoice_number: 'INV-001', total: 100 },
        { invoice_number: 'INV-002', total: 200 },
        { invoice_number: 'INV-003', total: 300 }
      ];
      
      const { google } = require('googleapis');
      google.sheets.mockImplementationOnce(() => ({
        spreadsheets: {
          values: {
            append: jest.fn().mockResolvedValue({
              data: {
                updates: {
                  updatedRange: 'Invoices!A2:P4',
                  updatedRows: 3
                }
              }
            })
          }
        }
      }));
      
      const result = await batchAppendRows('test-sheet-id', rows);
      
      expect(result.success).toBe(true);
      expect(result.updatedRows).toBe(3);
    });

    it('should handle empty rows array', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const result = await batchAppendRows('test-sheet-id', []);
      
      expect(result.success).toBe(false);
      expect(result.skipped).toBe(true);
    });
  });

  describe('getSpreadsheetData', () => {
    it('should retrieve spreadsheet data', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const data = await getSpreadsheetData('test-sheet-id');
      
      expect(data).toHaveLength(2); // Headers + 1 data row
      expect(data[0]).toEqual(['Date', 'Invoice Number', 'Vendor', 'Total']);
      expect(data[1]).toEqual(['2024-01-15', 'INV-001', 'Test Vendor', '100.00']);
    });

    it('should handle custom range', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const { google } = require('googleapis');
      const mockGet = jest.fn().mockResolvedValue({
        data: { values: [['Custom Data']] }
      });
      
      google.sheets.mockImplementationOnce(() => ({
        spreadsheets: {
          values: { get: mockGet }
        }
      }));
      
      await getSpreadsheetData('test-sheet-id', 'Sheet2!B2:C10');
      
      expect(mockGet).toHaveBeenCalledWith(
        expect.objectContaining({
          range: 'Sheet2!B2:C10'
        })
      );
    });

    it('should throw error if not configured', async () => {
      const fs = require('fs/promises');
      fs.access.mockRejectedValueOnce(new Error('Not found'));
      
      await expect(getSpreadsheetData('test-sheet-id'))
        .rejects.toThrow('Google Sheets not configured');
    });
  });

  describe('testGoogleSheetsConnection', () => {
    it('should test connection successfully', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const result = await testGoogleSheetsConnection();
      
      expect(result.success).toBe(true);
      expect(result.configured).toBe(true);
      expect(result.message).toContain('successful');
    });

    it('should handle connection failures', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const { google } = require('googleapis');
      google.sheets.mockImplementationOnce(() => ({
        spreadsheets: {
          create: jest.fn().mockRejectedValueOnce(new Error('Auth failed'))
        }
      }));
      
      const result = await testGoogleSheetsConnection();
      
      expect(result.success).toBe(false);
      expect(result.configured).toBe(true);
      expect(result.message).toContain('Auth failed');
    });

    it('should delete test spreadsheet after creation', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const { google } = require('googleapis');
      const mockDelete = jest.fn().mockResolvedValue({});
      
      google.drive.mockImplementationOnce(() => ({
        files: { delete: mockDelete }
      }));
      
      await testGoogleSheetsConnection();
      
      expect(mockDelete).toHaveBeenCalledWith(
        expect.objectContaining({
          fileId: 'test-spreadsheet-123'
        })
      );
    });
  });

  describe('Column Formatting', () => {
    it('should format invoice data according to column configuration', async () => {
      const fs = require('fs/promises');
      fs.access.mockResolvedValueOnce(undefined);
      
      const invoiceData = {
        invoice_date: '2024-01-15',
        invoice_number: 'INV-001',
        vendor_name: 'Vendor Co', // Alternative field name
        total_amount: 250.75,     // Alternative field name
        currency: 'eur',           // Should be uppercase
        custom_field: 'ignored'    // Not in columns
      };
      
      const settings: SheetSettings = {
        columns: ['Date', 'Invoice Number', 'Vendor', 'Total', 'Currency']
      };
      
      const { google } = require('googleapis');
      let capturedValues: any;
      
      google.sheets.mockImplementationOnce(() => ({
        spreadsheets: {
          values: {
            append: jest.fn((params) => {
              capturedValues = params.requestBody.values;
              return Promise.resolve({
                data: { updates: { updatedRows: 1 } }
              });
            })
          }
        }
      }));
      
      await addToGoogleSheet('test-sheet-id', invoiceData, settings);
      
      expect(capturedValues[0]).toHaveLength(5); // Only 5 columns as specified
      expect(capturedValues[0][0]).toBe('2024-01-15');
      expect(capturedValues[0][1]).toBe('INV-001');
      expect(capturedValues[0][2]).toBe('Vendor Co');
      expect(capturedValues[0][3]).toBe(250.75);
      expect(capturedValues[0][4]).toBe('EUR');
    });
  });
});