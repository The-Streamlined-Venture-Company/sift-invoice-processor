import { supabase } from '../src/utils/supabaseServer.js';

async function addCustomerFields() {
  logger.info('Adding customer fields to database...\n');
  
  // First check current schema
  const { data: sample, error: sampleError } = await supabase
    .from('processed_emails')
    .select('*')
    .limit(1);
    
  if (sample && sample[0]) {
    const cols = Object.keys(sample[0]);
    console.log('Current columns:', cols.length);
    
    if (cols.includes('customer_name')) {
      logger.info('✅ customer_name field already exists');
    } else {
      logger.info('❌ customer_name field not found - needs to be added via Supabase dashboard');
    }
    
    if (cols.includes('customer_address')) {
      logger.info('✅ customer_address field already exists');
    } else {
      logger.info('❌ customer_address field not found - needs to be added via Supabase dashboard');
    }
  }
  
  logger.info('\n📝 To add these fields to Supabase:');
  logger.info('1. Go to your Supabase dashboard');
  logger.info('2. Navigate to the processed_emails table');
  logger.info('3. Add two new columns:');
  logger.info('   - customer_name (text, nullable)');
  logger.info('   - customer_address (text, nullable)');
  logger.info('\nAlternatively, run this SQL in Supabase:');
  logger.info(`
ALTER TABLE processed_emails 
ADD COLUMN IF NOT EXISTS customer_name TEXT,
ADD COLUMN IF NOT EXISTS customer_address TEXT;
  `);
}

addCustomerFields().catch(console.error);