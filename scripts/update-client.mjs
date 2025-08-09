#!/usr/bin/env node
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function updateClient() {
  // Get the first client (you)
  const { data: clients, error: fetchError } = await supabase
    .from('clients')
    .select('*')
    .limit(1);
  
  if (fetchError) {
    console.log('Error fetching client:', fetchError);
    return;
  }
  
  if (clients && clients.length > 0) {
    const client = clients[0];
    console.log('Found client:', client.email);
    
    // Update with agentmail_inbox
    const { error: updateError } = await supabase
      .from('clients')
      .update({ agentmail_inbox: 'sift' })
      .eq('id', client.id);
    
    if (updateError) {
      console.log('Error updating:', updateError);
    } else {
      console.log('✅ Updated client with agentmail_inbox: sift');
      console.log('Now you can receive emails at: sift@agentmail.to');
    }
  } else {
    console.log('No clients found');
  }
}

updateClient();