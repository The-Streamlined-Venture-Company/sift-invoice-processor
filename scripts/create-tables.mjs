#!/usr/bin/env node
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function createTables() {
  console.log('🔄 Creating database tables...');
  
  try {
    // Try to create a function that executes SQL
    const { data: func, error: funcError } = await supabase.rpc('exec_sql', {
      query: `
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
      `
    });
    
    if (funcError && funcError.code === 'PGRST202') {
      // Function doesn't exist, let's try direct approach
      console.log('Direct SQL execution not available.');
      console.log('Attempting alternative approach...\n');
      
      // Check if tables exist by trying to query them
      const { error: clientsError } = await supabase
        .from('clients')
        .select('count')
        .limit(1);
      
      if (clientsError && clientsError.code === 'PGRST204') {
        console.log('❌ Tables do not exist yet.');
        console.log('\n📋 Please create tables manually:');
        console.log('1. Go to: https://supabase.com/dashboard/project/aezscqqitpruxopmzepb/sql');
        console.log('2. Copy the SQL from: scripts/init-database.sql');
        console.log('3. Paste and run it in the SQL editor\n');
        return false;
      }
      
      if (!clientsError) {
        console.log('✅ Clients table already exists');
      }
      
      const { error: emailsError } = await supabase
        .from('processed_emails')
        .select('count')
        .limit(1);
      
      if (!emailsError) {
        console.log('✅ Processed_emails table already exists');
      }
      
      // If tables exist, update the test client
      const { error: updateError } = await supabase
        .from('clients')
        .upsert({
          email: 'test@example.com',
          company_name: 'Test Company',
          agentmail_inbox: 'sift'
        }, {
          onConflict: 'email'
        });
      
      if (!updateError) {
        console.log('✅ Test client configured with inbox: sift');
        return true;
      } else {
        console.log('Error updating client:', updateError);
        return false;
      }
    }
    
  } catch (error) {
    console.error('Error:', error);
    return false;
  }
}

createTables().then(success => {
  if (success) {
    console.log('\n🎉 Database ready!');
    console.log('You can now test email processing:');
    console.log('  node scripts/simulate-email.mjs');
  }
});