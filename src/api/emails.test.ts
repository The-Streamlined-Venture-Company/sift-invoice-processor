/**
 * Emails API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import emailsRouter from './emails';

// Create test app
const app = express();
app.use(express.json());
app.use('/api/emails', emailsRouter);

// Mock dependencies
jest.mock('../utils/supabaseServer.js', () => ({
  supabase: {
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      range: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      single: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis()
    }))
  }
}));

jest.mock('../middleware/auth.js', () => ({
  authenticateUser: jest.fn((req, res, next) => {
    req.clientId = 'test-client-123';
    req.userId = 'test-user-123';
    next();
  })
}));

describe('Emails API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/emails', () => {
    it('should return paginated emails for authenticated client', async () => {
      const mockEmails = [
        { id: '1', email_subject: 'Invoice 1', created_at: '2024-01-01' },
        { id: '2', email_subject: 'Invoice 2', created_at: '2024-01-02' }
      ];

      const { supabase } = require('../utils/supabaseServer.js');
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        range: jest.fn().mockResolvedValue({
          data: mockEmails,
          error: null,
          count: 10
        })
      });

      const response = await request(app)
        .get('/api/emails')
        .query({ page: 1, limit: 20 });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('emails');
      expect(response.body.emails).toHaveLength(2);
      expect(response.body.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 10,
        totalPages: 1
      });
    });

    it('should handle pagination parameters', async () => {
      const { supabase } = require('../utils/supabaseServer.js');
      const mockRange = jest.fn().mockResolvedValue({
        data: [],
        error: null,
        count: 100
      });

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        range: mockRange
      });

      await request(app)
        .get('/api/emails')
        .query({ page: 3, limit: 10 });

      expect(mockRange).toHaveBeenCalledWith(20, 29); // Page 3, offset 20
    });

    it('should return empty array when no client ID', async () => {
      const { authenticateUser } = require('../middleware/auth.js');
      authenticateUser.mockImplementationOnce((req, res, next) => {
        req.clientId = null;
        next();
      });

      const response = await request(app)
        .get('/api/emails');

      expect(response.status).toBe(200);
      expect(response.body.emails).toEqual([]);
      expect(response.body.pagination.total).toBe(0);
    });

    it('should handle database errors', async () => {
      const { supabase } = require('../utils/supabaseServer.js');
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        range: jest.fn().mockResolvedValue({
          data: null,
          error: new Error('Database error'),
          count: null
        })
      });

      const response = await request(app)
        .get('/api/emails');

      expect(response.status).toBe(500);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /api/emails/all', () => {
    it('should return recent emails without authentication', async () => {
      const mockEmails = [
        { id: '1', email_subject: 'Public Email 1' },
        { id: '2', email_subject: 'Public Email 2' }
      ];

      const { supabase } = require('../utils/supabaseServer.js');
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue({
          data: mockEmails,
          error: null,
          count: 2
        })
      });

      // Don't need auth for this endpoint
      const { authenticateUser } = require('../middleware/auth.js');
      authenticateUser.mockImplementationOnce((req, res, next) => next());

      const response = await request(app)
        .get('/api/emails/all');

      expect(response.status).toBe(200);
      expect(response.body.emails).toHaveLength(2);
      expect(response.body.total).toBe(2);
    });

    it('should respect limit parameter', async () => {
      const { supabase } = require('../utils/supabaseServer.js');
      const mockLimit = jest.fn().mockResolvedValue({
        data: [],
        error: null,
        count: 0
      });

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        limit: mockLimit
      });

      await request(app)
        .get('/api/emails/all')
        .query({ limit: 25 });

      expect(mockLimit).toHaveBeenCalledWith(25);
    });
  });

  describe('GET /api/emails/:id', () => {
    it('should return specific email for authenticated client', async () => {
      const mockEmail = {
        id: 'email-123',
        email_subject: 'Specific Invoice',
        client_id: 'test-client-123'
      };

      const { supabase } = require('../utils/supabaseServer.js');
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({
          data: mockEmail,
          error: null
        })
      });

      const response = await request(app)
        .get('/api/emails/email-123');

      expect(response.status).toBe(200);
      expect(response.body.email).toEqual(mockEmail);
    });

    it('should return 404 when email not found', async () => {
      const { supabase } = require('../utils/supabaseServer.js');
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({
          data: null,
          error: { code: 'PGRST116', message: 'Not found' }
        })
      });

      const response = await request(app)
        .get('/api/emails/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Email not found');
    });

    it('should return 401 when no client ID', async () => {
      const { authenticateUser } = require('../middleware/auth.js');
      authenticateUser.mockImplementationOnce((req, res, next) => {
        req.clientId = null;
        next();
      });

      const response = await request(app)
        .get('/api/emails/email-123');

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Unauthorized');
    });
  });

  describe('DELETE /api/emails/:id', () => {
    it('should delete email for authenticated client', async () => {
      const { supabase } = require('../utils/supabaseServer.js');
      
      // Mock verification query
      const selectMock = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({
          data: { id: 'email-123' },
          error: null
        })
      };

      // Mock delete query
      const deleteMock = {
        delete: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({
          error: null
        })
      };

      supabase.from
        .mockReturnValueOnce(selectMock)  // First call for verification
        .mockReturnValueOnce(deleteMock); // Second call for deletion

      const response = await request(app)
        .delete('/api/emails/email-123');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Email deleted successfully');
    });

    it('should return 404 when email not found', async () => {
      const { supabase } = require('../utils/supabaseServer.js');
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({
          data: null,
          error: null
        })
      });

      const response = await request(app)
        .delete('/api/emails/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Email not found');
    });

    it('should handle deletion errors', async () => {
      const { supabase } = require('../utils/supabaseServer.js');
      
      // Mock successful verification
      const selectMock = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({
          data: { id: 'email-123' },
          error: null
        })
      };

      // Mock failed deletion
      const deleteMock = {
        delete: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({
          error: new Error('Delete failed')
        })
      };

      supabase.from
        .mockReturnValueOnce(selectMock)
        .mockReturnValueOnce(deleteMock);

      const response = await request(app)
        .delete('/api/emails/email-123');

      expect(response.status).toBe(500);
      expect(response.body.error).toContain('Delete failed');
    });
  });
});