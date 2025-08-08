import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = 'https://aezscqqitpruxopmzepb.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

console.log('Connecting to Supabase...');
const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  db: { schema: 'public' },
  auth: { persistSession: false }
});

async function initDatabase() {
  try {
    // Test connection first
    const { data: test, error: testError } = await supabase
      .from('clients')
      .select('id')
      .limit(1);
    
    if (!testError) {
      console.log('✅ Tables already exist!');
      return;
    }
    
    console.log('Tables not found. Please create them manually in Supabase Dashboard:');
    console.log('\n1. Go to: https://supabase.com/dashboard/project/aezscqqitpruxopmzepb/editor');
    console.log('2. Click "New Query"');
    console.log('3. Copy and paste the SQL from: /tmp/create_tables.sql');
    console.log('4. Click "Run"\n');
    
    console.log('Or use the Supabase CLI:');
    console.log('supabase db push --file /tmp/create_tables.sql --linked');
    
  } catch (error) {
    console.error('Error:', error);
  }
}

initDatabase();