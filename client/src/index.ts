console.log('🚀 INDEX.TS LOADED - JavaScript is executing!');

import { App } from './app';

// Add immediate console log
console.log('🔧 INDEX.TS - About to set up DOMContentLoaded listener');

document.addEventListener('DOMContentLoaded', () => {
  console.log('🎯 INDEX.TS - DOMContentLoaded fired, creating App instance');
  console.log('🔍 INDEX.TS - DOM elements check:');
  console.log(`
    - Search form:
    ${!!document.querySelector('.search-form')}
`);
  console.log(`
    - Theme container:
    ${!!document.getElementById('theme-switch-container')}
`);
  console.log(`
    - Perf container:
    ${!!document.getElementById('performance-dashboard-container')}
`);

  try {
    console.log('🚀 INDEX.TS - About to create App...');
    const app = new App();
    console.log('🎉 INDEX.TS - App constructor completed');

    /** App has getPerformanceStats method available */
    (
      window as Window & { getPerformanceStats?: () => unknown }
    ).getPerformanceStats = () => app.getPerformanceStats();
    console.info('✅ INDEX.TS - App created successfully:', app);

    /** Mark as initialized to prevent backup */
    document.body.setAttribute('data-app-initialized', 'true');
    console.log('🏷️ INDEX.TS - Marked app as initialized');
  } catch (error) {
    console.error('❌ INDEX.TS - Failed to create App:', error);

    console.error(
      '❌ INDEX.TS - Error stack:',
      error instanceof Error ? error.stack : 'No stack'
    );
  }
});

/** Also add a backup without DOMContentLoaded */
console.log('🔄 INDEX.TS - Setting up backup initialization');

setTimeout(() => {
  if (!document.querySelector('[data-app-initialized]')) {
    console.log('🚨 INDEX.TS - Backup initialization triggered');
    try {
      const app = new App();

      document.body.setAttribute('data-app-initialized', 'true');

      console.log(`✅ INDEX.TS - Backup app created: ${app}`);
    } catch (error) {
      console.error(`❌ INDEX.TS - Backup initialization failed: ${error}`);
    }
  }
}, 2000);
