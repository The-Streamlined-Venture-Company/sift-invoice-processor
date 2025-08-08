import express from 'express';
import { authenticateUser } from '../middleware/auth.js';
import { supabase } from '../utils/supabaseServer.js';
import { reprocessEmail } from '../services/emailProcessor.js';

const router = express.Router();

router.use(authenticateUser);

router.get('/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) throw error;
    
    res.json(data);
  } catch (error) {
    console.error('Error fetching client:', error);
    res.status(500).json({ error: 'Failed to fetch client data' });
  }
});

router.get('/:id/emails', async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const offset = (page - 1) * limit;

    let query = supabase
      .from('processed_emails')
      .select('*', { count: 'exact' })
      .eq('client_id', req.params.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) {
      query = query.eq('processing_status', status);
    }

    const { data, error, count } = await query;

    if (error) throw error;

    res.json({
      emails: data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching emails:', error);
    res.status(500).json({ error: 'Failed to fetch emails' });
  }
});

router.put('/:id/ai-config', async (req, res) => {
  try {
    const { extraction_rules, custom_categories, confidence_threshold } = req.body;

    const { data: existing } = await supabase
      .from('ai_configs')
      .select('id')
      .eq('client_id', req.params.id)
      .single();

    let result;
    if (existing) {
      result = await supabase
        .from('ai_configs')
        .update({
          extraction_rules,
          custom_categories,
          confidence_threshold,
          updated_at: new Date().toISOString()
        })
        .eq('client_id', req.params.id)
        .select()
        .single();
    } else {
      result = await supabase
        .from('ai_configs')
        .insert({
          client_id: req.params.id,
          extraction_rules,
          custom_categories,
          confidence_threshold
        })
        .select()
        .single();
    }

    if (result.error) throw result.error;

    res.json(result.data);
  } catch (error) {
    console.error('Error updating AI config:', error);
    res.status(500).json({ error: 'Failed to update AI configuration' });
  }
});

router.put('/:id/sheet-config', async (req, res) => {
  try {
    const { sheet_settings } = req.body;

    const { data, error } = await supabase
      .from('clients')
      .update({ sheet_settings })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    res.json(data);
  } catch (error) {
    console.error('Error updating sheet config:', error);
    res.status(500).json({ error: 'Failed to update sheet configuration' });
  }
});

router.post('/:id/reprocess', async (req, res) => {
  try {
    const { emailId } = req.body;

    const result = await reprocessEmail(emailId, req.params.id);

    res.json({
      success: true,
      message: 'Email reprocessing initiated',
      result
    });
  } catch (error) {
    console.error('Error reprocessing email:', error);
    res.status(500).json({ error: 'Failed to reprocess email' });
  }
});

export default router;