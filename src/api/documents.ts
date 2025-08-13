/**
 * Document API endpoints
 * Generic document handling with type support
 */

import express from 'express';
import { supabase } from '../utils/supabaseServer.js';
import { authenticateUser } from '../middleware/auth.js';
import { DocumentType } from '../services/documentService.js';
import { logger } from '../services/logger.js';

const router = express.Router();

// Get all documents (optionally filtered by type)
router.get('/', authenticateUser, async (req, res) => {
  try {
    const clientId = req.clientId;
    const { document_type, limit = 100, offset = 0 } = req.query;
    
    logger.info('Fetching documents', { clientId, document_type, limit, offset });

    // Build query
    let query = supabase
      .from('invoices') // Still using invoices table until migration
      .select(`
        *,
        emails!inner (
          id,
          subject,
          sender,
          created_at,
          client_id
        )
      `)
      .eq('emails.client_id', clientId)
      .order('created_at', { ascending: false })
      .limit(Number(limit))
      .range(Number(offset), Number(offset) + Number(limit) - 1);

    // Filter by document type if specified
    if (document_type) {
      query = query.eq('document_type', document_type);
    }

    const { data: documents, error, count } = await query;

    if (error) {
      logger.error('Failed to fetch documents', error);
      throw error;
    }

    // Transform to document format
    const transformedDocs = documents?.map(doc => ({
      id: doc.id,
      email_id: doc.email_id,
      filename: doc.filename,
      document_type: doc.document_type || DocumentType.INVOICE,
      reference_number: doc.reference_number || doc.data?.invoice_number,
      document_date: doc.document_date || doc.data?.invoice_date,
      parties: doc.parties || {
        from: doc.data?.vendor,
        to: doc.data?.customer_name
      },
      amount: doc.data?.total,
      currency: doc.data?.currency || 'USD',
      confidence: doc.confidence,
      data: doc.data,
      metadata: doc.metadata || {},
      created_at: doc.created_at,
      email_subject: doc.emails?.subject,
      email_from: doc.emails?.sender
    })) || [];

    res.json({
      success: true,
      documents: transformedDocs,
      count: count || transformedDocs.length,
      document_types: await getAvailableDocumentTypes(clientId)
    });
  } catch (error) {
    logger.error('Error fetching documents:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch documents' 
    });
  }
});

// Get single document by ID
router.get('/:id', authenticateUser, async (req, res) => {
  try {
    const clientId = req.clientId;
    const { id } = req.params;

    const { data: document, error } = await supabase
      .from('invoices')
      .select(`
        *,
        emails!inner (
          id,
          subject,
          sender,
          body,
          attachments,
          created_at,
          client_id
        )
      `)
      .eq('id', id)
      .eq('emails.client_id', clientId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ 
          success: false, 
          error: 'Document not found' 
        });
      }
      throw error;
    }

    // Transform to document format
    const transformedDoc = {
      id: document.id,
      email_id: document.email_id,
      filename: document.filename,
      document_type: document.document_type || DocumentType.INVOICE,
      reference_number: document.reference_number || document.data?.invoice_number,
      document_date: document.document_date || document.data?.invoice_date,
      parties: document.parties || {
        from: document.data?.vendor,
        to: document.data?.customer_name
      },
      amount: document.data?.total,
      currency: document.data?.currency || 'USD',
      confidence: document.confidence,
      confidence_explanation: document.confidence_explanation,
      data: document.data,
      metadata: document.metadata || {},
      created_at: document.created_at,
      email: {
        id: document.emails.id,
        subject: document.emails.subject,
        from: document.emails.sender,
        body: document.emails.body,
        attachments: document.emails.attachments,
        created_at: document.emails.created_at
      }
    };

    res.json({
      success: true,
      document: transformedDoc
    });
  } catch (error) {
    logger.error('Error fetching document:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch document' 
    });
  }
});

// Get document statistics by type
router.get('/stats/by-type', authenticateUser, async (req, res) => {
  try {
    const clientId = req.clientId;
    const { start_date, end_date } = req.query;

    let query = supabase
      .from('invoices')
      .select('document_type, confidence, data', { count: 'exact' })
      .eq('emails.client_id', clientId);

    if (start_date) {
      query = query.gte('created_at', start_date);
    }
    if (end_date) {
      query = query.lte('created_at', end_date);
    }

    const { data: documents, error } = await query;

    if (error) throw error;

    // Calculate statistics by type
    const stats: Record<string, any> = {};
    
    documents?.forEach(doc => {
      const type = doc.document_type || DocumentType.INVOICE;
      
      if (!stats[type]) {
        stats[type] = {
          count: 0,
          total_amount: 0,
          avg_confidence: 0,
          confidence_scores: []
        };
      }

      stats[type].count++;
      stats[type].total_amount += doc.data?.total || 0;
      stats[type].confidence_scores.push(doc.confidence || 0);
    });

    // Calculate averages
    Object.keys(stats).forEach(type => {
      const scores = stats[type].confidence_scores;
      stats[type].avg_confidence = scores.length > 0 
        ? scores.reduce((a: number, b: number) => a + b, 0) / scores.length 
        : 0;
      delete stats[type].confidence_scores;
    });

    res.json({
      success: true,
      stats,
      total_documents: documents?.length || 0
    });
  } catch (error) {
    logger.error('Error fetching document stats:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch statistics' 
    });
  }
});

// Update document type
router.patch('/:id/type', authenticateUser, async (req, res) => {
  try {
    const clientId = req.clientId;
    const { id } = req.params;
    const { document_type } = req.body;

    // Validate document type
    if (!Object.values(DocumentType).includes(document_type)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid document type'
      });
    }

    // First verify ownership
    const { data: existing } = await supabase
      .from('invoices')
      .select('id, emails!inner(client_id)')
      .eq('id', id)
      .eq('emails.client_id', clientId)
      .single();

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Document not found'
      });
    }

    // Update document type
    const { data: updated, error } = await supabase
      .from('invoices')
      .update({ 
        document_type,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.json({
      success: true,
      document: updated
    });
  } catch (error) {
    logger.error('Error updating document type:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to update document type' 
    });
  }
});

// Helper function to get available document types for a client
async function getAvailableDocumentTypes(clientId: string): Promise<string[]> {
  try {
    // Get client's enabled document types
    const { data: client } = await supabase
      .from('clients')
      .select('enabled_document_types')
      .eq('id', clientId)
      .single();

    if (client?.enabled_document_types) {
      return client.enabled_document_types;
    }

    // Default to invoice only
    return [DocumentType.INVOICE];
  } catch (error) {
    logger.error('Error fetching document types:', error);
    return [DocumentType.INVOICE];
  }
}

export default router;