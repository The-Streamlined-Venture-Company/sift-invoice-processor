import express, { Response } from 'express';
import { supabase } from '../utils/supabaseServer.js';
import { authenticateUser, AuthenticatedRequest } from '../middleware/auth.js';
import { Invoice, InvoiceStats, VendorStat, InvoiceData } from '../types/index.js';

const router = express.Router();

// Get all invoices (invoice-centric view)
router.get('/', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const clientId = req.clientId!;
    
    // Now filtering by client ID for security
    const { data: emails, error } = await supabase
      .from('processed_emails')
      .select(`
        *,
        clients (
          company_name
        )
      `)
      .eq('client_id', clientId)  // SECURITY: Filter by client
      .not('extracted_data', 'is', null)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Transform emails into invoice-centric format
    const invoices: Invoice[] = (emails as any[])
      .filter((email: any) => {
        // Handle both old and new data structures
        const data = email.extracted_data?.data || email.extracted_data;
        return (
          email.extracted_data && 
          !email.extracted_data.error &&
          !email.extracted_data.multiple_invoices && // Skip parent records for multiple invoices
          (data?.vendor || data?.vendor_name || data?.total || data?.total_amount)
        );
      })
      .map((email: any) => {
        // Handle both old and new data structures
        const data: InvoiceData = email.extracted_data?.data || email.extracted_data;
        
        return {
          id: email.id,
          email_id: email.id,
          client_id: email.client_id,
          client_name: email.clients?.company_name,
          
          // Invoice details - handle both old and new field names
          vendor: data.vendor || data.vendor_name || '',
          invoice_number: data.invoice_number,
          invoice_date: data.date || data.invoice_date,
          due_date: data.due_date,
          
          // Financial - handle both old and new field names
          total: data.total || data.total_amount || 0,
          currency: data.currency || 'USD',
          description: email.description || data.description,
          
          // Metadata
          confidence_score: email.confidence_score,
          processing_status: email.processing_status,
          email_subject: email.email_subject,
          email_from: email.email_from,
          created_at: email.created_at,
          attachment_filename: email.attachment_filename,
          custom_fields: data.custom_fields || {}
        };
      });

    res.json({
      success: true,
      invoices,
      count: invoices.length
    });
  } catch (error: any) {
    console.error('Error fetching invoices:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get invoice statistics
router.get('/stats', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const clientId = req.clientId!;
    
    const { data: emails, error } = await supabase
      .from('processed_emails')
      .select('extracted_data, created_at')
      .eq('client_id', clientId)  // SECURITY: Filter by client
      .not('extracted_data', 'is', null);

    if (error) throw error;

    const invoices = (emails as any[]).filter((e: any) => {
      if (!e.extracted_data) return false;
      if (e.extracted_data.error) return false;
      // Handle both old and new data structures
      const data = e.extracted_data?.data || e.extracted_data;
      return data.vendor;
    });

    // Calculate statistics
    const stats: InvoiceStats = {
      total_count: invoices.length,
      total_amount: 0,
      this_month_count: 0,
      this_month_amount: 0,
      pending_count: 0,
      failed_count: 0,
      top_vendors: []
    };

    const byCurrency: Record<string, { count: number; total: number }> = {};
    const byVendor: Record<string, VendorStat> = {};
    let recent30Days = 0;

    // Group by currency and vendor
    invoices.forEach((inv: any) => {
      // Handle both old and new data structures
      const data = inv.extracted_data?.data || inv.extracted_data;
      const currency = data.currency || 'USD';
      const total = parseFloat(data.total) || 0;
      
      stats.total_amount += total;
      
      if (!byCurrency[currency]) {
        byCurrency[currency] = { count: 0, total: 0 };
      }
      byCurrency[currency].count++;
      byCurrency[currency].total += total;

      // By vendor
      const vendor = data.vendor;
      if (vendor) {
        if (!byVendor[vendor]) {
          byVendor[vendor] = { 
            vendor, 
            count: 0, 
            total_amount: 0 
          };
        }
        byVendor[vendor].count++;
        byVendor[vendor].total_amount += total;
      }

      // Recent 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      if (new Date(inv.created_at) > thirtyDaysAgo) {
        recent30Days++;
      }
    });

    // Convert vendor stats to array and sort
    stats.top_vendors = Object.values(byVendor)
      .sort((a, b) => b.total_amount - a.total_amount)
      .slice(0, 10);

    res.json({
      success: true,
      stats
    });
  } catch (error: any) {
    console.error('Error fetching invoice stats:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get single invoice
router.get('/:id', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const clientId = req.clientId!;
    
    const { data: email, error } = await supabase
      .from('processed_emails')
      .select(`
        *,
        clients (
          company_name,
          agentmail_inbox
        )
      `)
      .eq('id', req.params.id)
      .eq('client_id', clientId)  // SECURITY: Filter by client
      .single();

    if (error) throw error;

    if (!email.extracted_data || email.extracted_data.error) {
      return res.status(404).json({ 
        success: false, 
        error: 'Invoice not found' 
      });
    }

    const data: InvoiceData = email.extracted_data?.data || email.extracted_data;
    
    const invoice: Invoice = {
      id: email.id,
      email_id: email.id,
      client_id: email.client_id,
      client_name: email.clients?.company_name,
      
      // Invoice details
      vendor: data.vendor || data.vendor_name || '',
      invoice_number: data.invoice_number,
      invoice_date: data.date || data.invoice_date,
      due_date: data.due_date,
      
      // Financial
      total: data.total || data.total_amount || 0,
      currency: data.currency || 'USD',
      description: data.description,
      
      // Metadata
      confidence_score: email.confidence_score,
      processing_status: email.processing_status,
      email_subject: email.email_subject,
      email_from: email.email_from,
      created_at: email.created_at,
      custom_fields: data.custom_fields || {}
    };

    res.json({
      success: true,
      invoice
    });
  } catch (error: any) {
    console.error('Error fetching invoice:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

export default router;