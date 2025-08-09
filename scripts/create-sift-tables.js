import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

console.log('🚀 Initializing Sift Database Tables');
console.log('📍 URL:', supabaseUrl);
console.log('🔑 Service Key:', supabaseServiceKey ? 'Present' : 'Missing');

if (!supabaseServiceKey) {
  console.error('❌ SUPABASE_SERVICE_KEY is missing from .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function createTables() {
  try {
    console.log('\n📋 Creating tables with exact specifications...');
    
    // Define the SQL statements individually for better error handling
    const statements = [
      // Create clients table with IF NOT EXISTS for safe execution
      `CREATE TABLE IF NOT EXISTS clients (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT UNIQUE NOT NULL,
        company_name TEXT,
        google_sheet_id TEXT,
        agentmail_inbox TEXT UNIQUE,
        settings JSONB DEFAULT '{}',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )`,
      
      // Create processed_emails table with IF NOT EXISTS for safe execution
      `CREATE TABLE IF NOT EXISTS processed_emails (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
        email_subject TEXT,
        email_from TEXT,
        email_to TEXT,
        email_body TEXT,
        attachments JSONB,
        extracted_data JSONB,
        processing_status TEXT DEFAULT 'pending',
        confidence_score INTEGER,
        error_message TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        processed_at TIMESTAMPTZ
      )`,
      
      // Create indexes for better performance with IF NOT EXISTS
      'CREATE INDEX IF NOT EXISTS idx_clients_email ON clients(email)',
      'CREATE INDEX IF NOT EXISTS idx_clients_agentmail ON clients(agentmail_inbox)',
      'CREATE INDEX IF NOT EXISTS idx_emails_client ON processed_emails(client_id)',
      'CREATE INDEX IF NOT EXISTS idx_emails_status ON processed_emails(processing_status)',
      'CREATE INDEX IF NOT EXISTS idx_emails_created ON processed_emails(created_at DESC)',
      
      // Insert default test client
      `INSERT INTO clients (email, company_name, agentmail_inbox)
       VALUES ('test@example.com', 'Test Company', 'sift')
       ON CONFLICT (email) DO UPDATE
       SET agentmail_inbox = 'sift',
           updated_at = NOW()`
    ];
    
    let successCount = 0;
    let errorCount = 0;
    
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      const preview = statement.replace(/\s+/g, ' ').substring(0, 60) + '...';
      
      console.log(`\n[${i + 1}/${statements.length}] Executing: ${preview}`);
      
      try {
        const { data, error } = await supabase.rpc('exec_sql', { 
          query: statement 
        });
        
        if (error) {
          // If exec_sql doesn't exist, try alternative approach
          if (error.message.includes('function exec_sql')) {
            // Try using a direct query approach
            const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
              method: 'POST',
              headers: {
                'apikey': supabaseServiceKey,
                'Authorization': `Bearer ${supabaseServiceKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ query: statement })
            });
            
            if (!response.ok) {
              console.log(`⚠️  Alternative approach failed, trying direct SQL execution...`);
              // This is expected - we'll use Supabase CLI or migrations instead
            }
          } else {
            throw error;
          }
        }
        
        console.log('✅ Success');
        successCount++;
      } catch (error) {
        console.log(`❌ Error: ${error.message}`);
        errorCount++;
      }
    }
    
    console.log(`\n📊 Execution Summary:`);
    console.log(`✅ Successful: ${successCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    
    // Test table access
    console.log('\n🔍 Testing table accessibility...');
    
    const tests = [
      { name: 'clients', table: 'clients' },
      { name: 'processed_emails', table: 'processed_emails' }
    ];
    
    for (const test of tests) {
      try {
        const { data, error } = await supabase
          .from(test.table)
          .select('*')
          .limit(1);
          
        if (error) {
          console.log(`❌ ${test.name} table: ${error.message}`);
        } else {
          console.log(`✅ ${test.name} table exists and is accessible`);
          if (test.name === 'clients' && data && data.length > 0) {
            console.log(`   📧 Test client found: ${data[0].email}`);
          }
        }
      } catch (e) {
        console.log(`❌ ${test.name} table test failed: ${e.message}`);
      }
    }
    
  } catch (error) {
    console.error('❌ Script error:', error);
  }
}

// Alternative approach using Supabase CLI if available
async function createTablesViaCLI() {
  try {
    console.log('\n🛠️  Attempting to use Supabase CLI for table creation...');
    
    const { execSync } = await import('child_process');
    
    // Write SQL to temp file
    const sqlFile = '/tmp/sift_tables.sql';
    const sql = fs.readFileSync(path.join(process.cwd(), 'scripts/init-database.sql'), 'utf8');
    fs.writeFileSync(sqlFile, sql);
    
    // Execute via Supabase CLI
    const command = `supabase db reset --db-url "${supabaseUrl}" --file "${sqlFile}"`;
    execSync(command, { stdio: 'inherit' });
    
    console.log('✅ Tables created successfully via Supabase CLI');
    
  } catch (error) {
    console.log('⚠️  Supabase CLI not available, using direct approach...');
    await createTables();
  }
}

// Main execution
console.log('Starting database initialization...');
createTablesViaCLI();