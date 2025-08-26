import {
  getCurrentConfig,
  getCurrentEnvironment
} from './config/aws-environment';

import type { AppConfig } from './types';

/**
 * Default configuration for the application with AWS S3 + CloudFront support
 *
 * This configuration automatically adapts based on the NODE_ENV:
 * - development: Uses local nginx server for fast iteration
 * - staging: Uses AWS CloudFront with shorter cache times
 * - production: Uses AWS CloudFront with optimized settings
 *
 * The configuration provides:
 * - Environment-specific API endpoints
 * - AWS CloudFront optimization
 * - S3 fallback capabilities
 * - Performance monitoring
 * - Comprehensive error handling
 *
 * @type {AppConfig}
 *
 * @returns The environment-specific configuration
 */

/** Get current environment and configuration */
const currentEnvironment = getCurrentEnvironment();
const environmentConfig = getCurrentConfig();

console.log(
  `🚀 Loading Pilot Registry configuration for: ${currentEnvironment}`
);
console.log(`📡 API Base URL: ${environmentConfig.api.baseUrl}`);

const defaultConfig = {
  api: {
    /** Use environment-specific API configuration */
    ...environmentConfig.api
  },
  search: {
    cacheTTL: 30000,
    debounceMs: 300,
    enableCaching: true,
    enableFuzzySearch: true,
    highlightClassName: 'search-highlight',
    maxResults: 300,
    minQueryLength: 1
  },
  ui: {
    searchResultsMaxHeightPx: 300
  },
  virtualScroll: {
    threshold: 100,
    itemHeight: 60,
    overscan: 5
  },
  performanceDashboard: {
    updateFrequencyMs: 2000,
    thresholds: {
      inputHandling: { good: 10, warning: 50 },
      searchExecution: { good: 5, warning: 20 },
      cacheHitRate: { good: 70, warning: 90 },
      apiResponseTime: { good: 100, warning: 500 },
      errorRate: { good: 0, warning: 5, reverse: true }
    }
  },
  caching: {
    searchResults: { maxSize: 50, ttlMs: 30000 },
    searchUtils: { maxSize: 100, ttlMs: 60000 }
  }
} satisfies AppConfig;

/**
 * Checks if a value is a plain object
 * @param value - The value to check
 *
 * @returns True if the value is a plain object, false otherwise
 */
function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Deep merge two objects
 * @param target - The target object
 * @param source - The source object
 *
 * @returns The merged object
 */
function deepMerge<T extends object>(target: T, source: Partial<T>): T {
  const result = { ...(target as object) } as Record<string, unknown>;

  for (const [key, value] of Object.entries(
    source as Record<string, unknown>
  )) {
    if (value === undefined) {
      continue;
    }

    const existing = result[key];

    result[key] =
      isObject(existing) && isObject(value)
        ? (deepMerge(existing, value) as unknown)
        : value;
  }

  return result as T;
}

/** In-memory overrides for the runtime configuration */
let inMemoryOverrides: Partial<AppConfig> = {};

/**
 * Sets the runtime configuration
 * @param overrides - The overrides to set
 *
 * @returns void
 */
export function setRuntimeConfig(overrides: Partial<AppConfig>): void {
  inMemoryOverrides = deepMerge(
    inMemoryOverrides,
    overrides satisfies Partial<AppConfig>
  );
}

/**
 * Gets the runtime configuration
 *
 * @returns The runtime configuration
 */
export function getConfig(): AppConfig {
  const globalOverrides = (typeof window !== 'undefined' &&
    (window as Window & { __APP_CONFIG__?: Partial<AppConfig> })
      .__APP_CONFIG__) as Partial<AppConfig> | undefined;
  const merged = deepMerge(defaultConfig, globalOverrides ?? {});

  return deepMerge(merged, inMemoryOverrides);
}

export const appConfig: AppConfig = getConfig();
