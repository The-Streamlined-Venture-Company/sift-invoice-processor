import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function createDefaultClient() {
  const { data: newClient, error } = await supabase
    .from('clients')
    .insert({
      company_name: 'Default Client',
      email: 'zee@thevinylfactory.com',
      agentmail_inbox: 'siftmail@agentmail.to',
      custom_fields: [{
        id: 'field_1754806309392',
        name: 'Country',
        type: 'text',
        enabled: true,
        required: false,
        description: 'Extract the country the business invoicing is based in'
      }]
    })
    .select()
    .single();
  
  if (error) {
    console.error('Error creating client:', error);
  } else {
    console.log('✅ Client created with ID:', newClient.id);
  }
}

createDefaultClient();
