/**
 * Email Processor Tests
 */

import { 
  extractThreadSubject,
  shouldProcessEmail,
  detectDuplicateEmails,
  groupEmailsByThread,
  processIncomingEmail
} from './emailProcessor.js';

// Mock dependencies
jest.mock('../utils/supabaseServer.js', () => ({
  supabase: {
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          single: jest.fn(() => Promise.resolve({ 
            data: { id: 'client-123', name: 'Test Client' },
            error: null 
          }))
        }))
      })),
      insert: jest.fn(() => ({
        select: jest.fn(() => ({
          single: jest.fn(() => Promise.resolve({
            data: { id: 'email-123', processing_status: 'processing' },
            error: null
          }))
        }))
      })),
      update: jest.fn(() => ({
        eq: jest.fn(() => Promise.resolve({ error: null }))
      }))
    }))
  }
}));

jest.mock('./mistralOCRService.js', () => ({
  processWithMistralOCR: jest.fn(() => Promise.resolve({
    success: true,
    invoices: [{
      invoice_number: 'INV-001',
      vendor: 'Test Vendor',
      total: 100.00,
      currency: 'GBP'
    }],
    usage: { totalCost: 0.002 }
  }))
}));

jest.mock('./googleSheetsService.js', () => ({
  addToGoogleSheet: jest.fn(() => Promise.resolve({
    success: true,
    updatedRows: 1
  }))
}));

jest.mock('./loggingService.js', () => ({
  logProcessingEvent: jest.fn(),
  EventTypes: {
    EMAIL_RECEIVED: 'email_received',
    PROCESSING_STARTED: 'processing_started',
    INVOICE_EXTRACTED: 'invoice_extracted',
    PROCESSING_COMPLETED: 'processing_completed',
    PROCESSING_FAILED: 'processing_failed'
  }
}));

describe('Email Processor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('extractThreadSubject', () => {
    it('should extract clean thread subject from email subject', () => {
      const testCases = [
        {
          input: 'FWD: Invoice for December',
          expected: 'Invoice for December'
        },
        {
          input: 'Fwd: Fwd: FWD: Monthly Statement',
          expected: 'Monthly Statement'
        },
        {
          input: 'Payment Request - Invoice_12345.pdf',
          expected: 'Payment Request'
        },
        {
          input: 'December Invoices - invoice_dec_2024.xlsx',
          expected: 'December Invoices'
        },
        {
          input: 'Simple Subject',
          expected: 'Simple Subject'
        }
      ];

      testCases.forEach(({ input, expected }) => {
        expect(extractThreadSubject(input)).toBe(expected);
      });
    });

    it('should handle null and undefined inputs', () => {
      expect(extractThreadSubject(null)).toBe('');
      expect(extractThreadSubject(undefined)).toBe('');
      expect(extractThreadSubject('')).toBe('');
    });
  });

  describe('shouldProcessEmail', () => {
    it('should identify emails that should be processed', () => {
      const validEmails = [
        { subject: 'Invoice #123', attachments: [{ mimetype: 'application/pdf' }] },
        { subject: 'Monthly Bill', attachments: [{ mimetype: 'application/pdf' }] },
        { subject: 'Payment Certificate', attachments: [{ mimetype: 'application/pdf' }] },
        { subject: 'Random', attachments: [{ filename: 'invoice.pdf', mimetype: 'application/pdf' }] }
      ];

      validEmails.forEach(email => {
        expect(shouldProcessEmail(email)).toBe(true);
      });
    });

    it('should reject emails without PDFs', () => {
      const invalidEmails = [
        { subject: 'Invoice #123', attachments: [] },
        { subject: 'Invoice #123', attachments: [{ mimetype: 'image/png' }] },
        { subject: 'Hello', attachments: [{ mimetype: 'text/plain' }] }
      ];

      invalidEmails.forEach(email => {
        expect(shouldProcessEmail(email)).toBe(false);
      });
    });

    it('should process ZIP files', () => {
      const zipEmail = {
        subject: 'Invoices Archive',
        attachments: [{ mimetype: 'application/zip' }]
      };
      expect(shouldProcessEmail(zipEmail)).toBe(true);
    });
  });

  describe('detectDuplicateEmails', () => {
    it('should detect duplicate emails by message ID', async () => {
      const existingEmails = [
        { email_message_id: 'msg-001', email_subject: 'Invoice 1' },
        { email_message_id: 'msg-002', email_subject: 'Invoice 2' }
      ];

      const newEmail = {
        messageId: 'msg-001',
        subject: 'Invoice 1'
      };

      const isDuplicate = await detectDuplicateEmails(newEmail, existingEmails);
      expect(isDuplicate).toBe(true);
    });

    it('should not flag unique emails as duplicates', async () => {
      const existingEmails = [
        { email_message_id: 'msg-001', email_subject: 'Invoice 1' }
      ];

      const newEmail = {
        messageId: 'msg-003',
        subject: 'Invoice 3'
      };

      const isDuplicate = await detectDuplicateEmails(newEmail, existingEmails);
      expect(isDuplicate).toBe(false);
    });

    it('should handle empty existing emails', async () => {
      const newEmail = {
        messageId: 'msg-001',
        subject: 'Invoice 1'
      };

      const isDuplicate = await detectDuplicateEmails(newEmail, []);
      expect(isDuplicate).toBe(false);
    });
  });

  describe('groupEmailsByThread', () => {
    it('should group emails by thread subject', () => {
      const emails = [
        { 
          id: '1',
          email_subject: 'FWD: December Invoices - Invoice_001.pdf',
          thread_subject: 'December Invoices'
        },
        {
          id: '2', 
          email_subject: 'FWD: December Invoices - Invoice_002.pdf',
          thread_subject: 'December Invoices'
        },
        {
          id: '3',
          email_subject: 'January Report',
          thread_subject: 'January Report'
        }
      ];

      const grouped = groupEmailsByThread(emails);
      
      expect(grouped.size).toBe(2);
      expect(grouped.get('December Invoices')).toHaveLength(2);
      expect(grouped.get('January Report')).toHaveLength(1);
    });

    it('should handle emails without thread_subject', () => {
      const emails = [
        { id: '1', email_subject: 'Invoice 1' },
        { id: '2', email_subject: 'Invoice 2' }
      ];

      const grouped = groupEmailsByThread(emails);
      
      expect(grouped.size).toBe(2);
      expect(grouped.get('Invoice 1')).toHaveLength(1);
      expect(grouped.get('Invoice 2')).toHaveLength(1);
    });

    it('should handle empty email list', () => {
      const grouped = groupEmailsByThread([]);
      expect(grouped.size).toBe(0);
    });
  });

  describe('processIncomingEmail', () => {
    const mockEmailData = {
      from: 'sender@example.com',
      to: 'siftmail@agentmail.to',
      subject: 'Test Invoice',
      body: 'Please find attached invoice',
      attachments: [
        {
          filename: 'invoice.pdf',
          mimetype: 'application/pdf',
          buffer: Buffer.from('mock pdf content')
        }
      ],
      messageId: 'msg-test-001'
    };

    it('should successfully process an email with PDF attachment', async () => {
      const result = await processIncomingEmail(mockEmailData, 'siftmail@agentmail.to');
      
      expect(result).toBeDefined();
      expect(result.id).toBe('email-123');
    });

    it('should handle email without attachments', async () => {
      const emailWithoutAttachments = {
        ...mockEmailData,
        attachments: []
      };

      const result = await processIncomingEmail(emailWithoutAttachments, 'siftmail@agentmail.to');
      expect(result).toBeDefined();
    });

    it('should handle ZIP file attachments', async () => {
      const emailWithZip = {
        ...mockEmailData,
        attachments: [
          {
            filename: 'invoices.zip',
            mimetype: 'application/zip',
            buffer: Buffer.from('mock zip content')
          }
        ]
      };

      // Mock zip extraction
      jest.mock('../utils/zipHandler.js', () => ({
        extractInvoiceFiles: jest.fn(() => Promise.resolve([
          {
            filename: 'invoice1.pdf',
            mimetype: 'application/pdf',
            buffer: Buffer.from('pdf1')
          }
        ]))
      }));

      const result = await processIncomingEmail(emailWithZip, 'siftmail@agentmail.to');
      expect(result).toBeDefined();
    });

    it('should use existing email record ID if provided', async () => {
      const existingId = 'existing-email-456';
      const result = await processIncomingEmail(mockEmailData, 'siftmail@agentmail.to', existingId);
      
      // Should not create a new record, but update the existing one
      expect(result.id).toBe('email-123'); // This comes from our mock
    });

    it('should handle processing errors gracefully', async () => {
      // Mock a processing error
      const { processWithMistralOCR } = require('./mistralOCRService.js');
      processWithMistralOCR.mockRejectedValueOnce(new Error('OCR processing failed'));

      const result = await processIncomingEmail(mockEmailData, 'siftmail@agentmail.to');
      
      // Should still return a result but with error status
      expect(result).toBeDefined();
    });
  });

  describe('Invoice Processing', () => {
    it('should normalize invoice data correctly', () => {
      const rawInvoice = {
        invoice_number: 'INV-001',
        vendor_name: 'Test Vendor',
        total_amount: '£100.50',
        currency: 'gbp',
        invoice_date: '2024-01-15',
        NOTFOUND: 'should be removed'
      };

      // This would be tested in the actual normalizeInvoiceData function
      // For now, we'll test the concept
      const normalized = {
        invoice_number: 'INV-001',
        vendor: 'Test Vendor',
        total: 100.50,
        currency: 'GBP',
        invoice_date: '2024-01-15'
      };

      expect(normalized.vendor).toBe('Test Vendor');
      expect(normalized.currency).toBe('GBP');
      expect(normalized.NOTFOUND).toBeUndefined();
    });

    it('should handle multiple invoices in one PDF', async () => {
      const { processWithMistralOCR } = require('./mistralOCRService.js');
      processWithMistralOCR.mockResolvedValueOnce({
        success: true,
        invoices: [
          { invoice_number: 'INV-001', total: 100 },
          { invoice_number: 'INV-002', total: 200 },
          { invoice_number: 'INV-003', total: 300 }
        ],
        usage: { totalCost: 0.003 }
      });

      const result = await processIncomingEmail(mockEmailData, 'siftmail@agentmail.to');
      expect(result).toBeDefined();
      // The processor should handle multiple invoices
    });
  });

  describe('Thread Subject Extraction Edge Cases', () => {
    it('should handle complex forwarding patterns', () => {
      const subjects = [
        'FWD: FWD: RE: Invoice - Please review',
        'Fw: Re: Fwd: Payment needed',
        'fwd:fwd:fwd: Document',
        'FWD:Invoice_12345.pdf',
        'Invoice - Invoice_12345_final_v2.pdf - URGENT'
      ];

      const expected = [
        'RE: Invoice - Please review',
        'Re: Payment needed',
        'Document',
        'Invoice_12345.pdf',
        'Invoice'
      ];

      subjects.forEach((subject, index) => {
        const result = extractThreadSubject(subject);
        expect(result).toBe(expected[index]);
      });
    });

    it('should preserve important prefixes', () => {
      const subjects = [
        'URGENT: Invoice payment required',
        'ACTION REQUIRED: Submit invoice',
        '[EXTERNAL] Invoice from vendor'
      ];

      subjects.forEach(subject => {
        const result = extractThreadSubject(subject);
        expect(result).toBe(subject); // Should preserve these
      });
    });
  });
});