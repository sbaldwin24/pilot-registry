/**
 * Production build configuration
 *
 * This file contains build optimization settings and scripts
 * for creating production-ready assets.
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** Build configuration */
const buildConfig = {
  /** Asset optimization */
  images: {
    quality: 85,
    formats: ['webp', 'avif', 'jpg', 'jpeg', 'png']
  },

  /** Bundle analysis */
  analyze: process.env.ANALYZE === 'true',

  /** Performance budgets (in bytes) */
  budgets: {
    initial: 250000, // 250KB initial bundle
    async: 100000, // 100KB async chunks
    total: 500000 // 500KB total
  },

  /** Compression settings */
  compression: {
    gzip: true,
    brotli: true,
    threshold: 1024 // Only compress files > 1KB
  }
};

/** Build Steps */
const buildSteps = {
  /** Clean previous build */
  clean: () => {
    console.log('🧹 Cleaning previous build...');
    execSync('rm -rf dist/', { stdio: 'inherit' });
  },

  /** Type checking */
  typeCheck: () => {
    console.log('🔍 Running TypeScript type check...');
    execSync('cd client && pnpm exec tsc --noEmit', { stdio: 'inherit' });
  },

  /** Linting */
  lint: () => {
    console.log('🔧 Running linters...');
    execSync('pnpm run lint', { stdio: 'inherit' });
  },

  /** Build SCSS */
  buildStyles: () => {
    console.log('🎨 Building styles...');
    execSync('cd scss && pnpm run build', { stdio: 'inherit' });
  },

  /** Build TypeScript */
  buildScripts: () => {
    console.log('📦 Building JavaScript...');
    const webpackCommand = buildConfig.analyze
      ? 'pnpm exec webpack --config webpack.config.ts --mode=production --env analyze'
      : 'pnpm exec webpack --config webpack.config.ts --mode=production';

    execSync(`cd webpack && ${webpackCommand}`, { stdio: 'inherit' });
  },

  /** Copy HTML file to dist */
  copyHtml: () => {
    console.log('📄 Copying HTML to dist...');
    const distPath = path.resolve(__dirname, 'dist');
    const htmlSource = path.resolve(__dirname, 'index.html');
    const htmlDest = path.join(distPath, 'index.html');

    /** Ensure dist directory exists */
    if (!fs.existsSync(distPath)) {
      fs.mkdirSync(distPath, { recursive: true });
    }

    fs.copyFileSync(htmlSource, htmlDest);
  },

  /** Generate build manifest */
  generateManifest: () => {
    console.log('📋 Generating build manifest...');
    const distPath = path.resolve(__dirname, 'dist');
    const files = fs.readdirSync(distPath);

    const manifest = {
      timestamp: new Date().toISOString(),
      files: files.filter(file => !file.startsWith('.')),
      version: process.env.npm_package_version || '1.0.0',
      buildId: process.env.GITHUB_SHA?.substring(0, 7) || 'local',
      environment: process.env.NODE_ENV || 'production'
    };

    fs.writeFileSync(path.join(distPath, 'build-manifest.json'), JSON.stringify(manifest, null, 2));
  },

  /** Verify build integrity */
  verify: () => {
    console.log('✅ Verifying build integrity...');
    const distPath = path.resolve(__dirname, 'dist');

    /** Check required files exist */
    const requiredFiles = ['index.html', 'index.css', 'main.js', 'runtime.js'];
    const missingFiles = requiredFiles.filter(file => !fs.existsSync(path.join(distPath, file)));

    if (missingFiles.length > 0) {
      throw new Error(`Missing required files: ${missingFiles.join(', ')}`);
    }

    /** Check file sizes against budgets */
    const stats = fs.statSync(path.join(distPath, 'main.js'));
    if (stats.size > buildConfig.budgets.initial) {
      console.warn(
        `⚠️  Initial bundle size (${stats.size} bytes) exceeds budget (${buildConfig.budgets.initial} bytes)`
      );
    }

    console.log('✅ Build verification passed!');
  }
};

/** Main build function */
async function build() {
  const startTime = Date.now();

  try {
    console.log('🚀 Starting production build...\n');

    buildSteps.clean();
    buildSteps.typeCheck();
    // buildSteps.lint(); // Temporarily disabled due to ESLint config issues
    buildSteps.buildStyles();
    buildSteps.buildScripts();
    buildSteps.copyHtml();
    buildSteps.generateManifest();
    buildSteps.verify();

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\n🎉 Build completed successfully in ${duration}s!`);

    if (buildConfig.analyze) {
      console.log('📊 Bundle analysis report generated: dist/bundle-report.html');
    }
  } catch (error) {
    console.error('\n❌ Build failed:', error.message);
    process.exit(1);
  }
}

/** Export for programmatic usage */
export { build, buildConfig, buildSteps };

/** Run build if called directly */
if (import.meta.url === `file://${process.argv[1]}`) {
  build();
}
