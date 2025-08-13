import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

logger.info('🔍 Verifying Sift Database Tables');
console.log('📍 Project URL:', supabaseUrl);

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function verifyTables() {
  logger.info('\n🔍 Testing database tables...');
  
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
      logger.info(`❌ clients table: ${error.message}`);
      results.clients = false;
    } else {
      logger.info(`✅ clients table: Exists and accessible`);
      logger.info(`   📊 Records found: ${data.length}`);
      results.clients = true;
      
      if (data.length > 0) {
        const testClient = data.find(c => c.email === 'test@example.com');
        if (testClient) {
          logger.info(`   ✅ Test client found:`);
          logger.info(`      📧 Email: ${testClient.email}`);
          logger.info(`      🏢 Company: ${testClient.company_name}`);
          logger.info(`      📬 AgentMail inbox: ${testClient.agentmail_inbox}`);
          logger.info(`      ⚙️  Settings: ${JSON.stringify(testClient.settings)}`);
          logger.info(`      📅 Created: ${testClient.created_at}`);
          results.test_client = true;
        } else {
          logger.info(`   ⚠️  Test client not found`);
          results.test_client = false;
        }
      }
    }
  } catch (error) {
    logger.info(`❌ clients table error: ${error.message}`);
    results.clients = false;
  }
  
  // Test processed_emails table
  try {
    const { data, error } = await supabase
      .from('processed_emails')
      .select('*')
      .limit(5);
    
    if (error) {
      logger.info(`❌ processed_emails table: ${error.message}`);
      results.processed_emails = false;
    } else {
      logger.info(`✅ processed_emails table: Exists and accessible`);
      logger.info(`   📊 Records found: ${data.length}`);
      results.processed_emails = true;
    }
  } catch (error) {
    logger.info(`❌ processed_emails table error: ${error.message}`);
    results.processed_emails = false;
  }
  
  // Test exec_sql function
  try {
    const { data, error } = await supabase.rpc('exec_sql', {
      sql_text: 'SELECT current_timestamp as test_time'
    });
    
    if (error) {
      logger.info(`❌ exec_sql function: ${error.message}`);
      results.exec_function = false;
    } else {
      logger.info(`✅ exec_sql function: Available`);
      results.exec_function = true;
    }
  } catch (error) {
    logger.info(`❌ exec_sql function error: ${error.message}`);
    results.exec_function = false;
  }
  
  // Summary
  logger.info('\n📋 Verification Summary:');
  logger.info('========================');
  logger.info(`clients table:        ${results.clients ? '✅ PASS' : '❌ FAIL'}`);
  logger.info(`processed_emails table: ${results.processed_emails ? '✅ PASS' : '❌ FAIL'}`);
  logger.info(`test client data:     ${results.test_client ? '✅ PASS' : '❌ FAIL'}`);
  logger.info(`exec_sql function:    ${results.exec_function ? '✅ PASS' : '❌ FAIL'}`);
  
  const allPassed = Object.values(results).every(r => r === true);
  
  if (allPassed) {
    logger.info('\n🎉 All database components are working correctly!');
  } else {
    logger.info('\n⚠️  Some components are not yet set up. Please execute the SQL in the Supabase Dashboard.');
  }
  
  return results;
}

// Function to demonstrate table usage
async function demonstrateUsage() {
  logger.info('\n🚀 Database Usage Examples:');
  logger.info('============================');
  
  // Example: Get all clients
  try {
    const { data, error } = await supabase
      .from('clients')
      .select('*');
    
    if (!error && data) {
      logger.info('✅ Get all clients:');
      console.log('   const { data } = await supabase.from("clients").select("*")');
      logger.info(`   Result: ${data.length} clients found`);
    }
  } catch (error) {
    logger.info('⚠️  Clients table not yet available');
  }
  
  // Example: Insert a new email record
  logger.info('\n✅ Insert processed email:');
  console.log('   const { data } = await supabase.from("processed_emails").insert({');
  console.log('     client_id: "client-uuid",');
  console.log('     email_subject: "Invoice #12345",');
  console.log('     email_from: "client@company.com",');
  console.log('     email_body: "Invoice content...",');
  console.log('     processing_status: "completed",');
  logger.info('     confidence_score: 95');
  logger.info('   })');
  
  // Example: Query emails by status
  logger.info('\n✅ Query emails by status:');
  logger.info('   const { data } = await supabase');
  console.log('     .from("processed_emails")');
  console.log('     .select("*")');
  console.log('     .eq("processing_status", "pending")');
  logger.info('     .order("created_at", { ascending: false })');
}

async function main() {
  const results = await verifyTables();
  await demonstrateUsage();
  
  if (Object.values(results).some(r => r === false)) {
    logger.info('\n📋 Next Steps:');
    logger.info('==============');
    logger.info('1. Go to: https://supabase.com/dashboard/project/aezscqqitpruxopmzepb/sql');
    logger.info('2. Execute the SQL from the previous script output');
    logger.info('3. Run this verification script again: node scripts/verify-tables.js');
  }
}

main();