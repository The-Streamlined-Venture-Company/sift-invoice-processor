#!/usr/bin/env node

/**
 * Script to help migrate direct Supabase calls to repository pattern
 * Run: node scripts/migrate-to-repository.js [--analyze|--migrate] [--file=path]
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ANALYZE_MODE = process.argv.includes('--analyze');
const MIGRATE_MODE = process.argv.includes('--migrate');
const SPECIFIC_FILE = process.argv.find(arg => arg.startsWith('--file='))?.split('=')[1];

// Patterns to detect direct Supabase usage
const SUPABASE_PATTERNS = [
  {
    pattern: /supabase\s*\.\s*from\s*\(\s*['"`]clients['"`]\s*\)/g,
    table: 'clients',
    description: 'Direct clients table access'
  },
  {
    pattern: /supabase\s*\.\s*from\s*\(\s*['"`]emails['"`]\s*\)/g,
    table: 'emails',
    description: 'Direct emails table access'
  },
  {
    pattern: /supabase\s*\.\s*from\s*\(\s*['"`]invoices['"`]\s*\)/g,
    table: 'invoices',
    description: 'Direct invoices table access'
  },
  {
    pattern: /supabase\s*\.\s*from\s*\(\s*['"`]processing_logs['"`]\s*\)/g,
    table: 'processing_logs',
    description: 'Direct processing_logs table access'
  }
];

// Common migration patterns
const MIGRATION_SUGGESTIONS = {
  'clients': {
    '.select().eq(\'email\',': 'Use db.clients.findByEmail(email)',
    '.select().eq(\'id\',': 'Use db.clients.findById(id)',
    '.select().eq(\'api_key\',': 'Use db.clients.findByApiKey(apiKey)',
    '.insert(': 'Use db.clients.create(data)',
    '.update(': 'Use db.clients.update(id, data)',
    '.delete()': 'Use db.clients.delete(id)'
  },
  'emails': {
    '.select().eq(\'client_id\',': 'Use db.emails.findByClientId(clientId)',
    '.select().eq(\'thread_id\',': 'Use db.emails.findByThreadId(threadId)',
    '.insert(': 'Use db.emails.create(data)',
    '.update(': 'Use db.emails.update(id, data) or updateProcessingStatus()',
    '.select().eq(\'id\',': 'Use db.emails.findById(id)'
  },
  'invoices': {
    '.select().eq(\'email_id\',': 'Use db.invoices.findByEmailId(emailId)',
    '.insert(': 'Use db.invoices.create(data) or createMultiple()',
    '.update(': 'Use db.invoices.update(id, data) or markExported()',
    '.select().eq(\'exported_to_sheets\', false)': 'Use db.invoices.getUnexportedInvoices()'
  },
  'processing_logs': {
    '.select().eq(\'email_id\',': 'Use db.logs.findByEmailId(emailId)',
    '.insert(': 'Use db.logs.logEvent(emailId, eventType, details)',
    '.select().gte(\'timestamp\',': 'Use db.logs.getRecentLogs(hours)'
  }
};

const SKIP_PATTERNS = [
  'node_modules',
  'dist',
  'build',
  '.git',
  'coverage',
  'public',
  'venv',
  '.venv',
  '*.test.js',
  '*.test.ts',
  '*.spec.js',
  '*.spec.ts',
  'database.repository.ts',
  'migrate-to-repository.js'
];

function shouldSkipFile(filePath) {
  return SKIP_PATTERNS.some(pattern => {
    if (pattern.includes('*')) {
      const regex = new RegExp(pattern.replace('*', '.*'));
      return regex.test(filePath);
    }
    return filePath.includes(pattern);
  });
}

async function getJavaScriptFiles(dir) {
  const files = [];
  
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (shouldSkipFile(fullPath)) {
        continue;
      }
      
      if (entry.isDirectory()) {
        files.push(...await getJavaScriptFiles(fullPath));
      } else if (entry.isFile() && (
        entry.name.endsWith('.js') || 
        entry.name.endsWith('.ts') ||
        entry.name.endsWith('.jsx') ||
        entry.name.endsWith('.tsx')
      )) {
        files.push(fullPath);
      }
    }
  } catch (error) {
    console.error(`Error reading directory ${dir}:`, error.message);
  }
  
  return files;
}

async function analyzeFile(filePath) {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    const findings = [];
    
    // Check if file imports supabase
    if (!content.includes('supabase')) {
      return { filePath, findings: [], hasSupabase: false };
    }
    
    // Analyze each pattern
    for (const { pattern, table, description } of SUPABASE_PATTERNS) {
      const matches = content.match(pattern);
      if (matches) {
        // Find specific operations
        const operations = [];
        const lines = content.split('\n');
        
        lines.forEach((line, index) => {
          if (pattern.test(line)) {
            // Look at the next few lines for operations
            const context = lines.slice(index, Math.min(index + 5, lines.length)).join('\n');
            
            // Check for specific operations and suggest migrations
            for (const [operation, suggestion] of Object.entries(MIGRATION_SUGGESTIONS[table] || {})) {
              if (context.includes(operation)) {
                operations.push({
                  line: index + 1,
                  operation,
                  suggestion,
                  code: line.trim()
                });
              }
            }
          }
        });
        
        findings.push({
          table,
          description,
          count: matches.length,
          operations
        });
      }
    }
    
    return { filePath, findings, hasSupabase: true };
    
  } catch (error) {
    console.error(`Error analyzing ${filePath}:`, error.message);
    return { filePath, findings: [], error: error.message };
  }
}

function generateMigrationReport(results) {
  console.log('\n📊 Supabase Direct Access Analysis Report');
  console.log('=' .repeat(60));
  
  const filesWithSupabase = results.filter(r => r.hasSupabase);
  const filesWithFindings = results.filter(r => r.findings.length > 0);
  
  console.log(`\nTotal files scanned: ${results.length}`);
  console.log(`Files importing Supabase: ${filesWithSupabase.length}`);
  console.log(`Files with direct table access: ${filesWithFindings.length}`);
  
  // Summary by table
  const tableSummary = {};
  filesWithFindings.forEach(({ findings }) => {
    findings.forEach(({ table, count }) => {
      tableSummary[table] = (tableSummary[table] || 0) + count;
    });
  });
  
  if (Object.keys(tableSummary).length > 0) {
    console.log('\n📋 Direct Access by Table:');
    Object.entries(tableSummary).forEach(([table, count]) => {
      console.log(`  ${table}: ${count} occurrences`);
    });
  }
  
  // Detailed findings
  if (filesWithFindings.length > 0) {
    console.log('\n📝 Detailed Findings:');
    console.log('-'.repeat(60));
    
    filesWithFindings.forEach(({ filePath, findings }) => {
      const relativePath = path.relative(process.cwd(), filePath);
      console.log(`\n📄 ${relativePath}`);
      
      findings.forEach(({ table, count, operations }) => {
        console.log(`  Table: ${table} (${count} direct accesses)`);
        
        if (operations.length > 0) {
          console.log('  Suggested migrations:');
          operations.forEach(({ line, suggestion, code }) => {
            console.log(`    Line ${line}: ${suggestion}`);
            if (code.length < 80) {
              console.log(`      Code: ${code}`);
            }
          });
        }
      });
    });
  }
  
  // Migration steps
  console.log('\n🔧 Migration Steps:');
  console.log('-'.repeat(60));
  console.log('1. Add import: import { db } from \'../repositories/database.repository\';');
  console.log('2. Replace direct Supabase calls with repository methods');
  console.log('3. Remove unused Supabase imports');
  console.log('4. Test the migrated code thoroughly');
  
  console.log('\n💡 To generate a migration file for a specific file:');
  console.log('   node scripts/migrate-to-repository.js --migrate --file=<path>');
}

async function generateMigrationFile(filePath) {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    const analysis = await analyzeFile(filePath);
    
    if (!analysis.hasSupabase || analysis.findings.length === 0) {
      console.log(`No migrations needed for ${filePath}`);
      return;
    }
    
    // Generate migration instructions
    const migrationPath = filePath.replace(/\.(js|ts)$/, '.migration.md');
    let migrationContent = `# Migration Guide for ${path.basename(filePath)}\n\n`;
    migrationContent += `## Overview\n`;
    migrationContent += `This file has ${analysis.findings.reduce((sum, f) => sum + f.count, 0)} direct Supabase table accesses that should be migrated to the repository pattern.\n\n`;
    
    migrationContent += `## Required Changes\n\n`;
    migrationContent += `### 1. Add Repository Import\n`;
    migrationContent += `\`\`\`typescript\n`;
    migrationContent += `import { db } from '../repositories/database.repository';\n`;
    migrationContent += `\`\`\`\n\n`;
    
    migrationContent += `### 2. Replace Direct Supabase Calls\n\n`;
    
    analysis.findings.forEach(({ table, operations }) => {
      if (operations.length > 0) {
        migrationContent += `#### Table: ${table}\n\n`;
        operations.forEach(({ line, suggestion, code }) => {
          migrationContent += `**Line ${line}:**\n`;
          migrationContent += `- Current: \`${code}\`\n`;
          migrationContent += `- Change to: ${suggestion}\n\n`;
        });
      }
    });
    
    migrationContent += `### 3. Example Transformations\n\n`;
    
    // Add specific examples based on the table
    if (analysis.findings.some(f => f.table === 'clients')) {
      migrationContent += `#### Client Operations\n`;
      migrationContent += `\`\`\`typescript\n`;
      migrationContent += `// Before\n`;
      migrationContent += `const { data: client, error } = await supabase\n`;
      migrationContent += `  .from('clients')\n`;
      migrationContent += `  .select('*')\n`;
      migrationContent += `  .eq('email', email)\n`;
      migrationContent += `  .single();\n\n`;
      migrationContent += `// After\n`;
      migrationContent += `const client = await db.clients.findByEmail(email);\n`;
      migrationContent += `\`\`\`\n\n`;
    }
    
    if (analysis.findings.some(f => f.table === 'emails')) {
      migrationContent += `#### Email Operations\n`;
      migrationContent += `\`\`\`typescript\n`;
      migrationContent += `// Before\n`;
      migrationContent += `const { data, error } = await supabase\n`;
      migrationContent += `  .from('emails')\n`;
      migrationContent += `  .insert({ ...emailData })\n`;
      migrationContent += `  .select()\n`;
      migrationContent += `  .single();\n\n`;
      migrationContent += `// After\n`;
      migrationContent += `const email = await db.emails.create(emailData);\n`;
      migrationContent += `\`\`\`\n\n`;
    }
    
    migrationContent += `### 4. Testing\n\n`;
    migrationContent += `After migration, ensure to:\n`;
    migrationContent += `- Test all database operations\n`;
    migrationContent += `- Verify error handling\n`;
    migrationContent += `- Check that logging is working correctly\n`;
    migrationContent += `- Run existing tests to ensure no regressions\n`;
    
    await fs.writeFile(migrationPath, migrationContent);
    console.log(`✅ Migration guide generated: ${migrationPath}`);
    
  } catch (error) {
    console.error(`Error generating migration file:`, error.message);
  }
}

async function main() {
  console.log('🔍 Database Repository Migration Analyzer');
  
  if (!ANALYZE_MODE && !MIGRATE_MODE) {
    console.log('\nUsage:');
    console.log('  --analyze: Analyze codebase for direct Supabase usage');
    console.log('  --migrate --file=<path>: Generate migration guide for specific file');
    console.log('\nExample:');
    console.log('  node scripts/migrate-to-repository.js --analyze');
    console.log('  node scripts/migrate-to-repository.js --migrate --file=src/api/emails.js');
    return;
  }
  
  if (MIGRATE_MODE && SPECIFIC_FILE) {
    await generateMigrationFile(path.resolve(SPECIFIC_FILE));
    return;
  }
  
  if (ANALYZE_MODE) {
    // Get files to analyze
    const srcDir = path.join(__dirname, '..', 'src');
    console.log(`\nScanning ${srcDir} for direct Supabase usage...`);
    
    const files = await getJavaScriptFiles(srcDir);
    console.log(`Found ${files.length} JavaScript/TypeScript files\n`);
    
    // Analyze each file
    const results = [];
    for (const file of files) {
      const result = await analyzeFile(file);
      results.push(result);
      
      if (result.findings.length > 0) {
        const relativePath = path.relative(process.cwd(), file);
        console.log(`📌 Found direct access in: ${relativePath}`);
      }
    }
    
    // Generate report
    generateMigrationReport(results);
  }
}

// Run analyzer
main().catch(error => {
  console.error('Analysis failed:', error);
  process.exit(1);
});