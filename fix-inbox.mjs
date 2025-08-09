import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const { error } = await supabase
  .from('clients')
  .update({ agentmail_inbox: 'siftmail' })
  .eq('id', 'bce54e8e-c2d3-45c0-99b5-89de4ed657db');

if (!error) {
  console.log('✅ Database updated back to: siftmail');
  console.log('📧 Use email address: siftmail@agentmail.to');
} else {
  console.log('Error:', error);
}