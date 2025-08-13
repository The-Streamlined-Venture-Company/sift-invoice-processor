/**
 * Logs API Routes
 * Handles processing logs and real-time log streaming
 */

import express, { Response } from 'express';
import { supabase } from '../utils/supabaseServer.js';
import { authenticateUser } from '../middleware/auth.js';
import type { AuthenticatedRequest, LogEntry } from '../types/api';

const router = express.Router();

interface LogsResponse {
  success: boolean;
  logs: LogEntry[];
}

interface LogStreamEvent {
  type: 'initial' | 'new' | 'error';
  logs?: LogEntry[];
  log?: LogEntry;
  error?: string;
}

/**
 * Get processing logs
 * @route GET /api/logs
 * @authenticated
 */
router.get('/', authenticateUser, async (
  req: AuthenticatedRequest,
  res: Response<LogsResponse | { success: boolean; error: string }>
) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;
    const emailId = req.query.email_id as string;
    
    let query = supabase
      .from('processing_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    
    if (emailId) {
      query = query.eq('email_id', emailId);
    }
    
    const { data: logs, error } = await query;
    
    if (error) {
      console.error('Database error:', error);
      throw new Error('Failed to fetch logs');
    }
    
    res.json({
      success: true,
      logs: logs || []
    });
  } catch (error) {
    console.error('Error fetching logs:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch logs'
    });
  }
});

/**
 * Get logs for specific email
 * @route GET /api/logs/email/:emailId
 * @authenticated
 */
router.get('/email/:emailId', authenticateUser, async (
  req: AuthenticatedRequest,
  res: Response<LogsResponse | { success: boolean; error: string }>
) => {
  try {
    const { emailId } = req.params;
    
    const { data: logs, error } = await supabase
      .from('processing_logs')
      .select('*')
      .eq('email_id', emailId)
      .order('created_at', { ascending: true });
    
    if (error) {
      console.error('Database error:', error);
      throw new Error('Failed to fetch email logs');
    }
    
    res.json({
      success: true,
      logs: logs || []
    });
  } catch (error) {
    console.error('Error fetching email logs:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch email logs'
    });
  }
});

/**
 * Get real-time logs stream (Server-Sent Events)
 * @route GET /api/logs/stream/:emailId
 * @public (for now - consider adding auth)
 */
router.get('/stream/:emailId', async (
  req: express.Request,
  res: Response
) => {
  const { emailId } = req.params;
  
  // Set headers for Server-Sent Events
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
  
  try {
    // Send initial logs
    const { data: logs, error } = await supabase
      .from('processing_logs')
      .select('*')
      .eq('email_id', emailId)
      .order('created_at', { ascending: true });
    
    if (error) {
      const errorEvent: LogStreamEvent = {
        type: 'error',
        error: 'Failed to fetch initial logs'
      };
      res.write(`data: ${JSON.stringify(errorEvent)}\n\n`);
      return res.end();
    }
    
    const initialEvent: LogStreamEvent = {
      type: 'initial',
      logs: logs || []
    };
    res.write(`data: ${JSON.stringify(initialEvent)}\n\n`);
    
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
          const newLogEvent: LogStreamEvent = {
            type: 'new',
            log: payload.new as LogEntry
          };
          res.write(`data: ${JSON.stringify(newLogEvent)}\n\n`);
        }
      )
      .subscribe();
    
    // Send heartbeat every 30 seconds to keep connection alive
    const heartbeat = setInterval(() => {
      res.write(':heartbeat\n\n');
    }, 30000);
    
    // Clean up on client disconnect
    req.on('close', () => {
      clearInterval(heartbeat);
      subscription.unsubscribe();
      res.end();
    });
    
  } catch (error) {
    console.error('Error setting up log stream:', error);
    const errorEvent: LogStreamEvent = {
      type: 'error',
      error: 'Failed to set up log stream'
    };
    res.write(`data: ${JSON.stringify(errorEvent)}\n\n`);
    res.end();
  }
});

/**
 * Clear old logs (admin only)
 * @route DELETE /api/logs/old
 * @authenticated (TODO: add admin check)
 */
router.delete('/old', authenticateUser, async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    // Delete logs older than 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const { error, count } = await supabase
      .from('processing_logs')
      .delete()
      .lt('created_at', thirtyDaysAgo.toISOString())
      .select('*', { count: 'exact', head: true });
    
    if (error) {
      console.error('Database error:', error);
      throw new Error('Failed to delete old logs');
    }
    
    res.json({
      success: true,
      message: `Deleted ${count || 0} old log entries`
    });
  } catch (error) {
    console.error('Error deleting old logs:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete old logs'
    });
  }
});

export default router;