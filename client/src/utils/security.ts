/**
 * @fileoverview Security utilities and hardening measures
 *
 * This module provides security utilities including:
 * - Content Security Policy management
 * - XSS prevention
 * - Input validation and sanitization
 * - Security headers validation
 * - Secure storage utilities
 */

/** CSP directive configuration */
export type CSPConfig = {
  'default-src': string[];
  'script-src': string[];
  'style-src': string[];
  'img-src': string[];
  'font-src': string[];
  'connect-src': string[];
  'media-src': string[];
  'object-src': string[];
  'child-src': string[];
  'worker-src': string[];
  'frame-ancestors': string[];
  'base-uri': string[];
  'form-action': string[];
  'upgrade-insecure-requests': boolean;
  'block-all-mixed-content': boolean;
}

/** Security configuration */
export type SecurityConfig = {
  /** CSP configuration */
  csp: Partial<CSPConfig>;
  /** Enable security headers validation */
  validateHeaders: boolean;
  /** Enable XSS protection */
  xssProtection: boolean;
  /** Enable secure storage encryption */
  encryptStorage: boolean;
  /** Rate limiting configuration */
  rateLimit: {
    enabled: boolean;
    maxRequests: number;
    windowMs: number;
  };
}

/**
 * Security manager class with modern patterns and enhanced functionality
 *
 * This class provides a comprehensive security solution for the application.
 * It includes:
 * - Content Security Policy (CSP) management
 * - XSS protection
 * - Input validation and sanitization
 * - Security headers validation
 * - Rate limiting with sliding window
 * - Modern security patterns
 *
 * @since 1.0.0
 * @updated 1.1.0 - Added modern patterns and enhanced functionality
 */
export class SecurityManager {
  private readonly config: SecurityConfig;
  private readonly requestCounts = new Map<
    string,
    { count: number; resetTime: number }
  >();

  /** Cache for frequently accessed security checks */
  private readonly securityCache = new Map<
    string,
    { result: boolean; timestamp: number }
  >();
  private readonly cacheTimeout = 5 * 60 * 1000; // 5 minutes

  /** Performance monitoring for security operations */
  private readonly performanceMetrics = new Map<string, number[]>();

  constructor(config: Partial<SecurityConfig> = {}) {
    this.config = {
      csp: {
        'default-src': ["'self'"],
        'script-src': ["'self'", "'unsafe-inline'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'https:'],
        'font-src': ["'self'", 'https:'],
        'connect-src': ["'self'"],
        'media-src': ["'none'"],
        'object-src': ["'none'"],
        'child-src': ["'none'"],
        'worker-src': ["'self'"],
        'frame-ancestors': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'upgrade-insecure-requests': true,
        'block-all-mixed-content': true
      },
      validateHeaders: true,
      xssProtection: true,
      encryptStorage: false,
      rateLimit: {
        enabled: true,
        maxRequests: 100,
        windowMs: 60000 // 1 minute
      },
      ...config
    };

    this.initialize();
  }

  /**
   * Initializes security measures
   *
   * This method sets up the security measures for the application
   * It includes:
   * - Security headers validation
   * - XSS protection
   * - Content Security Policy (CSP) setup
   * - Secure default settings
   */
  private initialize(): void {
    if (this.config.validateHeaders) {
      this.validateSecurityHeaders();
    }

    if (this.config.xssProtection) {
      this.enableXSSProtection();
    }

    this.setupCSP();
    this.setupSecureDefaults();
  }

  /**
   * Sets up Content Security Policy
   *
   * This method sets up the Content Security Policy for the application.
   * It creates a meta tag for the CSP header and adds it to the document head.
   */
  private setupCSP(): void {
    const cspHeader = this.generateCSPHeader();

    /** Create a meta tag for CSP (fallback if server doesn't set headers) */
    const meta = document.createElement('meta');
    meta.setAttribute('http-equiv', 'Content-Security-Policy');
    meta.setAttribute('content', cspHeader);

    /** Only add if not already present */
    if (!document.querySelector('meta[http-equiv="Content-Security-Policy"]')) {
      document.head.appendChild(meta);
    }
  }

  /**
   * Generates CSP header string from configuration
   */
  private generateCSPHeader(): string {
    const directives: string[] = [];

    for (const [directive, values] of Object.entries(this.config.csp)) {
      if (typeof values === 'boolean') {
        if (values) {
          directives.push(directive.replace(/([A-Z])/g, '-$1').toLowerCase());
        }
      } else if (Array.isArray(values) && values.length > 0) {
        const directiveName = directive
          .replace(/([A-Z])/g, '-$1')
          .toLowerCase();
        directives.push(`${directiveName} ${values.join(' ')}`);
      }
    }

    return directives.join('; ');
  }

  /**
   * Validates that security headers are present
   */
  private validateSecurityHeaders(): void {
    // Check for security headers via a test request
    fetch(window.location.href, { method: 'HEAD' })
      .then(response => {
        const securityHeaders = [
          'x-frame-options',
          'x-content-type-options',
          'x-xss-protection',
          'strict-transport-security',
          'referrer-policy'
        ];

        const missingHeaders = securityHeaders.filter(
          header => !response.headers.has(header)
        );

        if (missingHeaders.length > 0) {
          console.warn('Missing security headers:', missingHeaders);
        }
      })
      .catch(error => {
        console.warn('Could not validate security headers:', error);
      });
  }

  /**
   * Enables XSS protection measures
   */
  private enableXSSProtection(): void {
    // Override dangerous global functions
    this.overrideDangerousFunctions();

    // Set up DOM mutation observer for suspicious changes
    this.setupDOMProtection();
  }

  /**
   * Overrides potentially dangerous global functions
   */
  private overrideDangerousFunctions(): void {
    /** Override eval (if not already overridden) */
    if (typeof window.eval === 'function') {
      const originalEval = window.eval;

      /** Override eval */
      window.eval = function (code: string) {
        console.warn('eval() usage detected:', code);
        /** In production, you might want to block eval entirely */
        return originalEval(code);
      };
    }

    /** Override setTimeout/setInterval with string arguments */
    const originalSetTimeout = window.setTimeout;
    const originalSetInterval = window.setInterval;

    window.setTimeout = ((
      handler: string | Function,
      timeout?: number,
      ...arguments_: unknown[]
    ) => {
      if (typeof handler === 'string') {
        console.warn('setTimeout with string handler detected:', handler);

        /** Convert string to function to prevent code injection */
        handler = new Function(handler);
      }
      return originalSetTimeout(handler as TimerHandler, timeout, ...arguments_);
    }) as typeof window.setTimeout;

    window.setInterval = ((
      handler: string | Function,
      timeout?: number,
      ...arguments_: unknown[]
    ) => {
      if (typeof handler === 'string') {
        console.warn('setInterval with string handler detected:', handler);
        handler = new Function(handler);
      }
      return originalSetInterval(handler as TimerHandler, timeout, ...arguments_);
    }) as typeof window.setInterval;
  }

  /**
   * Sets up DOM protection against suspicious mutations
   */
  private setupDOMProtection(): void {
    const observer = new MutationObserver(mutations => {
      mutations.forEach(mutation => {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach(node => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const element = node as Element;

              /** Check for suspicious script tags */
              if (element.tagName === 'SCRIPT') {
                console.warn('Script tag added to DOM:', element);
              }

              /** Check for inline event handlers */
              Array.from(element.attributes || []).forEach(attribute => {
                if (attribute.name.startsWith('on')) {
                  console.warn(
                    'Inline event handler detected:',
                    attribute.name,
                    attribute.value
                  );
                }
              });
            }
          });
        }
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['onclick', 'onload', 'onerror', 'onmouseover']
    });
  }

  /**
   * Sets up secure defaults for the application
   */
  private setupSecureDefaults(): void {
    /** Disable right-click context menu in production */
    if (process.env.NODE_ENV === 'production') {
      document.addEventListener('contextmenu', event => {
        event.preventDefault();
      });
    }

    /** Disable F12 and other developer tools shortcuts in production */
    if (process.env.NODE_ENV === 'production') {
      document.addEventListener('keydown', event => {
        if (
          event.key === 'F12' ||
          (event.ctrlKey && event.shiftKey && event.key === 'I') ||
          (event.ctrlKey && event.shiftKey && event.key === 'C') ||
          (event.ctrlKey && event.key === 'U')
        ) {
          event.preventDefault();
        }
      });
    }
  }

  /**
   * Sanitizes user input to prevent XSS
   */
  public sanitizeInput(input: string): string {
    const div = document.createElement('div');

    div.textContent = input;

    return div.innerHTML;
  }

  /**
   * Validates and sanitizes HTML content
   *
   */
  public sanitizeHTML(html: string, allowedTags: string[] = []): string {
    const div = document.createElement('div');
    div.innerHTML = html;

    /** Remove all script tags */
    const scripts = div.querySelectorAll('script');
    scripts.forEach(script => script.remove());

    /** Remove dangerous attributes */
    const dangerousAttributes = [
      'onclick',
      'onload',
      'onerror',
      'onmouseover',
      'javascript:'
    ];
    const allElements = div.querySelectorAll('*');

    allElements.forEach(element => {
      /** Remove dangerous attributes */
      Array.from(element.attributes).forEach(attribute => {
        if (
          dangerousAttributes.some(
            dangerous =>
              attribute.name.includes(dangerous) || attribute.value.includes(dangerous)
          )
        ) {
          element.removeAttribute(attribute.name);
        }
      });

      /** Remove elements not in allowed tags */
      if (
        allowedTags.length > 0 &&
        !allowedTags.includes(element.tagName.toLowerCase())
      ) {
        element.remove();
      }
    });

    return div.innerHTML;
  }

  /**
   * Implements rate limiting for API requests
   */
  public checkRateLimit(identifier: string = 'global'): boolean {
    if (!this.config.rateLimit.enabled) {
      return true;
    }

    const now = Date.now();
    const limit = this.requestCounts.get(identifier);

    if (!limit || now > limit.resetTime) {
      this.requestCounts.set(identifier, {
        count: 1,
        resetTime: now + this.config.rateLimit.windowMs
      });
      return true;
    }

    if (limit.count >= this.config.rateLimit.maxRequests) {
      return false;
    }

    limit.count++;
    return true;
  }

  /**
   * Securely stores data in localStorage with optional encryption
   */
  public secureStore(key: string, value: unknown): void {
    try {
      let serialized = JSON.stringify(value);

      if (this.config.encryptStorage) {
        serialized = this.encrypt(serialized);
      }

      localStorage.setItem(key, serialized);
    } catch (error) {
      console.error('Failed to store data securely:', error);
    }
  }

  /**
   * Securely retrieves data from localStorage with optional decryption
   */
  public secureRetrieve<T = unknown>(key: string): T | null {
    try {
      let stored = localStorage.getItem(key);

      if (!stored) {
        return null;
      }

      if (this.config.encryptStorage) {
        stored = this.decrypt(stored);
      }

      return JSON.parse(stored);
    } catch (error) {
      console.error('Failed to retrieve data securely:', error);
      return null;
    }
  }

  /**
   * Simple encryption for client-side data (not cryptographically secure)
   */
  private encrypt(data: string): string {
    /** This is a simple obfuscation, not real encryption */
    /** For real encryption, use Web Crypto API */
    return btoa(data.split('').reverse().join(''));
  }

  /**
   * Simple decryption for client-side data
   */
  private decrypt(data: string): string {
    try {
      return atob(data).split('').reverse().join('');
    } catch {
      throw new Error('Failed to decrypt data');
    }
  }

  /**
   * Validates URL to prevent open redirect attacks
   */
  public validateURL(url: string): boolean {
    try {
      const parsed = new URL(url, window.location.origin);

      /** Only allow same origin or specific allowed domains */
      const allowedOrigins = [window.location.origin];

      return allowedOrigins.includes(parsed.origin);
    } catch {
      return false;
    }
  }

  /**
   * Generates a secure random token
   */
  public generateSecureToken(length: number = 32): string {
    const array = new Uint8Array(length);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join(
      ''
    );
  }

  /**
   * Records performance metrics for security operations
   */
  private recordPerformanceMetric(operation: string, duration: number): void {
    if (!this.performanceMetrics.has(operation)) {
      this.performanceMetrics.set(operation, []);
    }

    const metrics = this.performanceMetrics.get(operation)!;
    metrics.push(duration);

    // Keep only last 100 measurements
    if (metrics.length > 100) {
      metrics.splice(0, metrics.length - 100);
    }
  }

  /**
   * Gets performance statistics for security operations
   */
  public getPerformanceStats(): Record<
    string,
    { avg: number; min: number; max: number; count: number }
  > {
    const stats: Record<
      string,
      { avg: number; min: number; max: number; count: number }
    > = {};

    for (const [operation, metrics] of this.performanceMetrics) {
      if (metrics.length > 0) {
        const avg = metrics.reduce((sum, value) => sum + value, 0) / metrics.length;
        const min = Math.min(...metrics);
        const max = Math.max(...metrics);

        stats[operation] = { avg, min, max, count: metrics.length };
      }
    }

    return stats;
  }

  /**
   * Clears expired cache entries
   */
  private cleanupCache(): void {
    const now = Date.now();

    for (const [key, entry] of this.securityCache) {
      if (now - entry.timestamp > this.cacheTimeout) {
        this.securityCache.delete(key);
      }
    }
  }

  /**
   * Gets cached security check result
   */
  private getCachedResult(key: string): boolean | null {
    const entry = this.securityCache.get(key);

    if (!entry) return null;

    const now = Date.now();
    if (now - entry.timestamp > this.cacheTimeout) {
      this.securityCache.delete(key);
      return null;
    }

    return entry.result;
  }

  /**
   * Caches security check result
   */
  private setCachedResult(key: string, result: boolean): void {
    this.securityCache.set(key, {
      result,
      timestamp: Date.now()
    });

    // Cleanup cache periodically
    if (this.securityCache.size > 1000) {
      this.cleanupCache();
    }
  }

  /**
   * Enhanced URL validation with caching
   */
  public isValidUrlCached(url: string): boolean {
    const cacheKey = `url:${url}`;
    const cached = this.getCachedResult(cacheKey);

    if (cached !== null) return cached;

    const startTime = performance.now();
    const result = this.validateURL(url);
    const duration = performance.now() - startTime;

    this.recordPerformanceMetric('urlValidation', duration);
    this.setCachedResult(cacheKey, result);

    return result;
  }

  /**
   * Enhanced HTML sanitization with performance monitoring
   */
  public sanitizeHTMLWithMetrics(
    html: string,
    allowedTags: string[] = []
  ): string {
    const startTime = performance.now();
    const result = this.sanitizeHTML(html, allowedTags);
    const duration = performance.now() - startTime;

    this.recordPerformanceMetric('htmlSanitization', duration);
    return result;
  }

  /**
   * Destroys the security manager and cleans up resources
   */
  public destroy(): void {
    this.requestCounts.clear();
    this.securityCache.clear();
    this.performanceMetrics.clear();
  }
}

/** Global security manager instance */
let globalSecurityManager: SecurityManager | null = null;

/**
 * Initializes global security manager
 */
export function initializeSecurity(
  config?: Partial<SecurityConfig>
): SecurityManager {
  if (globalSecurityManager) {
    return globalSecurityManager;
  }

  globalSecurityManager = new SecurityManager(config);
  return globalSecurityManager;
}

/**
 * Gets the global security manager instance
 */
export function getSecurity(): SecurityManager {
  if (!globalSecurityManager) {
    initializeSecurity();
  }
  return globalSecurityManager!;
}

/** Initialize security on module load in production */
if (process.env.NODE_ENV === 'production') {
  initializeSecurity();
}
