import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = 'https://aezscqqitpruxopmzepb.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

logger.info('Connecting to Supabase...');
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
      logger.info('✅ Tables already exist!');
      return;
    }
    
    logger.info('Tables not found. Please create them manually in Supabase Dashboard:');
    logger.info('\n1. Go to: https://supabase.com/dashboard/project/aezscqqitpruxopmzepb/editor');
    console.log('2. Click "New Query"');
    logger.info('3. Copy and paste the SQL from: /tmp/create_tables.sql');
    console.log('4. Click "Run"\n');
    
    logger.info('Or use the Supabase CLI:');
    logger.info('supabase db push --file /tmp/create_tables.sql --linked');
    
  } catch (error) {
    logger.error('Error:', error);
  }
}

initDatabase();