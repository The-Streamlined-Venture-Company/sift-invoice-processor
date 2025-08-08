import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';
import fetch from 'node-fetch';

dotenv.config();

const supabaseUrl = 'https://aezscqqitpruxopmzepb.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function executeSQLQuery(query) {
  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${supabaseServiceKey}`,
        'apikey': supabaseServiceKey
      },
      body: JSON.stringify({ query })
    });
    
    if (!response.ok) {
      // Try alternative approach using direct SQL execution
      const altResponse = await fetch(`${supabaseUrl}/rest/v1/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/vnd.pgrst.object+json',
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'apikey': supabaseServiceKey,
          'Prefer': 'return=minimal'
        },
        body: query
      });
      
      return { success: altResponse.ok, error: altResponse.ok ? null : await altResponse.text() };
    }
    
    return { success: true, error: null };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function createTables() {
  try {
    console.log('Creating database tables...');
    
    // Read SQL file
    const sql = fs.readFileSync('/tmp/create_tables.sql', 'utf8');
    
    // Clean and execute the entire SQL as one block first
    console.log('Executing complete SQL script...');
    const result = await executeSQLQuery(sql);
    
    if (result.success) {
      console.log('✅ SQL script executed successfully');
    } else {
      console.log('⚠️  Direct execution failed, trying statement by statement...');
      
      // Execute SQL statements one by one
      const statements = sql.split(';').filter(s => s.trim() && !s.trim().startsWith('--'));
      
      for (const statement of statements) {
        if (statement.trim()) {
          console.log('Executing:', statement.substring(0, 50).replace(/\n/g, ' ') + '...');
          const stmtResult = await executeSQLQuery(statement.trim() + ';');
          
          if (!stmtResult.success) {
            console.error('Error:', stmtResult.error);
          }
        }
      }
    }
    
    console.log('✅ Tables creation attempted');
    
    // Test if tables exist by querying them
    console.log('Testing table creation...');
    
    const { data: clientsData, error: clientsError } = await supabase
      .from('clients')
      .select('id')
      .limit(0);
    
    if (!clientsError) {
      console.log('✅ Clients table exists and is accessible');
    } else {
      console.log('❌ Clients table check failed:', clientsError.message);
    }
    
    const { data: emailsData, error: emailsError } = await supabase
      .from('processed_emails')
      .select('id')
      .limit(0);
    
    if (!emailsError) {
      console.log('✅ Processed_emails table exists and is accessible');
    } else {
      console.log('❌ Processed_emails table check failed:', emailsError.message);
    }
    
    const { data: configsData, error: configsError } = await supabase
      .from('ai_configs')
      .select('id')
      .limit(0);
    
    if (!configsError) {
      console.log('✅ AI_configs table exists and is accessible');
    } else {
      console.log('❌ AI_configs table check failed:', configsError.message);
    }
    
  } catch (error) {
    console.error('Error creating tables:', error);
  }
}

createTables();