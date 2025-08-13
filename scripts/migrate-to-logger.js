#!/usr/bin/env node

/**
 * Script to migrate console.* statements to the new logger
 * Run: node scripts/migrate-to-logger.js [--dry-run] [--file=path]
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DRY_RUN = process.argv.includes('--dry-run');
const SPECIFIC_FILE = process.argv.find(arg => arg.startsWith('--file='))?.split('=')[1];

// Patterns to replace
const REPLACEMENTS = [
  // console.log with context object
  {
    pattern: /console\.log\(([^,]+),\s*({[^}]+})\)/g,
    replacement: "logger.info($1, $2)"
  },
  // console.log with simple string
  {
    pattern: /console\.log\((['"`][^'"`]+['"`])\)/g,
    replacement: "logger.info($1)"
  },
  // console.log with template literal
  {
    pattern: /console\.log\((`[^`]+`)\)/g,
    replacement: "logger.info($1)"
  },
  // console.error with Error object
  {
    pattern: /console\.error\((['"`][^'"`]+['"`]),\s*(error|err|e)\)/g,
    replacement: "logger.error($1, $2)"
  },
  // console.error with simple string
  {
    pattern: /console\.error\((['"`][^'"`]+['"`])\)/g,
    replacement: "logger.error($1)"
  },
  // console.warn
  {
    pattern: /console\.warn\(([^)]+)\)/g,
    replacement: "logger.warn($1)"
  },
  // console.info
  {
    pattern: /console\.info\(([^)]+)\)/g,
    replacement: "logger.info($1)"
  },
  // console.debug
  {
    pattern: /console\.debug\(([^)]+)\)/g,
    replacement: "logger.debug($1)"
  }
];

// Files/directories to skip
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
  'jest.setup.js',
  'logger.ts',
  'logger.js',
  'migrate-to-logger.js'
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

async function migrateFile(filePath) {
  try {
    let content = await fs.readFile(filePath, 'utf-8');
    const originalContent = content;
    
    // Check if file has console statements
    if (!content.includes('console.')) {
      return { filePath, changes: 0, skipped: true };
    }
    
    // Track changes
    let changes = 0;
    
    // Apply replacements
    for (const { pattern, replacement } of REPLACEMENTS) {
      const matches = content.match(pattern);
      if (matches) {
        changes += matches.length;
        content = content.replace(pattern, replacement);
      }
    }
    
    // Add logger import if changes were made and it's not already imported
    if (changes > 0 && !content.includes('logger')) {
      const importStatement = filePath.endsWith('.ts') || filePath.endsWith('.tsx')
        ? "import { logger } from '../services/logger';\n"
        : "import { logger } from '../services/logger.js';\n";
      
      // Add import after other imports or at the beginning
      if (content.includes('import ')) {
        const lastImportIndex = content.lastIndexOf('import ');
        const endOfLine = content.indexOf('\n', lastImportIndex);
        content = content.slice(0, endOfLine + 1) + importStatement + content.slice(endOfLine + 1);
      } else {
        content = importStatement + '\n' + content;
      }
    }
    
    // Write file if not dry run
    if (changes > 0) {
      if (!DRY_RUN) {
        await fs.writeFile(filePath, content, 'utf-8');
      }
      
      // Show diff in dry run
      if (DRY_RUN) {
        console.log(`\n📄 ${filePath} (${changes} changes)`);
        console.log('---');
        // Show first few replacements as examples
        const lines = content.split('\n');
        const origLines = originalContent.split('\n');
        for (let i = 0; i < Math.min(5, lines.length); i++) {
          if (lines[i] !== origLines[i] && origLines[i].includes('console.')) {
            console.log(`- ${origLines[i].trim()}`);
            console.log(`+ ${lines[i].trim()}`);
          }
        }
      }
    }
    
    return { filePath, changes, skipped: false };
    
  } catch (error) {
    console.error(`Error processing ${filePath}:`, error.message);
    return { filePath, changes: 0, error: error.message };
  }
}

async function main() {
  console.log('🔄 Logger Migration Script');
  console.log(DRY_RUN ? '🧪 DRY RUN MODE - No files will be modified' : '✏️  WRITE MODE - Files will be modified');
  console.log('');
  
  // Get files to process
  let files;
  if (SPECIFIC_FILE) {
    files = [path.resolve(SPECIFIC_FILE)];
    console.log(`Processing specific file: ${SPECIFIC_FILE}`);
  } else {
    const srcDir = path.join(__dirname, '..', 'src');
    const serverFile = path.join(__dirname, '..', 'server.js');
    
    console.log('Scanning for JavaScript/TypeScript files...');
    files = await getJavaScriptFiles(srcDir);
    
    // Add server.js
    if (await fs.access(serverFile).then(() => true).catch(() => false)) {
      files.push(serverFile);
    }
    
    // Add scripts directory
    const scriptsDir = path.join(__dirname, '..');
    const scriptFiles = await getJavaScriptFiles(scriptsDir);
    files.push(...scriptFiles.filter(f => !f.includes('archive')));
  }
  
  console.log(`Found ${files.length} files to process\n`);
  
  // Process files
  const results = [];
  for (const file of files) {
    const result = await migrateFile(file);
    results.push(result);
    
    if (!result.skipped && result.changes > 0) {
      const relativePath = path.relative(process.cwd(), file);
      console.log(`${DRY_RUN ? '📝' : '✅'} ${relativePath}: ${result.changes} replacements`);
    }
  }
  
  // Summary
  console.log('\n📊 Migration Summary:');
  const modified = results.filter(r => r.changes > 0);
  const skipped = results.filter(r => r.skipped);
  const errors = results.filter(r => r.error);
  
  console.log(`  Total files scanned: ${results.length}`);
  console.log(`  Files with changes: ${modified.length}`);
  console.log(`  Files skipped (no console): ${skipped.length}`);
  console.log(`  Files with errors: ${errors.length}`);
  console.log(`  Total replacements: ${modified.reduce((sum, r) => sum + r.changes, 0)}`);
  
  if (errors.length > 0) {
    console.log('\n❌ Errors:');
    errors.forEach(({ filePath, error }) => {
      console.log(`  ${path.relative(process.cwd(), filePath)}: ${error}`);
    });
  }
  
  if (DRY_RUN && modified.length > 0) {
    console.log('\n💡 To apply these changes, run without --dry-run:');
    console.log('   node scripts/migrate-to-logger.js');
  }
}

// Run migration
main().catch(error => {
  console.error('Migration failed:', error);
  process.exit(1);
});