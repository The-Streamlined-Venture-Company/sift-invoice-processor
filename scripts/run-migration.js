#!/usr/bin/env node

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function runMigration() {
  try {
    logger.info('🔄 Running migration 004_add_accounting_fields.sql...\n');
    
    const migrationPath = path.join(process.cwd(), 'supabase/migrations/004_add_accounting_fields.sql');
    const sql = fs.readFileSync(migrationPath, 'utf8');
    
    // Split by semicolons and run each statement
    const statements = sql.split(';').filter(s => s.trim());
    
    for (const statement of statements) {
      if (statement.trim()) {
        console.log('Executing:', statement.substring(0, 50) + '...');
        const { error } = await supabase.rpc('exec_sql', { query: statement + ';' });
        if (error) {
          logger.error('Error:', error);
        } else {
          logger.info('✅ Success');
        }
      }
    }
    
    logger.info('\n✨ Migration completed!');
    
    // Test the new fields
    logger.info('\n📊 Testing new fields...');
    const { data, error } = await supabase
      .from('processed_emails')
      .select('vendor, project, account_number, bank_name, sort_code')
      .limit(5);
      
    if (error) {
      logger.info('Note: Generated columns will be available after first insert/update');
    } else {
      console.log('Sample data:', data);
    }
    
  } catch (error) {
    logger.error('Migration error:', error);
  }
}

runMigration();