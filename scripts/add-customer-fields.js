import { supabase } from '../src/utils/supabaseServer.js';

async function addCustomerFields() {
  console.log('Adding customer fields to database...\n');
  
  // First check current schema
  const { data: sample, error: sampleError } = await supabase
    .from('processed_emails')
    .select('*')
    .limit(1);
    
  if (sample && sample[0]) {
    const cols = Object.keys(sample[0]);
    console.log('Current columns:', cols.length);
    
    if (cols.includes('customer_name')) {
      console.log('✅ customer_name field already exists');
    } else {
      console.log('❌ customer_name field not found - needs to be added via Supabase dashboard');
    }
    
    if (cols.includes('customer_address')) {
      console.log('✅ customer_address field already exists');
    } else {
      console.log('❌ customer_address field not found - needs to be added via Supabase dashboard');
    }
  }
  
  console.log('\n📝 To add these fields to Supabase:');
  console.log('1. Go to your Supabase dashboard');
  console.log('2. Navigate to the processed_emails table');
  console.log('3. Add two new columns:');
  console.log('   - customer_name (text, nullable)');
  console.log('   - customer_address (text, nullable)');
  console.log('\nAlternatively, run this SQL in Supabase:');
  console.log(`
ALTER TABLE processed_emails 
ADD COLUMN IF NOT EXISTS customer_name TEXT,
ADD COLUMN IF NOT EXISTS customer_address TEXT;
  `);
}

addCustomerFields().catch(console.error);