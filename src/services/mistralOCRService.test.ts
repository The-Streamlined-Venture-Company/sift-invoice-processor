/**
 * Mistral OCR Service Tests
 */

import { 
  processWithMistralOCR,
  testOCR
} from './mistralOCRService';
import type { MistralOCROptions, MistralOCRResult } from '../types/mistral';

// Mock dependencies
jest.mock('@mistralai/mistralai', () => ({
  Mistral: jest.fn().mockImplementation(() => ({
    chat: {
      complete: jest.fn().mockResolvedValue({
        choices: [{
          message: {
            content: JSON.stringify({
              invoices: [{
                invoice_number: 'INV-001',
                vendor: 'Test Vendor',
                total: 100.00,
                currency: 'GBP',
                invoice_date: '2024-01-15',
                due_date: '2024-02-15'
              }],
              confidence: 95,
              confidence_explanation: 'High quality scan'
            })
          }
        }],
        usage: {
          inputTokens: 1000,
          outputTokens: 500,
          totalTokens: 1500
        }
      })
    }
  }))
}));

jest.mock('../config/config.service', () => ({
  Config: {
    get: jest.fn((key: string) => {
      const config: any = {
        mistral: {
          apiKey: 'test-key',
          ocrModel: 'mistral-ocr-latest',
          extractionModel: 'mistral-small-latest',
          visionModel: 'pixtral-latest',
          ocrCostPerPage: 0.001,
          extractionCostPerMillionTokens: 0.15,
          maxChunkSize: 15000,
          maxRetries: 3,
          retryDelay: 100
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

jest.mock('../utils/pdfToImage', () => ({
  convertPDFToImages: jest.fn().mockResolvedValue([
    { page: 1, data: 'base64imagedata1' },
    { page: 2, data: 'base64imagedata2' }
  ])
}));

jest.mock('fs/promises', () => ({
  readFile: jest.fn().mockResolvedValue(Buffer.from('mock pdf content')),
  writeFile: jest.fn().mockResolvedValue(undefined)
}));

jest.mock('path', () => ({
  basename: jest.fn((path: string) => path.split('/').pop())
}));

describe('Mistral OCR Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('processWithMistralOCR', () => {
    const mockPdfBuffer = Buffer.from('mock pdf content');
    const mockFilename = 'test-invoice.pdf';

    it('should successfully process a PDF and extract invoice data', async () => {
      const result = await processWithMistralOCR(mockPdfBuffer, mockFilename);

      expect(result.success).toBe(true);
      expect(result.invoices).toBeDefined();
      expect(result.invoices?.length).toBe(1);
      expect(result.invoices?.[0].invoice_number).toBe('INV-001');
      expect(result.invoices?.[0].vendor).toBe('Test Vendor');
      expect(result.usage).toBeDefined();
    });

    it('should handle custom fields in options', async () => {
      const options: MistralOCROptions = {
        customFields: [
          { id: 'po_number', name: 'PO Number', description: 'Purchase Order Number' }
        ]
      };

      const result = await processWithMistralOCR(mockPdfBuffer, mockFilename, options);
      
      expect(result.success).toBe(true);
      expect(result.invoices).toBeDefined();
    });

    it('should detect and handle privacy-masked content', async () => {
      // Mock OCR response with masked content
      const { Mistral } = require('@mistralai/mistralai');
      Mistral.mockImplementationOnce(() => ({
        chat: {
          complete: jest.fn().mockResolvedValueOnce({
            choices: [{
              message: {
                content: 'Invoice details: **************REDACTED**************'
              }
            }]
          })
        }
      }));

      const result = await processWithMistralOCR(mockPdfBuffer, mockFilename);
      
      // Should switch to vision processing
      expect(result.success).toBe(true);
    });

    it('should handle OCR extraction failures', async () => {
      const { Mistral } = require('@mistralai/mistralai');
      Mistral.mockImplementationOnce(() => ({
        chat: {
          complete: jest.fn().mockRejectedValueOnce(new Error('API error'))
        }
      }));

      const result = await processWithMistralOCR(mockPdfBuffer, mockFilename);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('API error');
    });

    it('should retry on transient failures', async () => {
      const { Mistral } = require('@mistralai/mistralai');
      const mockComplete = jest.fn()
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce({
          choices: [{
            message: {
              content: JSON.stringify({
                invoices: [{ invoice_number: 'INV-002' }],
                confidence: 90
              })
            }
          }]
        });

      Mistral.mockImplementationOnce(() => ({
        chat: { complete: mockComplete }
      }));

      const result = await processWithMistralOCR(mockPdfBuffer, mockFilename);
      
      expect(result.success).toBe(true);
      expect(mockComplete).toHaveBeenCalledTimes(2); // Initial + 1 retry
    });

    it('should handle large PDFs by chunking', async () => {
      // Mock a large OCR response
      const largeText = 'x'.repeat(20000); // Exceeds maxChunkSize
      
      const { Mistral } = require('@mistralai/mistralai');
      Mistral.mockImplementationOnce(() => ({
        chat: {
          complete: jest.fn()
            .mockResolvedValueOnce({
              choices: [{ message: { content: largeText } }]
            })
            .mockResolvedValue({
              choices: [{
                message: {
                  content: JSON.stringify({
                    invoices: [{ invoice_number: 'INV-CHUNK' }],
                    confidence: 85
                  })
                }
              }]
            })
        }
      }));

      const result = await processWithMistralOCR(mockPdfBuffer, mockFilename);
      
      expect(result.success).toBe(true);
    });

    it('should calculate usage costs correctly', async () => {
      const result = await processWithMistralOCR(mockPdfBuffer, mockFilename);
      
      expect(result.usage).toBeDefined();
      expect(result.usage?.ocrCost).toBeGreaterThanOrEqual(0);
      expect(result.usage?.extractionCost).toBeGreaterThanOrEqual(0);
      expect(result.usage?.totalCost).toBe(
        (result.usage?.ocrCost || 0) + (result.usage?.extractionCost || 0)
      );
    });
  });

  describe('Invoice Data Normalization', () => {
    it('should normalize invoice fields correctly', async () => {
      const { Mistral } = require('@mistralai/mistralai');
      Mistral.mockImplementationOnce(() => ({
        chat: {
          complete: jest.fn().mockResolvedValue({
            choices: [{
              message: {
                content: JSON.stringify({
                  invoices: [{
                    invoice_number: 'INV-001',
                    vendor_name: 'Vendor Co',  // Should map to vendor
                    total_amount: 150.50,      // Should map to total
                    currency: 'gbp',           // Should be uppercase
                    bank_account_number: 'NOTFOUND', // Should be undefined
                    sort_code: 'N/A'          // Should be undefined
                  }],
                  confidence: 95
                })
              }
            }]
          })
        }
      }));

      const result = await processWithMistralOCR(
        Buffer.from('test'), 
        'test.pdf'
      );
      
      const invoice = result.invoices?.[0];
      expect(invoice?.vendor).toBe('Vendor Co');
      expect(invoice?.total).toBe(150.50);
      expect(invoice?.currency).toBe('GBP');
      expect(invoice?.bank_account_number).toBeUndefined();
      expect(invoice?.sort_code).toBeUndefined();
    });

    it('should handle multiple invoices in response', async () => {
      const { Mistral } = require('@mistralai/mistralai');
      Mistral.mockImplementationOnce(() => ({
        chat: {
          complete: jest.fn().mockResolvedValue({
            choices: [{
              message: {
                content: JSON.stringify({
                  invoices: [
                    { invoice_number: 'INV-001', total: 100 },
                    { invoice_number: 'INV-002', total: 200 },
                    { invoice_number: 'INV-003', total: 300 }
                  ],
                  confidence: 90
                })
              }
            }]
          })
        }
      }));

      const result = await processWithMistralOCR(
        Buffer.from('test'), 
        'multi-invoice.pdf'
      );
      
      expect(result.invoices?.length).toBe(3);
      expect(result.invoices?.map(i => i.invoice_number)).toEqual([
        'INV-001', 'INV-002', 'INV-003'
      ]);
    });

    it('should deduplicate invoices when processing chunks', async () => {
      // This tests the chunk processing deduplication logic
      const { Mistral } = require('@mistralai/mistralai');
      const largeText = 'x'.repeat(20000);
      
      Mistral.mockImplementationOnce(() => ({
        chat: {
          complete: jest.fn()
            .mockResolvedValueOnce({
              choices: [{ message: { content: largeText } }]
            })
            .mockResolvedValueOnce({
              choices: [{
                message: {
                  content: JSON.stringify({
                    invoices: [{ invoice_number: 'INV-DUP', total: 100 }],
                    confidence: 85
                  })
                }
              }]
            })
            .mockResolvedValueOnce({
              choices: [{
                message: {
                  content: JSON.stringify({
                    invoices: [
                      { invoice_number: 'INV-DUP', total: 100 }, // Duplicate
                      { invoice_number: 'INV-NEW', total: 200 }  // New
                    ],
                    confidence: 85
                  })
                }
              }]
            })
        }
      }));

      const result = await processWithMistralOCR(
        Buffer.from('test'), 
        'large.pdf'
      );
      
      // Should have deduplicated INV-DUP
      const invoiceNumbers = result.invoices?.map(i => i.invoice_number);
      expect(invoiceNumbers).toContain('INV-DUP');
      expect(invoiceNumbers).toContain('INV-NEW');
      // Check that INV-DUP appears only once
      const dupCount = invoiceNumbers?.filter(n => n === 'INV-DUP').length;
      expect(dupCount).toBe(1);
    });
  });

  describe('Vision Processing', () => {
    it('should use vision model for masked content', async () => {
      const { Mistral } = require('@mistralai/mistralai');
      const { convertPDFToImages } = require('../utils/pdfToImage');
      
      // First call returns masked content
      const mockComplete = jest.fn()
        .mockResolvedValueOnce({
          choices: [{
            message: { content: 'Account: ************' }
          }]
        })
        // Vision calls for each page
        .mockResolvedValue({
          choices: [{
            message: {
              content: JSON.stringify({
                invoice: {
                  invoice_number: 'INV-VISION',
                  total: 500
                }
              })
            }
          }]
        });

      Mistral.mockImplementation(() => ({
        chat: { complete: mockComplete }
      }));

      const result = await processWithMistralOCR(
        Buffer.from('test'),
        'masked.pdf'
      );
      
      expect(convertPDFToImages).toHaveBeenCalled();
      expect(result.success).toBe(true);
      expect(result.invoices?.[0].invoice_number).toBe('INV-VISION');
    });

    it('should handle vision processing failures', async () => {
      const { Mistral } = require('@mistralai/mistralai');
      const { convertPDFToImages } = require('../utils/pdfToImage');
      
      // OCR returns masked content
      const mockComplete = jest.fn()
        .mockResolvedValueOnce({
          choices: [{
            message: { content: 'REDACTED CONTENT' }
          }]
        });

      Mistral.mockImplementation(() => ({
        chat: { complete: mockComplete }
      }));

      // Make image conversion fail
      convertPDFToImages.mockRejectedValueOnce(new Error('Image conversion failed'));

      const result = await processWithMistralOCR(
        Buffer.from('test'),
        'masked.pdf'
      );
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Image conversion failed');
    });
  });

  describe('testOCR function', () => {
    it('should test OCR with a file path', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await testOCR('/path/to/test.pdf');
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Testing OCR with: test.pdf')
      );
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('✅ OCR test successful')
      );
      
      consoleSpy.mockRestore();
    });

    it('should handle test failures', async () => {
      const { Mistral } = require('@mistralai/mistralai');
      Mistral.mockImplementationOnce(() => ({
        chat: {
          complete: jest.fn().mockRejectedValueOnce(new Error('Test failed'))
        }
      }));

      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      
      await testOCR('/path/to/test.pdf');
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('❌ OCR test failed')
      );
      
      consoleSpy.mockRestore();
      consoleErrorSpy.mockRestore();
    });
  });
});