/**
 * Development build script with debugging enabled
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('🚀 Starting DEVELOPMENT build with debugging enabled...\n');

try {
  /** Clean dist */
  console.log('🧹 Cleaning dist...');
  execSync('rm -rf dist/', { stdio: 'inherit' });

  /** Create dist directory */
  if (!fs.existsSync('dist')) {
    fs.mkdirSync('dist', { recursive: true });
  }

  /** Build SCSS */
  console.log('🎨 Building styles...');
  execSync('cd scss && pnpm run build', { stdio: 'inherit' });

  /** Build TypeScript in DEVELOPMENT mode (preserves console.log) */
  console.log('📦 Building JavaScript in DEVELOPMENT mode...');
  execSync(
    'cd webpack && NODE_ENV=development pnpm exec webpack --config webpack.config.ts --mode=development',
    { stdio: 'inherit' }
  );

  /** Copy HTML */
  console.log('📄 Copying HTML...');
  fs.copyFileSync('index.html', 'dist/index.html');

  /** Verify files */
  const requiredFiles = ['index.html', 'index.css', 'main.js', 'runtime.js'];
  const missingFiles = requiredFiles.filter(
    file => !fs.existsSync(path.join('dist', file))
  );

  if (missingFiles.length > 0) {
    throw new Error(`Missing files: ${missingFiles.join(', ')}`);
  }

  console.log('✅ Development build completed successfully!');
  console.log('🔧 Console logs and debugging are ENABLED');
  console.log('📁 Files built to: dist/');

  /** List built files */
  const files = fs.readdirSync('dist');
  console.log('\n📋 Built files:');

  files.forEach(file => {
    const stats = fs.statSync(path.join('dist', file));

    console.log(`  - ${file} (${(stats.size / 1024).toFixed(1)}KB)`);
  });
} catch (error) {
  console.error('\n❌ Development build failed:', error.message);

  process.exit(1);
}
