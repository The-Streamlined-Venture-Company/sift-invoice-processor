import express from 'express';
import { supabase } from '../utils/supabaseServer.js';

const router = express.Router();

// Get all invoices (invoice-centric view)
router.get('/', async (req, res) => {
  try {
    // For now, we'll extract invoices from processed_emails
    // Once you run the SQL script, we can use the invoices table directly
    const { data: emails, error } = await supabase
      .from('processed_emails')
      .select(`
        *,
        clients (
          company_name
        )
      `)
      .not('extracted_data', 'is', null)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Transform emails into invoice-centric format
    const invoices = emails
      .filter(email => {
        // Handle both old and new data structures
        const data = email.extracted_data?.data || email.extracted_data;
        return (
          email.extracted_data && 
          !email.extracted_data.error &&
          !email.extracted_data.multiple_invoices && // Skip parent records for multiple invoices
          (data?.vendor || data?.vendor_name || data?.total || data?.total_amount)
        );
      })
      .map(email => {
        // Handle both old and new data structures
        const data = email.extracted_data?.data || email.extracted_data;
        
        return {
          id: email.id,
          email_id: email.id,
          client_id: email.client_id,
          client_name: email.clients?.company_name,
          
          // Invoice details - handle both old and new field names
          vendor: data.vendor || data.vendor_name,
          invoice_number: data.invoice_number,
          invoice_date: data.date || data.invoice_date,
          due_date: data.due_date,
          
          // Financial - handle both old and new field names
          subtotal: data.subtotal,
          tax: data.tax || data.tax_amount,
          total: data.total || data.total_amount,
          currency: data.currency || 'USD',
          
          // Additional
          category: data.category,
          payment_terms: data.payment_terms,
          line_items: data.line_items,
          
          // New accounting fields - use top-level fields from database
          description: email.description || data.description,
          account_number: email.account_number || data.account_number || data.bank_account_number,
          bank: email.bank || data.bank || data.bank_name,
          sort_code: email.sort_code || data.sort_code,
          swift_code: email.swift_code || data.swift_code,
          customer_name: email.customer_name || data.customer_name,
          customer_address: email.customer_address || data.customer_address,
          
          // Include full extracted_data for custom fields
          extracted_data: email.extracted_data,
        
          // Metadata
          confidence_score: email.confidence_score,
          processing_status: email.processing_status,
          email_subject: email.email_subject,
          email_from: email.email_from,
          created_at: email.created_at,
          error_message: email.error_message, // Only actual errors
          confidence_explanation: email.confidence_explanation || email.extracted_data?.confidence_explanation // For confidence explanation
        };
      });

    res.json({
      success: true,
      invoices,
      count: invoices.length
    });
  } catch (error) {
    console.error('Error fetching invoices:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get invoice statistics
router.get('/stats', async (req, res) => {
  try {
    const { data: emails, error } = await supabase
      .from('processed_emails')
      .select('extracted_data, created_at')
      .not('extracted_data', 'is', null);

    if (error) throw error;

    const invoices = emails.filter(e => {
      if (!e.extracted_data) return false;
      if (e.extracted_data.error) return false;
      // Handle both old and new data structures
      const data = e.extracted_data?.data || e.extracted_data;
      return data.vendor;
    });

    // Calculate statistics
    const stats = {
      total_invoices: invoices.length,
      total_amount: 0,
      by_currency: {},
      by_vendor: {},
      by_category: {},
      recent_30_days: 0
    };

    // Group by currency
    invoices.forEach(inv => {
      // Handle both old and new data structures
      const data = inv.extracted_data?.data || inv.extracted_data;
      const currency = data.currency || 'USD';
      const total = parseFloat(data.total) || 0;
      
      stats.total_amount += total;
      
      if (!stats.by_currency[currency]) {
        stats.by_currency[currency] = { count: 0, total: 0 };
      }
      stats.by_currency[currency].count++;
      stats.by_currency[currency].total += total;

      // By vendor
      const vendor = data.vendor;
      if (vendor) {
        if (!stats.by_vendor[vendor]) {
          stats.by_vendor[vendor] = { count: 0, total: 0, currency };
        }
        stats.by_vendor[vendor].count++;
        stats.by_vendor[vendor].total += total;
      }

      // By category
      const category = data.category || 'Uncategorized';
      if (!stats.by_category[category]) {
        stats.by_category[category] = { count: 0, total: 0 };
      }
      stats.by_category[category].count++;
      stats.by_category[category].total += total;

      // Recent 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      if (new Date(inv.created_at) > thirtyDaysAgo) {
        stats.recent_30_days++;
      }
    });

    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Error fetching invoice stats:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get single invoice
router.get('/:id', async (req, res) => {
  try {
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
      .single();

    if (error) throw error;

    if (!email.extracted_data || email.extracted_data.error) {
      return res.status(404).json({ 
        success: false, 
        error: 'Invoice not found' 
      });
    }

    const invoice = {
      id: email.id,
      email_id: email.id,
      client_id: email.client_id,
      client_name: email.clients?.company_name,
      
      // Invoice details
      vendor: email.extracted_data.vendor,
      invoice_number: email.extracted_data.invoice_number,
      invoice_date: email.extracted_data.date,
      due_date: email.extracted_data.due_date,
      
      // Financial
      subtotal: email.extracted_data.subtotal,
      tax: email.extracted_data.tax,
      total: email.extracted_data.total,
      currency: email.extracted_data.currency || 'USD',
      
      // Additional
      category: email.extracted_data.category,
      payment_terms: email.extracted_data.payment_terms,
      line_items: email.extracted_data.line_items,
      
      // Metadata
      confidence_score: email.confidence_score,
      processing_status: email.processing_status,
      email_subject: email.email_subject,
      email_from: email.email_from,
      created_at: email.created_at,
      raw_data: email.extracted_data
    };

    res.json({
      success: true,
      invoice
    });
  } catch (error) {
    console.error('Error fetching invoice:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

export default router;