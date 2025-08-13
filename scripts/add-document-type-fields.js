#!/usr/bin/env node

/**
 * Migration: Add document_type fields to support future document types
 * Run: node scripts/add-document-type-fields.js
 */

import { supabase } from '../src/utils/supabaseServer.js';

// Simple logger for migration scripts
const logger = {
  info: (msg, data) => console.log(`ℹ️  ${msg}`, data || ''),
  error: (msg, error) => console.error(`❌ ${msg}`, error || ''),
  warn: (msg, data) => console.warn(`⚠️  ${msg}`, data || '')
};

async function addDocumentTypeFields() {
  logger.info('Starting migration: Adding document_type fields');

  try {
    // Add document_type to invoices table (default to 'invoice')
    const { error: invoiceError } = await supabase.rpc('exec_sql', {
      sql: `
        ALTER TABLE invoices 
        ADD COLUMN IF NOT EXISTS document_type VARCHAR(50) DEFAULT 'invoice',
        ADD COLUMN IF NOT EXISTS reference_number VARCHAR(255),
        ADD COLUMN IF NOT EXISTS document_date DATE,
        ADD COLUMN IF NOT EXISTS parties JSONB DEFAULT '{}',
        ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';
        
        -- Copy existing invoice_number to reference_number
        UPDATE invoices 
        SET reference_number = invoice_number 
        WHERE reference_number IS NULL;
        
        -- Copy existing invoice_date to document_date
        UPDATE invoices 
        SET document_date = invoice_date::date 
        WHERE document_date IS NULL AND invoice_date IS NOT NULL;
        
        -- Create index for document_type
        CREATE INDEX IF NOT EXISTS idx_invoices_document_type 
        ON invoices(document_type);
      `
    });

    if (invoiceError) {
      logger.error('Failed to update invoices table:', invoiceError);
      throw invoiceError;
    }

    logger.info('✅ Updated invoices table with document_type fields');

    // Add document_types array to emails table
    const { error: emailError } = await supabase.rpc('exec_sql', {
      sql: `
        ALTER TABLE emails 
        ADD COLUMN IF NOT EXISTS document_types TEXT[] DEFAULT ARRAY['invoice'],
        ADD COLUMN IF NOT EXISTS document_count INTEGER DEFAULT 0;
        
        -- Update existing emails to have document_types
        UPDATE emails 
        SET document_types = ARRAY['invoice'],
            document_count = COALESCE(array_length(invoices, 1), 0)
        WHERE document_types IS NULL OR array_length(document_types, 1) = 0;
      `
    });

    if (emailError) {
      logger.error('Failed to update emails table:', emailError);
      throw emailError;
    }

    logger.info('✅ Updated emails table with document_types field');

    // Create document_schemas table for future configuration
    const { error: schemaError } = await supabase.rpc('exec_sql', {
      sql: `
        CREATE TABLE IF NOT EXISTS document_schemas (
          id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
          document_type VARCHAR(50) UNIQUE NOT NULL,
          display_name VARCHAR(100) NOT NULL,
          icon VARCHAR(10),
          color VARCHAR(20),
          extraction_schema JSONB NOT NULL,
          validation_rules JSONB,
          ui_config JSONB,
          is_active BOOLEAN DEFAULT true,
          created_at TIMESTAMPTZ DEFAULT now(),
          updated_at TIMESTAMPTZ DEFAULT now()
        );

        -- Insert default invoice schema
        INSERT INTO document_schemas (
          document_type, 
          display_name, 
          icon, 
          color, 
          extraction_schema,
          ui_config
        ) VALUES (
          'invoice',
          'Invoice',
          '📄',
          'blue',
          '{
            "required_fields": ["vendor", "total"],
            "optional_fields": ["invoice_number", "date", "customer_name", "line_items", "tax"],
            "financial": true,
            "parties": ["vendor", "customer"]
          }'::jsonb,
          '{
            "list_fields": ["invoice_number", "vendor", "total", "date"],
            "detail_view": "InvoiceDetail",
            "list_view": "InvoiceList"
          }'::jsonb
        ) ON CONFLICT (document_type) DO NOTHING;

        -- Pre-create future document types (inactive)
        INSERT INTO document_schemas (
          document_type, 
          display_name, 
          icon, 
          color, 
          extraction_schema,
          is_active
        ) VALUES 
        ('contract', 'Contract', '📜', 'purple', 
         '{"required_fields": ["parties", "date"], "optional_fields": ["terms", "signatures"]}'::jsonb, 
         false),
        ('receipt', 'Receipt', '🧾', 'green', 
         '{"required_fields": ["vendor", "amount"], "optional_fields": ["date", "items"]}'::jsonb, 
         false),
        ('form', 'Form', '📋', 'orange', 
         '{"required_fields": ["title"], "optional_fields": ["fields", "signature"]}'::jsonb, 
         false)
        ON CONFLICT (document_type) DO NOTHING;
      `
    });

    if (schemaError) {
      logger.error('Failed to create document_schemas table:', schemaError);
      throw schemaError;
    }

    logger.info('✅ Created document_schemas table with default schemas');

    // Add client document preferences
    const { error: clientError } = await supabase.rpc('exec_sql', {
      sql: `
        ALTER TABLE clients 
        ADD COLUMN IF NOT EXISTS enabled_document_types TEXT[] DEFAULT ARRAY['invoice'],
        ADD COLUMN IF NOT EXISTS document_preferences JSONB DEFAULT '{}';
      `
    });

    if (clientError) {
      logger.error('Failed to update clients table:', clientError);
      throw clientError;
    }

    logger.info('✅ Updated clients table with document preferences');

    logger.info('🎉 Migration completed successfully!');
    logger.info('');
    logger.info('Summary of changes:');
    logger.info('- invoices table: Added document_type, reference_number, document_date, parties, metadata');
    logger.info('- emails table: Added document_types array and document_count');
    logger.info('- New table: document_schemas for configuring document types');
    logger.info('- clients table: Added enabled_document_types and preferences');
    logger.info('');
    logger.info('All existing data has been preserved and tagged as "invoice" type.');

  } catch (error) {
    logger.error('Migration failed:', error);
    process.exit(1);
  }
}

// Run migration
addDocumentTypeFields();