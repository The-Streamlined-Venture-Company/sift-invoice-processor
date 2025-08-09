import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

console.log('🚀 Creating Sift Database Tables via HTTP API');
console.log('📍 URL:', supabaseUrl);
console.log('🔑 Service Key:', supabaseServiceKey ? 'Present' : 'Missing');

if (!supabaseServiceKey) {
  console.error('❌ SUPABASE_SERVICE_KEY is missing from .env file');
  process.exit(1);
}

async function executeSQL(query, description) {
  console.log(`\n🔄 ${description}...`);
  console.log(`📝 SQL: ${query.substring(0, 100).replace(/\s+/g, ' ')}...`);
  
  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/sql`, {
      method: 'POST',
      headers: {
        'apikey': supabaseServiceKey,
        'Authorization': `Bearer ${supabaseServiceKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({ query })
    });
    
    const responseText = await response.text();
    
    if (!response.ok) {
      // Try alternative endpoint
      const altResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/exec`, {
        method: 'POST',
        headers: {
          'apikey': supabaseServiceKey,
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ sql: query })
      });
      
      if (!altResponse.ok) {
        console.log(`⚠️  HTTP ${response.status}: ${responseText}`);
        console.log(`⚠️  Alternative HTTP ${altResponse.status}: ${await altResponse.text()}`);
        return false;
      } else {
        console.log('✅ Success via alternative endpoint');
        return true;
      }
    }
    
    console.log('✅ Success');
    return true;
    
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
    return false;
  }
}

async function createTables() {
  try {
    // First, let's try to create the tables directly
    const queries = [
      {
        query: `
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
        `,
        description: 'Creating clients table'
      },
      {
        query: `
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
        `,
        description: 'Creating processed_emails table'
      },
      {
        query: 'CREATE INDEX IF NOT EXISTS idx_clients_email ON clients(email);',
        description: 'Creating clients email index'
      },
      {
        query: 'CREATE INDEX IF NOT EXISTS idx_clients_agentmail ON clients(agentmail_inbox);',
        description: 'Creating clients agentmail index'
      },
      {
        query: 'CREATE INDEX IF NOT EXISTS idx_emails_client ON processed_emails(client_id);',
        description: 'Creating emails client index'
      },
      {
        query: 'CREATE INDEX IF NOT EXISTS idx_emails_status ON processed_emails(processing_status);',
        description: 'Creating emails status index'
      },
      {
        query: 'CREATE INDEX IF NOT EXISTS idx_emails_created ON processed_emails(created_at DESC);',
        description: 'Creating emails created index'
      },
      {
        query: `
          INSERT INTO clients (email, company_name, agentmail_inbox)
          VALUES ('test@example.com', 'Test Company', 'sift')
          ON CONFLICT (email) DO UPDATE
          SET agentmail_inbox = 'sift',
              updated_at = NOW();
        `,
        description: 'Inserting test client'
      }
    ];
    
    let successCount = 0;
    let errorCount = 0;
    
    for (const { query, description } of queries) {
      const success = await executeSQL(query.trim(), description);
      if (success) {
        successCount++;
      } else {
        errorCount++;
      }
    }
    
    console.log(`\n📊 Execution Summary:`);
    console.log(`✅ Successful: ${successCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    
    // Now test the tables using regular HTTP requests
    await testTables();
    
  } catch (error) {
    console.error('❌ Script error:', error);
  }
}

async function testTables() {
  console.log('\n🔍 Testing table accessibility...');
  
  const tests = ['clients', 'processed_emails'];
  
  for (const tableName of tests) {
    try {
      const response = await fetch(`${supabaseUrl}/rest/v1/${tableName}?select=*&limit=1`, {
        method: 'GET',
        headers: {
          'apikey': supabaseServiceKey,
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log(`✅ ${tableName} table exists and is accessible`);
        
        if (tableName === 'clients' && data && data.length > 0) {
          console.log(`   📧 Test client found: ${data[0].email}`);
          console.log(`   📬 AgentMail inbox: ${data[0].agentmail_inbox}`);
        }
      } else {
        console.log(`❌ ${tableName} table: HTTP ${response.status}`);
      }
    } catch (error) {
      console.log(`❌ ${tableName} table test failed: ${error.message}`);
    }
  }
}

// Execute the script
createTables();