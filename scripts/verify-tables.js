import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

console.log('🔍 Verifying Sift Database Tables');
console.log('📍 Project URL:', supabaseUrl);

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function verifyTables() {
  console.log('\n🔍 Testing database tables...');
  
  const results = {
    clients: null,
    processed_emails: null,
    test_client: null,
    exec_function: null
  };
  
  // Test clients table
  try {
    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .limit(5);
    
    if (error) {
      console.log(`❌ clients table: ${error.message}`);
      results.clients = false;
    } else {
      console.log(`✅ clients table: Exists and accessible`);
      console.log(`   📊 Records found: ${data.length}`);
      results.clients = true;
      
      if (data.length > 0) {
        const testClient = data.find(c => c.email === 'test@example.com');
        if (testClient) {
          console.log(`   ✅ Test client found:`);
          console.log(`      📧 Email: ${testClient.email}`);
          console.log(`      🏢 Company: ${testClient.company_name}`);
          console.log(`      📬 AgentMail inbox: ${testClient.agentmail_inbox}`);
          console.log(`      ⚙️  Settings: ${JSON.stringify(testClient.settings)}`);
          console.log(`      📅 Created: ${testClient.created_at}`);
          results.test_client = true;
        } else {
          console.log(`   ⚠️  Test client not found`);
          results.test_client = false;
        }
      }
    }
  } catch (error) {
    console.log(`❌ clients table error: ${error.message}`);
    results.clients = false;
  }
  
  // Test processed_emails table
  try {
    const { data, error } = await supabase
      .from('processed_emails')
      .select('*')
      .limit(5);
    
    if (error) {
      console.log(`❌ processed_emails table: ${error.message}`);
      results.processed_emails = false;
    } else {
      console.log(`✅ processed_emails table: Exists and accessible`);
      console.log(`   📊 Records found: ${data.length}`);
      results.processed_emails = true;
    }
  } catch (error) {
    console.log(`❌ processed_emails table error: ${error.message}`);
    results.processed_emails = false;
  }
  
  // Test exec_sql function
  try {
    const { data, error } = await supabase.rpc('exec_sql', {
      sql_text: 'SELECT current_timestamp as test_time'
    });
    
    if (error) {
      console.log(`❌ exec_sql function: ${error.message}`);
      results.exec_function = false;
    } else {
      console.log(`✅ exec_sql function: Available`);
      results.exec_function = true;
    }
  } catch (error) {
    console.log(`❌ exec_sql function error: ${error.message}`);
    results.exec_function = false;
  }
  
  // Summary
  console.log('\n📋 Verification Summary:');
  console.log('========================');
  console.log(`clients table:        ${results.clients ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`processed_emails table: ${results.processed_emails ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`test client data:     ${results.test_client ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`exec_sql function:    ${results.exec_function ? '✅ PASS' : '❌ FAIL'}`);
  
  const allPassed = Object.values(results).every(r => r === true);
  
  if (allPassed) {
    console.log('\n🎉 All database components are working correctly!');
  } else {
    console.log('\n⚠️  Some components are not yet set up. Please execute the SQL in the Supabase Dashboard.');
  }
  
  return results;
}

// Function to demonstrate table usage
async function demonstrateUsage() {
  console.log('\n🚀 Database Usage Examples:');
  console.log('============================');
  
  // Example: Get all clients
  try {
    const { data, error } = await supabase
      .from('clients')
      .select('*');
    
    if (!error && data) {
      console.log('✅ Get all clients:');
      console.log('   const { data } = await supabase.from("clients").select("*")');
      console.log(`   Result: ${data.length} clients found`);
    }
  } catch (error) {
    console.log('⚠️  Clients table not yet available');
  }
  
  // Example: Insert a new email record
  console.log('\n✅ Insert processed email:');
  console.log('   const { data } = await supabase.from("processed_emails").insert({');
  console.log('     client_id: "client-uuid",');
  console.log('     email_subject: "Invoice #12345",');
  console.log('     email_from: "client@company.com",');
  console.log('     email_body: "Invoice content...",');
  console.log('     processing_status: "completed",');
  console.log('     confidence_score: 95');
  console.log('   })');
  
  // Example: Query emails by status
  console.log('\n✅ Query emails by status:');
  console.log('   const { data } = await supabase');
  console.log('     .from("processed_emails")');
  console.log('     .select("*")');
  console.log('     .eq("processing_status", "pending")');
  console.log('     .order("created_at", { ascending: false })');
}

async function main() {
  const results = await verifyTables();
  await demonstrateUsage();
  
  if (Object.values(results).some(r => r === false)) {
    console.log('\n📋 Next Steps:');
    console.log('==============');
    console.log('1. Go to: https://supabase.com/dashboard/project/aezscqqitpruxopmzepb/sql');
    console.log('2. Execute the SQL from the previous script output');
    console.log('3. Run this verification script again: node scripts/verify-tables.js');
  }
}

main();