/**
 * @fileoverview Advanced performance optimization utilities
 *
 * This module provides performance optimization tools including:
 * - Resource loading optimization
 * - Image lazy loading and optimization
 * - Critical resource prioritization
 * - Memory management
 * - Bundle optimization hints
 */

/** Resource loading priority levels */
export enum ResourcePriority {
  LOW = 'low',
  HIGH = 'high',
  AUTO = 'auto'
}

/** Image optimization configuration */
export type ImageOptimizationConfig = {
  /** Enable lazy loading */
  lazyLoading: boolean;
  /** Enable WebP format detection */
  webpSupport: boolean;
  /** Enable AVIF format detection */
  avifSupport: boolean;
  /** Intersection observer root margin */
  rootMargin: string;
  /** Quality threshold for compression */
  quality: number;
}

/** Performance optimization configuration */
export type PerformanceConfig = {
  /** Enable resource hints */
  resourceHints: boolean;
  /** Enable image optimization */
  imageOptimization: ImageOptimizationConfig;
  /** Enable memory management */
  memoryManagement: boolean;
  /** Enable critical resource prioritization */
  criticalResourcePriority: boolean;
  /** Enable service worker for caching */
  serviceWorker: boolean;
}

/**
 * Performance optimizer for production environments
 */
export class PerformanceOptimizer {
  private readonly config: PerformanceConfig;
  private intersectionObserver?: IntersectionObserver;
  private memoryCleanupInterval?: number;
  private resourceObserver?: PerformanceObserver;

  constructor(config: Partial<PerformanceConfig> = {}) {
    this.config = {
      resourceHints: true,
      imageOptimization: {
        lazyLoading: true,
        webpSupport: true,
        avifSupport: true,
        rootMargin: '50px',
        quality: 85
      },
      memoryManagement: true,
      criticalResourcePriority: true,
      serviceWorker: true,
      ...config
    };

    this.initialize();
  }

  /**
   * Initializes performance optimizations
   */
  private initialize(): void {
    if (this.config.resourceHints) {
      this.setupResourceHints();
    }

    if (this.config.imageOptimization.lazyLoading) {
      this.setupImageLazyLoading();
    }

    if (this.config.memoryManagement) {
      this.setupMemoryManagement();
    }

    if (this.config.criticalResourcePriority) {
      this.setupCriticalResourcePriority();
    }

    if (this.config.serviceWorker) {
      this.setupServiceWorker();
    }

    this.setupResourceMonitoring();
  }

  /**
   * Sets up resource hints for better loading performance
   */
  private setupResourceHints(): void {
    // DNS prefetch for external domains
    const externalDomains = ['fonts.googleapis.com', 'fonts.gstatic.com'];
    externalDomains.forEach(domain => {
      this.addResourceHint('dns-prefetch', `//${domain}`);
    });

    // Preconnect to critical external resources
    this.addResourceHint('preconnect', '//fonts.googleapis.com');
    this.addResourceHint('preconnect', '//fonts.gstatic.com', true); // crossorigin
  }

  /**
   * Adds a resource hint to the document head
   */
  private addResourceHint(
    rel: string,
    href: string,
    crossorigin: boolean = false
  ): void {
    const link = document.createElement('link');
    link.rel = rel;
    link.href = href;

    if (crossorigin) {
      link.crossOrigin = 'anonymous';
    }

    document.head.appendChild(link);
  }

  /**
   * Sets up image lazy loading with format optimization
   */
  private setupImageLazyLoading(): void {
    if (!('IntersectionObserver' in window)) {
      // Fallback for browsers without IntersectionObserver
      this.loadAllImages();
      return;
    }

    this.intersectionObserver = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const img = entry.target as HTMLImageElement;
            this.loadImage(img);
            this.intersectionObserver?.unobserve(img);
          }
        });
      },
      {
        rootMargin: this.config.imageOptimization.rootMargin,
        threshold: 0.1
      }
    );

    // Observe all images with data-src attribute
    this.observeLazyImages();
  }

  /**
   * Observes lazy images for intersection
   */
  private observeLazyImages(): void {
    const lazyImages = document.querySelectorAll('img[data-src]');
    lazyImages.forEach(img => {
      this.intersectionObserver?.observe(img);
    });
  }

  /**
   * Loads an image with format optimization
   */
  private loadImage(img: HTMLImageElement): void {
    const source = img.dataset.src;
    if (!source) return;

    // Check for modern format support
    const optimizedSource = this.getOptimizedImageSrc(source);

    img.addEventListener('load', () => {
      img.classList.add('loaded');
    });

    img.addEventListener('error', () => {
      // Fallback to original format
      if (img.src !== source) {
        img.src = source;
      }
    });

    img.src = optimizedSource;
    img.removeAttribute('data-src');
  }

  /**
   * Gets optimized image source based on format support
   */
  private getOptimizedImageSrc(source: string): string {
    // Check for AVIF support
    if (this.config.imageOptimization.avifSupport && this.supportsAVIF()) {
      return source.replace(/\.(jpg|jpeg|png)$/i, '.avif');
    }

    // Check for WebP support
    if (this.config.imageOptimization.webpSupport && this.supportsWebP()) {
      return source.replace(/\.(jpg|jpeg|png)$/i, '.webp');
    }

    return source;
  }

  /**
   * Checks if browser supports WebP format
   */
  private supportsWebP(): boolean {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL('image/webp').startsWith('data:image/webp');
  }

  /**
   * Checks if browser supports AVIF format
   */
  private supportsAVIF(): boolean {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL('image/avif').startsWith('data:image/avif');
  }

  /**
   * Loads all images immediately (fallback)
   */
  private loadAllImages(): void {
    const lazyImages = document.querySelectorAll('img[data-src]');
    lazyImages.forEach(img => {
      const imgElement = img as HTMLImageElement;
      if (imgElement.dataset.src) {
        imgElement.src = imgElement.dataset.src;
        imgElement.removeAttribute('data-src');
      }
    });
  }

  /**
   * Sets up memory management and cleanup
   */
  private setupMemoryManagement(): void {
    // Cleanup interval for memory optimization
    this.memoryCleanupInterval = window.setInterval(() => {
      this.performMemoryCleanup();
    }, 60000); // Every minute

    // Listen for memory pressure events
    if ('memory' in performance) {
      this.monitorMemoryUsage();
    }

    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
      this.performMemoryCleanup();
    });
  }

  /**
   * Performs memory cleanup operations
   */
  private performMemoryCleanup(): void {
    // Clear unused images from memory
    this.cleanupUnusedImages();

    // Force garbage collection if available (development only)
    if (process.env.NODE_ENV === 'development' && 'gc' in window) {
      (window as Window & { gc?: () => void }).gc?.();
    }
  }

  /**
   * Cleans up images that are no longer visible
   */
  private cleanupUnusedImages(): void {
    const images = document.querySelectorAll('img');
    images.forEach(img => {
      const rect = img.getBoundingClientRect();
      const isVisible = rect.top < window.innerHeight && rect.bottom > 0;

      if (!isVisible && img.src && !img.src.startsWith('data:')) {
        // Create a small placeholder to maintain layout
        const placeholder = document.createElement('div');
        placeholder.style.width = img.width + 'px';
        placeholder.style.height = img.height + 'px';
        placeholder.style.backgroundColor = '#f0f0f0';
        placeholder.dataset.originalSrc = img.src;

        img.parentNode?.replaceChild(placeholder, img);
      }
    });
  }

  /**
   * Monitors memory usage and takes action when needed
   */
  private monitorMemoryUsage(): void {
    const checkMemory = () => {
      const memory = (
        performance as Performance & {
          memory?: {
            usedJSHeapSize: number;
            totalJSHeapSize: number;
            jsHeapSizeLimit: number;
          };
        }
      ).memory;
      if (memory) {
        const usedPercent =
          (memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100;

        if (usedPercent > 80) {
          console.warn(
            'High memory usage detected:',
            usedPercent.toFixed(2) + '%'
          );
          this.performMemoryCleanup();
        }
      }
    };

    setInterval(checkMemory, 10000); // Check every 10 seconds
  }

  /**
   * Sets up critical resource prioritization
   */
  private setupCriticalResourcePriority(): void {
    // Prioritize critical CSS
    const criticalStyles = document.querySelectorAll(
      'style, link[rel="stylesheet"]'
    );
    criticalStyles.forEach(style => {
      if (style instanceof HTMLLinkElement) {
        style.fetchPriority = 'high';
      }
    });

    // Prioritize critical scripts
    const criticalScripts = document.querySelectorAll('script[src]');
    criticalScripts.forEach(script => {
      const scriptElement = script as HTMLScriptElement;
      if (
        scriptElement.src.includes('index.js') ||
        scriptElement.src.includes('main.js')
      ) {
        scriptElement.fetchPriority = 'high';
      }
    });
  }

  /**
   * Sets up service worker for caching
   */
  private setupServiceWorker(): void {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then(registration => {
            console.log('ServiceWorker registered:', registration);

            // Check for updates
            registration.addEventListener('updatefound', () => {
              const newWorker = registration.installing;
              if (newWorker) {
                newWorker.addEventListener('statechange', () => {
                  if (
                    newWorker.state === 'installed' &&
                    navigator.serviceWorker.controller
                  ) {
                    // New content available
                    this.notifyUpdate();
                  }
                });
              }
            });
          })
          .catch(error => {
            console.log('ServiceWorker registration failed:', error);
          });
      });
    }
  }

  /**
   * Notifies user about available updates
   */
  private notifyUpdate(): void {
    // You can customize this notification
    if (confirm('New version available! Reload to update?')) {
      window.location.reload();
    }
  }

  /**
   * Sets up resource monitoring
   */
  private setupResourceMonitoring(): void {
    if ('PerformanceObserver' in window) {
      this.resourceObserver = new PerformanceObserver(list => {
        const entries = list.getEntries();
        entries.forEach(entry => {
          if (entry.entryType === 'resource') {
            const resource = entry as PerformanceResourceTiming;

            // Log slow resources
            if (resource.duration > 1000) {
              console.warn('Slow resource detected:', {
                name: resource.name,
                duration: resource.duration,
                type: resource.initiatorType
              });
            }
          }
        });
      });

      this.resourceObserver.observe({ entryTypes: ['resource'] });
    }
  }

  /**
   * Preloads critical resources
   */
  public preloadResource(
    href: string,
    as: string,
    priority: ResourcePriority = ResourcePriority.AUTO
  ): void {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.href = href;
    link.as = as;
    link.fetchPriority = priority;

    document.head.appendChild(link);
  }

  /**
   * Prefetches resources for future navigation
   */
  public prefetchResource(href: string): void {
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = href;

    document.head.appendChild(link);
  }

  /**
   * Optimizes font loading
   */
  public optimizeFontLoading(): void {
    // Add font-display: swap to all font faces
    const style = document.createElement('style');
    style.textContent = `
      @font-face {
        font-display: swap;
      }
    `;
    document.head.appendChild(style);

    // Preload critical fonts
    const criticalFonts = [
      '/fonts/inter-var.woff2',
      '/fonts/inter-var-italic.woff2'
    ];

    criticalFonts.forEach(font => {
      this.preloadResource(font, 'font', ResourcePriority.HIGH);
    });
  }

  /**
   * Gets performance metrics
   */
  public getPerformanceMetrics(): Record<string, number> {
    const navigation = performance.getEntriesByType(
      'navigation'
    )[0] as PerformanceNavigationTiming;
    const paint = performance.getEntriesByType('paint');

    const metrics: Record<string, number> = {};

    if (navigation) {
      metrics.ttfb = navigation.responseStart - navigation.fetchStart;
      metrics.domContentLoaded =
        navigation.domContentLoadedEventEnd - navigation.fetchStart;
      metrics.loadComplete = navigation.loadEventEnd - navigation.fetchStart;
    }

    paint.forEach(entry => {
      if (entry.name === 'first-contentful-paint') {
        metrics.fcp = entry.startTime;
      }
      if (entry.name === 'largest-contentful-paint') {
        metrics.lcp = entry.startTime;
      }
    });

    return metrics;
  }

  /**
   * Destroys the optimizer and cleans up resources
   */
  public destroy(): void {
    this.intersectionObserver?.disconnect();
    this.resourceObserver?.disconnect();

    if (this.memoryCleanupInterval) {
      clearInterval(this.memoryCleanupInterval);
    }
  }
}

// Global performance optimizer instance
let globalOptimizer: PerformanceOptimizer | null = null;

/**
 * Initializes global performance optimizer
 */
export function initializePerformanceOptimizer(
  config?: Partial<PerformanceConfig>
): PerformanceOptimizer {
  if (globalOptimizer) {
    globalOptimizer.destroy();
  }

  globalOptimizer = new PerformanceOptimizer(config);
  return globalOptimizer;
}

/**
 * Gets the global performance optimizer instance
 */
export function getPerformanceOptimizer(): PerformanceOptimizer | null {
  return globalOptimizer;
}

// Auto-initialize in production
if (process.env.NODE_ENV === 'production') {
  initializePerformanceOptimizer();
}
