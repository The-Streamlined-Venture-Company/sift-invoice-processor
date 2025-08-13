import express from 'express';
import { supabase } from '../utils/supabaseServer.js';
import { authenticateUser } from '../middleware/auth.js';

const router = express.Router();

// Get processing logs
router.get('/', authenticateUser, async (req, res) => {
  try {
    const { limit = 100, email_id } = req.query;
    
    let query = supabase
      .from('processing_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    
    if (email_id) {
      query = query.eq('email_id', email_id);
    }
    
    const { data: logs, error } = await query;
    
    if (error) throw error;
    
    res.json({
      success: true,
      logs: logs || []
    });
  } catch (error) {
    console.error('Error fetching logs:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get real-time logs stream (for websocket-like updates)
router.get('/stream/:emailId', async (req, res) => {
  const { emailId } = req.params;
  
  // Set headers for Server-Sent Events
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  
  // Send initial logs
  const { data: logs } = await supabase
    .from('processing_logs')
    .select('*')
    .eq('email_id', emailId)
    .order('created_at', { ascending: true });
  
  res.write(`data: ${JSON.stringify({ type: 'initial', logs })}\n\n`);
  
  // Set up real-time subscription
  const subscription = supabase
    .channel(`logs:${emailId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'processing_logs',
        filter: `email_id=eq.${emailId}`
      },
      (payload) => {
        res.write(`data: ${JSON.stringify({ type: 'new', log: payload.new })}\n\n`);
      }
    )
    .subscribe();
  
  // Clean up on client disconnect
  req.on('close', () => {
    subscription.unsubscribe();
    res.end();
  });
});

export default router;