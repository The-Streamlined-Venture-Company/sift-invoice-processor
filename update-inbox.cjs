const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function updateInbox() {
  const { error } = await supabase
    .from('clients')
    .update({ agentmail_inbox: 'sift-invoice' })
    .eq('id', 'bce54e8e-c2d3-45c0-99b5-89de4ed657db');
  
  if (!error) {
    console.log('✅ Database updated to use: sift-invoice');
  } else {
    console.log('Error:', error);
  }
}

updateInbox();