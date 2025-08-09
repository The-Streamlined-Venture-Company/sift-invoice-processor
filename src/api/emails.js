import express from 'express';
import { supabase } from '../utils/supabaseServer.js';

const router = express.Router();

// Get all emails for the test client (for now)
router.get('/', async (req, res) => {
  try {
    // For now, get emails for the first client (since we only have one)
    const { data: client } = await supabase
      .from('clients')
      .select('id')
      .limit(1)
      .single();
    
    if (!client) {
      return res.json({ emails: [], pagination: { total: 0 } });
    }

    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const { data: emails, error, count } = await supabase
      .from('processed_emails')
      .select('*', { count: 'exact' })
      .eq('client_id', client.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    res.json({
      emails: emails || [],
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching emails:', error);
    res.status(500).json({ error: 'Failed to fetch emails' });
  }
});

// Get emails without authentication (for dashboard testing)
router.get('/all', async (req, res) => {
  try {
    const { data: emails, error } = await supabase
      .from('processed_emails')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;

    res.json({
      emails: emails || [],
      total: emails?.length || 0
    });
  } catch (error) {
    console.error('Error fetching all emails:', error);
    res.status(500).json({ error: 'Failed to fetch emails' });
  }
});

export default router;