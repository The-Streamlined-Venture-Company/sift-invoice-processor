/**
 * Emails API Routes
 * Handles fetching processed emails
 */

import express, { Response } from 'express';
import { supabase } from '../utils/supabaseServer.js';
import { authenticateUser } from '../middleware/auth.js';
import type { 
  AuthenticatedRequest, 
  EmailListResponse,
  PaginationParams 
} from '../types/api';

const router = express.Router();

/**
 * Get all emails for authenticated client
 * @route GET /api/emails
 * @authenticated
 */
router.get('/', authenticateUser, async (
  req: AuthenticatedRequest, 
  res: Response<EmailListResponse | { error: string }>
) => {
  try {
    const clientId = req.clientId;
    
    if (!clientId) {
      return res.json({ 
        emails: [], 
        pagination: { 
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 0
        } 
      });
    }

    // Parse pagination parameters
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = (page - 1) * limit;

    // Fetch emails with pagination
    const { data: emails, error, count } = await supabase
      .from('processed_emails')
      .select('*', { count: 'exact' })
      .eq('client_id', clientId)  // SECURITY: Filter by authenticated client
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Database error:', error);
      throw new Error('Failed to fetch emails from database');
    }

    // Send response
    res.json({
      emails: emails || [],
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching emails:', error);
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to fetch emails' 
    });
  }
});

/**
 * Get recent emails without authentication (for dashboard testing)
 * @route GET /api/emails/all
 * @public
 */
router.get('/all', async (
  req: express.Request, 
  res: Response
) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    
    const { data: emails, error, count } = await supabase
      .from('processed_emails')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Database error:', error);
      throw new Error('Failed to fetch emails from database');
    }

    res.json({
      emails: emails || [],
      total: count || 0,
      limit
    });
  } catch (error) {
    console.error('Error fetching all emails:', error);
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to fetch emails' 
    });
  }
});

/**
 * Get email by ID
 * @route GET /api/emails/:id
 * @authenticated
 */
router.get('/:id', authenticateUser, async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { id } = req.params;
    const clientId = req.clientId;

    if (!clientId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { data: email, error } = await supabase
      .from('processed_emails')
      .select('*')
      .eq('id', id)
      .eq('client_id', clientId)  // SECURITY: Ensure email belongs to client
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Email not found' });
      }
      throw error;
    }

    res.json({ email });
  } catch (error) {
    console.error('Error fetching email:', error);
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to fetch email' 
    });
  }
});

/**
 * Delete email by ID
 * @route DELETE /api/emails/:id
 * @authenticated
 */
router.delete('/:id', authenticateUser, async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const { id } = req.params;
    const clientId = req.clientId;

    if (!clientId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // First verify email belongs to client
    const { data: email } = await supabase
      .from('processed_emails')
      .select('id')
      .eq('id', id)
      .eq('client_id', clientId)
      .single();

    if (!email) {
      return res.status(404).json({ error: 'Email not found' });
    }

    // Delete the email
    const { error } = await supabase
      .from('processed_emails')
      .delete()
      .eq('id', id)
      .eq('client_id', clientId);  // SECURITY: Double-check ownership

    if (error) throw error;

    res.json({ 
      success: true,
      message: 'Email deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting email:', error);
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to delete email' 
    });
  }
});

export default router;