import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

console.log('🎯 Sift Database Setup - Manual SQL Execution Required');
console.log('📍 Project ID: aezscqqitpruxopmzepb');
console.log('🌐 Project URL:', supabaseUrl);
console.log('🔑 Service Key:', supabaseServiceKey ? 'Present' : 'Missing');

const SQL_TO_EXECUTE = `-- Sift Application Database Schema
-- Execute this in Supabase SQL Editor
-- Project: aezscqqitpruxopmzepb

-- Create clients table
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  company_name TEXT,
  google_sheet_id TEXT,
  agentmail_inbox TEXT UNIQUE,
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create processed_emails table
CREATE TABLE IF NOT EXISTS processed_emails (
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

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_clients_email ON clients(email);
CREATE INDEX IF NOT EXISTS idx_clients_agentmail ON clients(agentmail_inbox);
CREATE INDEX IF NOT EXISTS idx_emails_client ON processed_emails(client_id);
CREATE INDEX IF NOT EXISTS idx_emails_status ON processed_emails(processing_status);
CREATE INDEX IF NOT EXISTS idx_emails_created ON processed_emails(created_at DESC);

-- Insert default client for testing
INSERT INTO clients (email, company_name, agentmail_inbox)
VALUES ('test@example.com', 'Test Company', 'sift')
ON CONFLICT (email) DO UPDATE
SET agentmail_inbox = 'sift',
    updated_at = NOW();

-- Verification queries
SELECT 'Tables created successfully!' as status;
SELECT COUNT(*) as client_count FROM clients;
SELECT COUNT(*) as email_count FROM processed_emails;
SELECT * FROM clients WHERE email = 'test@example.com';`;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function checkTableStatus() {
  console.log('\n🔍 Checking current table status...');
  
  const tables = [
    { name: 'clients', expectedColumns: ['id', 'email', 'company_name', 'google_sheet_id', 'agentmail_inbox', 'settings'] },
    { name: 'processed_emails', expectedColumns: ['id', 'client_id', 'email_subject', 'email_from', 'email_to', 'email_body', 'attachments', 'extracted_data', 'processing_status', 'confidence_score', 'error_message'] }
  ];
  
  let allTablesExist = true;
  
  for (const table of tables) {
    try {
      const { data, error } = await supabase
        .from(table.name)
        .select('*')
        .limit(1);
      
      if (error) {
        if (error.message.includes('does not exist')) {
          console.log(`❌ ${table.name} table: Does not exist`);
          allTablesExist = false;
        } else {
          console.log(`⚠️  ${table.name} table: ${error.message}`);
          allTablesExist = false;
        }
      } else {
        console.log(`✅ ${table.name} table: Exists and accessible (${data.length} records)`);
        
        if (table.name === 'clients' && data.length > 0) {
          const testClient = data.find(c => c.email === 'test@example.com');
          if (testClient) {
            console.log(`   📧 Test client found: ${testClient.email} (${testClient.agentmail_inbox})`);
          } else {
            console.log(`   ℹ️  No test client found with email 'test@example.com'`);
          }
        }
      }
    } catch (error) {
      console.log(`❌ ${table.name} verification failed: ${error.message}`);
      allTablesExist = false;
    }
  }
  
  return allTablesExist;
}

async function main() {
  const tablesExist = await checkTableStatus();
  
  if (tablesExist) {
    console.log('\n🎉 SUCCESS! All required tables already exist.');
    console.log('✅ Database setup is complete.');
    console.log('🔗 View your tables: https://supabase.com/dashboard/project/aezscqqitpruxopmzepb/editor');
  } else {
    console.log('\n📋 MANUAL EXECUTION REQUIRED');
    console.log('=====================================');
    console.log('Tables need to be created manually in the Supabase SQL Editor.');
    console.log('');
    console.log('👇 FOLLOW THESE STEPS:');
    console.log('1. Go to: https://supabase.com/dashboard/project/aezscqqitpruxopmzepb/sql');
    console.log('2. Copy the SQL below and paste it into the SQL Editor');
    console.log('3. Click "RUN" to execute the SQL');
    console.log('4. Run this script again to verify table creation');
    console.log('');
    console.log('📋 SQL TO COPY AND EXECUTE:');
    console.log(''.padEnd(80, '='));
    console.log(SQL_TO_EXECUTE);
    console.log(''.padEnd(80, '='));
    console.log('');
    console.log('💡 After executing the SQL, you should see:');
    console.log('   ✓ "Tables created successfully!" message');
    console.log('   ✓ client_count: 1');
    console.log('   ✓ email_count: 0');
    console.log('   ✓ Test client record with email "test@example.com"');
  }
}

main();