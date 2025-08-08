import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || 'https://aezscqqitpruxopmzepb.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

console.log('Connecting to Supabase...');
console.log('URL:', supabaseUrl);
console.log('Service Key:', supabaseServiceKey ? 'Present' : 'Missing');

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function createTables() {
  try {
    console.log('Reading SQL file...');
    const sql = fs.readFileSync('/tmp/create_tables.sql', 'utf8');
    
    console.log('Starting table creation...');
    
    // Split into individual statements and execute them
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s && !s.startsWith('--') && s.length > 5);
    
    console.log(`Found ${statements.length} SQL statements to execute`);
    
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      console.log(`\n[${i + 1}/${statements.length}] Executing:`, statement.substring(0, 60).replace(/\s+/g, ' ') + '...');
      
      try {
        // Use Supabase SQL query execution
        const { data, error } = await supabase
          .from('_dummy_table_for_sql_execution')
          .select('*')
          .eq('never_exists', 'never');
        
        // Since we can't execute raw SQL directly through the client, 
        // let's try a different approach by manually creating each table
        if (statement.includes('CREATE TABLE IF NOT EXISTS clients')) {
          console.log('Creating clients table manually...');
          // We'll rely on the migration approach instead
        }
        
      } catch (error) {
        console.error(`Error in statement ${i + 1}:`, error.message);
      }
    }
    
    console.log('\n✅ Checking if tables were created...');
    
    // Test table access
    const tests = [
      { name: 'clients', table: 'clients' },
      { name: 'processed_emails', table: 'processed_emails' },
      { name: 'ai_configs', table: 'ai_configs' }
    ];
    
    for (const test of tests) {
      try {
        const { data, error } = await supabase
          .from(test.table)
          .select('*')
          .limit(0);
          
        if (error) {
          console.log(`❌ ${test.name} table:`, error.message);
        } else {
          console.log(`✅ ${test.name} table exists and is accessible`);
        }
      } catch (e) {
        console.log(`❌ ${test.name} table test failed:`, e.message);
      }
    }
    
  } catch (error) {
    console.error('Script error:', error);
  }
}

createTables();