#!/usr/bin/env node

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkCustomFields() {
  console.log('🔍 Checking custom fields setup...\n');
  
  // Check if client exists
  const { data: clients, error: clientError } = await supabase
    .from('clients')
    .select('*');
  
  if (clientError) {
    console.log('❌ Error fetching clients:', clientError.message);
    return;
  }
  
  if (!clients || clients.length === 0) {
    console.log('⚠️ No clients found. Creating default client...');
    
    const { data: newClient, error: createError } = await supabase
      .from('clients')
      .insert({
        email: 'test@example.com',
        company_name: 'Test Company',
        agentmail_inbox: 'siftmail',
        custom_fields: []
      })
      .select()
      .single();
    
    if (createError) {
      console.log('❌ Error creating client:', createError.message);
      
      // Check if it's a column issue
      if (createError.message.includes('custom_fields')) {
        console.log('\n⚠️ The custom_fields column might not exist.');
        console.log('Running migration to add custom_fields column...\n');
        
        // Try to add the column
        const { error: alterError } = await supabase.rpc('exec_sql', {
          query: "ALTER TABLE clients ADD COLUMN IF NOT EXISTS custom_fields JSONB DEFAULT '[]';"
        });
        
        if (alterError) {
          console.log('Could not add column via RPC. Please run this SQL manually:');
          console.log("ALTER TABLE clients ADD COLUMN custom_fields JSONB DEFAULT '[]';");
        } else {
          console.log('✅ Column added successfully!');
        }
      }
      return;
    }
    
    console.log('✅ Created client:', newClient.id);
    clients.push(newClient);
  }
  
  // Display all clients
  console.log(`Found ${clients.length} client(s):\n`);
  clients.forEach(client => {
    console.log(`Client: ${client.company_name || client.email}`);
    console.log(`  ID: ${client.id}`);
    console.log(`  Email: ${client.email}`);
    console.log(`  Custom Fields: ${JSON.stringify(client.custom_fields || 'NOT SET')}`);
    console.log('');
  });
  
  // Test updating custom fields
  const testClient = clients[0];
  console.log('📝 Testing custom fields update...');
  
  const testFields = [
    {
      id: 'field_test',
      name: 'Test Field',
      description: 'This is a test',
      type: 'text',
      required: false,
      enabled: true
    }
  ];
  
  const { error: updateError } = await supabase
    .from('clients')
    .update({ custom_fields: testFields })
    .eq('id', testClient.id);
  
  if (updateError) {
    console.log('❌ Error updating custom fields:', updateError.message);
  } else {
    console.log('✅ Successfully updated custom fields!');
    
    // Read back to verify
    const { data: updated } = await supabase
      .from('clients')
      .select('custom_fields')
      .eq('id', testClient.id)
      .single();
    
    console.log('Verified fields:', JSON.stringify(updated.custom_fields, null, 2));
  }
}

checkCustomFields();