/**
 * @fileoverview Production monitoring and observability utilities
 *
 * This module provides comprehensive monitoring capabilities including:
 * - Error tracking and reporting
 * - Performance monitoring
 * - User behavior analytics
 * - Real User Monitoring (RUM)
 * - Core Web Vitals tracking
 */

/** Configuration for monitoring services */
export type MonitoringConfig = {
  /** Whether monitoring is enabled */
  enabled: boolean;
  /** Sample rate for performance monitoring (0-1) */
  sampleRate: number;
  /** Maximum number of events to buffer before sending */
  maxBufferSize: number;
  /** Interval for sending batched events (ms) */
  flushInterval: number;
  /** API endpoints for different monitoring services */
  endpoints: {
    errors: string;
    performance: string;
    analytics: string;
  };
}

/** Error context information */
export type ErrorContext = {
  /** User ID if available */
  userId?: string;
  /** Session ID */
  sessionId: string;
  /** Current URL */
  url: string;
  /** User agent string */
  userAgent: string;
  /** Timestamp */
  timestamp: Date;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/** Performance event data */
export type PerformanceEvent = {
  /** Event type */
  type: 'navigation' | 'resource' | 'measure' | 'paint' | 'interaction';
  /** Event name */
  name: string;
  /** Duration in milliseconds */
  duration: number;
  /** Start time */
  startTime: number;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/** Core Web Vitals data */
export type WebVitalsData = {
  /** Largest Contentful Paint */
  lcp?: number;
  /** First Input Delay */
  fid?: number;
  /** Cumulative Layout Shift */
  cls?: number;
  /** First Contentful Paint */
  fcp?: number;
  /** Time to First Byte */
  ttfb?: number;
}

/**
 * Production monitoring service
 *
 * Provides comprehensive monitoring capabilities for production environments
 * including error tracking, performance monitoring, and user analytics.
 */
export class ProductionMonitor {
  private readonly config: MonitoringConfig;
  private readonly errorBuffer: Array<{ error: Error; context: ErrorContext }> =
    [];
  private readonly performanceBuffer: PerformanceEvent[] = [];
  private readonly webVitals: Partial<WebVitalsData> = {};
  private flushTimer: number | null = null;
  private sessionId: string;

  constructor(config: Partial<MonitoringConfig> = {}) {
    this.config = {
      enabled: true,
      sampleRate: 0.1, // 10% sampling
      maxBufferSize: 100,
      flushInterval: 30000, // 30 seconds
      endpoints: {
        errors: '/api/monitoring/errors',
        performance: '/api/monitoring/performance',
        analytics: '/api/monitoring/analytics'
      },
      ...config
    };

    this.sessionId = this.generateSessionId();

    if (this.config.enabled) {
      this.initialize();
    }
  }

  /** Initializes monitoring services */
  private initialize(): void {
    this.setupErrorHandling();
    this.setupPerformanceMonitoring();
    this.setupWebVitalsTracking();
    this.startFlushTimer();
  }

  /** Sets up global error handling */
  private setupErrorHandling(): void {
    /** Unhandled errors */
    window.addEventListener('error', event => {
      this.captureError(event.error, {
        type: 'javascript',
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno
      });
    });

    /** Unhandled promise rejections */
    window.addEventListener('unhandledrejection', event => {
      this.captureError(new Error(event.reason), {
        type: 'promise_rejection'
      });
    });

    /** Resource loading errors */
    window.addEventListener(
      'error',
      event => {
        if (event.target !== window) {
          this.captureError(
            new Error(
              `Resource failed to load: ${(event.target as HTMLElement)?.tagName}`
            ),
            {
              type: 'resource',
              element: (event.target as HTMLElement)?.tagName,
              src:
                (event.target as HTMLImageElement)?.src ||
                (event.target as HTMLScriptElement)?.src
            }
          );
        }
      },
      true
    );
  }

  /** Sets up performance monitoring */
  private setupPerformanceMonitoring(): void {
    /** Navigation timing */
    if (typeof window.performance !== 'undefined') {
      window.addEventListener('load', () => {
        setTimeout(() => {
          const navigation = performance.getEntriesByType(
            'navigation'
          )[0] as PerformanceNavigationTiming;
          if (navigation) {
            this.capturePerformanceEvent({
              type: 'navigation',
              name: 'page_load',
              duration: navigation.loadEventEnd - navigation.fetchStart,
              startTime: navigation.fetchStart,
              metadata: {
                domContentLoaded:
                  navigation.domContentLoadedEventEnd - navigation.fetchStart,
                firstByte: navigation.responseStart - navigation.fetchStart,
                domComplete: navigation.domComplete - navigation.fetchStart
              }
            });
          }
        }, 0);
      });

      /** Resource timing */
      const observer = new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'resource') {
            this.capturePerformanceEvent({
              type: 'resource',
              name: entry.name,
              duration: entry.duration,
              startTime: entry.startTime,
              metadata: {
                size: (entry as PerformanceResourceTiming).transferSize,
                type: (entry as PerformanceResourceTiming).initiatorType
              }
            });
          }
        }
      });

      observer.observe({ entryTypes: ['resource'] });
    }
  }

  /** Sets up Core Web Vitals tracking */
  private setupWebVitalsTracking(): void {
    if (typeof window.performance === 'undefined') return;

    /** LCP (Largest Contentful Paint) */
    const lcpObserver = new PerformanceObserver(list => {
      const entries = list.getEntries();
      const lastEntry = entries[entries.length - 1];

      if (lastEntry) {
        this.webVitals.lcp = lastEntry.startTime;
      }
    });

    lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });

    /** FID (First Input Delay) */
    const fidObserver = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        this.webVitals.fid =
          (entry as PerformanceEventTiming).processingStart - entry.startTime;
      }
    });

    fidObserver.observe({ entryTypes: ['first-input'] });

    /** CLS (Cumulative Layout Shift) */
    let clsValue = 0;
    const clsObserver = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (
          !(entry as PerformanceEntry & { hadRecentInput: boolean })
            .hadRecentInput
        ) {
          clsValue += (entry as PerformanceEntry & { value: number }).value;
        }
      }

      this.webVitals.cls = clsValue;
    });
    clsObserver.observe({ entryTypes: ['layout-shift'] });

    /** FCP (First Contentful Paint) */
    const fcpObserver = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'first-contentful-paint') {
          this.webVitals.fcp = entry.startTime;
        }
      }
    });

    fcpObserver.observe({ entryTypes: ['paint'] });
  }

  /** Captures an error for monitoring */
  public captureError(
    error: Error,
    metadata: Record<string, unknown> = {}
  ): void {
    if (!this.config.enabled || !this.shouldSample()) return;

    const context: ErrorContext = {
      sessionId: this.sessionId,
      url: window.location.href,
      userAgent: navigator.userAgent,
      timestamp: new Date(),
      metadata
    };

    this.errorBuffer.push({ error, context });

    if (this.errorBuffer.length >= this.config.maxBufferSize) {
      this.flushErrors();
    }
  }

  /** Captures a performance event */
  public capturePerformanceEvent(event: PerformanceEvent): void {
    if (!this.config.enabled || !this.shouldSample()) return;

    this.performanceBuffer.push(event);

    if (this.performanceBuffer.length >= this.config.maxBufferSize) {
      this.flushPerformance();
    }
  }

  /** Tracks a custom metric */
  public trackMetric(
    name: string,
    value: number,
    metadata: Record<string, unknown> = {}
  ): void {
    this.capturePerformanceEvent({
      type: 'measure',
      name,
      duration: value,
      startTime: performance.now(),
      metadata
    });
  }

  /** Tracks user interactions */
  public trackInteraction(
    element: string,
    action: string,
    metadata: Record<string, unknown> = {}
  ): void {
    this.capturePerformanceEvent({
      type: 'interaction',
      name: `${element}_${action}`,
      duration: 0,
      startTime: performance.now(),
      metadata
    });
  }

  /** Gets current Web Vitals data */
  public getWebVitals(): WebVitalsData {
    return { ...this.webVitals };
  }

  /** Starts the flush timer for batched sending */
  private startFlushTimer(): void {
    this.flushTimer = window.setInterval(() => {
      this.flush();
    }, this.config.flushInterval);
  }

  /** Flushes all buffered data */
  public flush(): void {
    this.flushErrors();
    this.flushPerformance();
  }

  /** Flushes error buffer */
  private async flushErrors(): Promise<void> {
    if (this.errorBuffer.length === 0) return;

    const errors = [...this.errorBuffer];
    this.errorBuffer.length = 0;

    try {
      await fetch(this.config.endpoints.errors, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sessionId: this.sessionId,
          errors: errors.map(({ error, context }) => ({
            message: error.message,
            stack: error.stack,
            name: error.name,
            context
          }))
        })
      });
    } catch (error) {
      console.warn('Failed to send error data:', error);

      /** Re-add errors to buffer for retry */
      this.errorBuffer.unshift(...errors);
    }
  }

  /** Flushes performance buffer */
  private async flushPerformance(): Promise<void> {
    if (this.performanceBuffer.length === 0) return;

    const events = [...this.performanceBuffer];
    this.performanceBuffer.length = 0;

    try {
      await fetch(this.config.endpoints.performance, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sessionId: this.sessionId,
          webVitals: this.webVitals,
          events
        })
      });
    } catch (error) {
      console.warn('Failed to send performance data:', error);

      /** Re-add events to buffer for retry */
      this.performanceBuffer.unshift(...events);
    }
  }

  /** Determines if this event should be sampled */
  private shouldSample(): boolean {
    return Math.random() < this.config.sampleRate;
  }

  /** Generates a unique session ID */
  private generateSessionId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }

  /** Destroys the monitor and cleans up resources */
  public destroy(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }

    /** Final flush before destroying */
    this.flush();
  }
}

/** Global instance */
let globalMonitor: ProductionMonitor | null = null;

/** Initializes global monitoring */
export function initializeMonitoring(
  config?: Partial<MonitoringConfig>
): ProductionMonitor {
  if (globalMonitor) {
    globalMonitor.destroy();
  }

  globalMonitor = new ProductionMonitor(config);

  return globalMonitor;
}

/** Gets the global monitor instance */
export function getMonitor(): ProductionMonitor | null {
  return globalMonitor;
}

/** Convenience function to capture errors */
export function captureError(
  error: Error,
  metadata?: Record<string, unknown>
): void {
  globalMonitor?.captureError(error, metadata);
}

/** Convenience function to track metrics */
export function trackMetric(
  name: string,
  value: number,
  metadata?: Record<string, unknown>
): void {
  globalMonitor?.trackMetric(name, value, metadata);
}

/** Convenience function to track interactions */
export function trackInteraction(
  element: string,
  action: string,
  metadata?: Record<string, unknown>
): void {
  globalMonitor?.trackInteraction(element, action, metadata);
}
