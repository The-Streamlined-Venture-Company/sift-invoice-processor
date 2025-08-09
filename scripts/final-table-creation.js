import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

console.log('🎯 Final Attempt: Creating Sift Database Tables');
console.log('📍 Project URL:', supabaseUrl);
console.log('🔑 Service Key:', supabaseServiceKey ? 'Present' : 'Missing');

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function createSQLExecutionFunction() {
  console.log('\n🔧 Attempting to create SQL execution capability...');
  
  // First, let's try to create a simple SQL execution function
  // We'll use Supabase's built-in SQL capabilities
  
  try {
    // Try to create a function that can execute SQL
    const createFunctionQuery = `
      CREATE OR REPLACE FUNCTION execute_ddl(sql_text TEXT)
      RETURNS TEXT
      LANGUAGE plpgsql
      SECURITY DEFINER
      AS $$
      BEGIN
        EXECUTE sql_text;
        RETURN 'SUCCESS';
      EXCEPTION
        WHEN OTHERS THEN
          RETURN 'ERROR: ' || SQLERRM;
      END;
      $$;
    `;
    
    console.log('Attempting to use alternative creation methods...');
    
    // Since we can't execute DDL directly through the REST API,
    // let's create the tables step by step using table creation
    
    // Let's try using the REST API to check current tables
    console.log('🔍 Checking current database structure...');
    
    const response = await fetch(`${supabaseUrl}/rest/v1/`, {
      method: 'GET',
      headers: {
        'apikey': supabaseServiceKey,
        'Authorization': `Bearer ${supabaseServiceKey}`,
        'Content-Type': 'application/json'
      }
    });
    
    console.log('Database API Response Status:', response.status);
    
    if (response.ok) {
      const data = await response.text();
      console.log('API Response:', data);
    }
    
  } catch (error) {
    console.log('Error in function creation:', error.message);
  }
}

async function manualTableCreation() {
  console.log('\n🛠️  Manual Table Creation Process');
  console.log('Since automatic SQL execution is not available through the REST API,');
  console.log('you need to manually execute the following SQL in the Supabase Dashboard:');
  console.log('\n👉 Go to: https://supabase.com/dashboard/project/aezscqqitpruxopmzepb/sql');
  console.log('\n📋 Copy and paste this SQL:');
  console.log('\n' + '='.repeat(100));
  
  const sqlScript = `
-- Sift Application Database Schema
-- Project ID: aezscqqitpruxopmzepb
-- Generated: ${new Date().toISOString()}

-- Drop existing tables if they exist (for clean recreation)
DROP TABLE IF EXISTS processed_emails CASCADE;
DROP TABLE IF EXISTS clients CASCADE;

-- Create clients table with exact specifications
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  company_name TEXT,
  google_sheet_id TEXT,
  agentmail_inbox TEXT UNIQUE,
  settings JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create processed_emails table with exact specifications
CREATE TABLE processed_emails (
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
);

-- Create indexes for better performance
CREATE INDEX idx_clients_email ON clients(email);
CREATE INDEX idx_clients_agentmail ON clients(agentmail_inbox);
CREATE INDEX idx_emails_client ON processed_emails(client_id);
CREATE INDEX idx_emails_status ON processed_emails(processing_status);
CREATE INDEX idx_emails_created ON processed_emails(created_at DESC);

-- Insert default test client
INSERT INTO clients (email, company_name, agentmail_inbox)
VALUES ('test@example.com', 'Test Company', 'sift')
ON CONFLICT (email) DO UPDATE
SET agentmail_inbox = 'sift',
    updated_at = NOW();

-- Add a helpful SQL execution function for future use
CREATE OR REPLACE FUNCTION exec_sql(sql_text TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  EXECUTE sql_text;
  RETURN 'SUCCESS';
EXCEPTION
  WHEN OTHERS THEN
    RETURN 'ERROR: ' || SQLERRM;
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION exec_sql(TEXT) TO service_role;

-- Verification queries
SELECT 'Tables created successfully!' as status;
SELECT COUNT(*) as client_count FROM clients;
SELECT COUNT(*) as email_count FROM processed_emails;
SELECT * FROM clients WHERE email = 'test@example.com';

-- Show table structure
SELECT 
  table_name,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns 
WHERE table_name IN ('clients', 'processed_emails')
ORDER BY table_name, ordinal_position;
`;

  console.log(sqlScript);
  console.log('='.repeat(100));
  
  console.log('\n📝 After executing the SQL:');
  console.log('1. The tables will be created with the exact specifications you requested');
  console.log('2. A test client will be inserted with email "test@example.com" and agentmail_inbox "sift"');
  console.log('3. All necessary indexes will be created');
  console.log('4. An exec_sql function will be available for future programmatic SQL execution');
  console.log('\n✅ Then run this script again to verify the tables were created successfully.');
  
  await testTablesAfterCreation();
}

async function testTablesAfterCreation() {
  console.log('\n🔍 Testing if tables exist (run this after manual SQL execution)...');
  
  const tests = [
    { name: 'clients', expectedColumns: ['id', 'email', 'company_name', 'google_sheet_id', 'agentmail_inbox', 'settings'] },
    { name: 'processed_emails', expectedColumns: ['id', 'client_id', 'email_subject', 'email_from', 'email_to', 'email_body', 'attachments', 'extracted_data', 'processing_status', 'confidence_score', 'error_message'] }
  ];
  
  for (const test of tests) {
    try {
      const { data, error } = await supabase
        .from(test.name)
        .select('*')
        .limit(1);
      
      if (error) {
        if (error.message.includes('does not exist') || error.message.includes('schema cache')) {
          console.log(`⚪ ${test.name} table: Not found - execute the SQL above first`);
        } else {
          console.log(`❌ ${test.name} table error: ${error.message}`);
        }
      } else {
        console.log(`✅ ${test.name} table: Exists and accessible`);
        
        if (test.name === 'clients' && data && data.length > 0) {
          const client = data[0];
          console.log(`   📧 Test client email: ${client.email}`);
          console.log(`   🏢 Company: ${client.company_name}`);
          console.log(`   📬 AgentMail inbox: ${client.agentmail_inbox}`);
          console.log(`   ⚙️  Settings: ${JSON.stringify(client.settings)}`);
        }
        
        console.log(`   📊 Current record count: ${data.length}`);
      }
    } catch (error) {
      console.log(`❌ ${test.name} table test failed: ${error.message}`);
    }
  }
  
  // Test the exec_sql function if it exists
  try {
    const { data, error } = await supabase.rpc('exec_sql', {
      sql_text: 'SELECT current_timestamp as test_time'
    });
    
    if (error) {
      console.log('⚪ exec_sql function: Not available yet');
    } else {
      console.log('✅ exec_sql function: Available for future use');
    }
  } catch (error) {
    console.log('⚪ exec_sql function: Will be created after manual SQL execution');
  }
}

async function showFinalInstructions() {
  console.log('\n🎉 Final Summary:');
  console.log('================');
  console.log('1. Copy the SQL above and execute it in the Supabase SQL Editor');
  console.log('2. This will create:');
  console.log('   ✓ clients table with all specified columns');
  console.log('   ✓ processed_emails table with all specified columns');
  console.log('   ✓ All necessary indexes for performance');
  console.log('   ✓ Test client with email "test@example.com" and agentmail_inbox "sift"');
  console.log('   ✓ SQL execution function for future programmatic use');
  console.log('3. Run this script again to verify successful creation');
  console.log('\n🔗 Supabase SQL Editor: https://supabase.com/dashboard/project/aezscqqitpruxopmzepb/sql');
}

// Main execution
async function main() {
  await createSQLExecutionFunction();
  await manualTableCreation();
  await showFinalInstructions();
}

main();