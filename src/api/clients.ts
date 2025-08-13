import express, { Request, Response, Router } from 'express';
import { authenticateUser } from '../middleware/auth.js';
import { supabase } from '../utils/supabaseServer.js';
import { reprocessEmail } from '../services/emailProcessor.js';
import { logger } from '../services/logger.js';

interface ClientRequest extends Request {
  params: {
    id: string;
  };
}

interface GetEmailsQuery {
  page?: string;
  limit?: string;
  status?: string;
}

interface AIConfigBody {
  extraction_rules?: any;
  custom_categories?: string[];
  confidence_threshold?: number;
}

interface SheetConfigBody {
  sheet_settings: any;
}

interface ReprocessBody {
  emailId: string;
}

const router: Router = express.Router();

router.use(authenticateUser);

router.get('/:id', async (req: ClientRequest, res: Response) => {
  try {
    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) throw error;
    
    res.json(data);
  } catch (error) {
    logger.error('Error fetching client:', error);
    res.status(500).json({ error: 'Failed to fetch client data' });
  }
});

router.get('/:id/emails', async (req: Request<{ id: string }, {}, {}, GetEmailsQuery>, res: Response) => {
  try {
    const { page = '1', limit = '20', status } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const offset = (pageNum - 1) * limitNum;

    let query = supabase
      .from('processed_emails')
      .select('*', { count: 'exact' })
      .eq('client_id', req.params.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limitNum - 1);

    if (status) {
      query = query.eq('processing_status', status);
    }

    const { data, error, count } = await query;

    if (error) throw error;

    res.json({
      emails: data,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limitNum)
      }
    });
  } catch (error) {
    logger.error('Error fetching emails:', error);
    res.status(500).json({ error: 'Failed to fetch emails' });
  }
});

router.put('/:id/ai-config', async (req: Request<{ id: string }, {}, AIConfigBody>, res: Response) => {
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
    logger.error('Error updating AI config:', error);
    res.status(500).json({ error: 'Failed to update AI configuration' });
  }
});

router.put('/:id/sheet-config', async (req: Request<{ id: string }, {}, SheetConfigBody>, res: Response) => {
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
    logger.error('Error updating sheet config:', error);
    res.status(500).json({ error: 'Failed to update sheet configuration' });
  }
});

router.post('/:id/reprocess', async (req: Request<{ id: string }, {}, ReprocessBody>, res: Response) => {
  try {
    const { emailId } = req.body;

    const result = await reprocessEmail(emailId, req.params.id);

    res.json({
      success: true,
      message: 'Email reprocessing initiated',
      result
    });
  } catch (error) {
    logger.error('Error reprocessing email:', error);
    res.status(500).json({ error: 'Failed to reprocess email' });
  }
});

export default router;