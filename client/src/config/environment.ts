/**
 * Environment Configuration
 *
 * Centralized environment variable management with type safety and validation
 * Supports development, staging, and production environments
 *
 * @module config/environment
 * @author Pilot Registry Team
 * @version 1.0.0
 * @since 2025-08-25
 * @description Centralized environment variable management with type safety and validation
 * @requires process.env
 * @requires console
 * @requires deepMerge
 * @requires validateConfig
 * @requires getCurrentEnvironment
 * @requires getEnvironmentConfig
 * @requires isDevelopment
 * @requires isStaging
 * @requires isProduction
 * @requires getAwsConfig
 * @requires isAwsConfigured
 * @requires appConfig
 */

export type Environment = 'development' | 'staging' | 'production';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/** Application Configuration Interface */
export type AppConfig = {
  /** Application Settings */
  nodeEnv: Environment;
  appVersion: string;
  buildId: string;

  /** API Configuration */
  api: {
    baseUrl: string;
    endpoints: {
      pilots: string;
      metadata: string;
    };
    timeout: number;
    retryAttempts: number;
    retryDelay: number;
    cacheEnabled: boolean;
    cacheMaxAge: number;
    userAgent: string;
  };

  /** AWS Configuration */
  aws: {
    s3Bucket?: string;
    cloudFrontDistributionId?: string;
    cloudFrontDomain?: string;
    region?: string;
  };

  /** Security Settings */
  security: {
    cspEnabled: boolean;
    securityHeadersEnabled: boolean;
    disableDevtools: boolean;
    disableContextMenu: boolean;
  };

  /** Logging Configuration */
  logging: {
    level: LogLevel;
    remoteEnabled: boolean;
    endpoint: string;
  };

  /** Performance Settings */
  performance: {
    monitoringEnabled: boolean;
    serviceWorkerEnabled: boolean;
    gcEnabled: boolean;
  };

  /** Monitoring & Analytics */
  monitoring: {
    errorTrackingEnabled: boolean;
    performanceTrackingEnabled: boolean;
    analyticsEnabled: boolean;
    healthCheckEnabled: boolean;
  };

  /** Build Optimization */
  build: {
    codeSplittingEnabled: boolean;
    treeShakingEnabled: boolean;
    minificationEnabled: boolean;
    sourceMapsEnabled: boolean;
    assetOptimizationEnabled: boolean;
    imageOptimizationEnabled: boolean;
  };

  /** Caching Configuration */
  caching: {
    browserCacheEnabled: boolean;
    cdnCacheEnabled: boolean;
    serviceWorkerCacheEnabled: boolean;
  };

  /** Rate Limiting */
  rateLimiting: {
    enabled: boolean;
    window: number;
    maxRequests: number;
  };

  /** Compliance & Privacy */
  compliance: {
    gdprEnabled: boolean;
    privacyMode: 'strict' | 'normal' | 'relaxed';
    dataRetentionDays: number;
  };
};

/** Environment variable utilities */
class EnvironmentUtilities {
  /**
   * Get environment variable as string
   *
   * @param {string} key - The environment variable key
   * @param {string} defaultValue - The default value to RETURN if the env variable is not set
   *
   * @returns {string} The env variable value
   */
  static getString(key: string, defaultValue: string = ''): string {
    return process.env[key] || defaultValue;
  }

  /**
   * Get environment variable as number
   *
   * @param {string} key - The environment variable key
   * @param {number} defaultValue - The default value to RETURN if the env variable is not set
   *
   * @returns {number} The env variable value
   */
  static getNumber(key: string, defaultValue: number = 0): number {
    const value = process.env[key];

    return value ? parseInt(value, 10) : defaultValue;
  }

  /**
   * Get environment variable as boolean
   *
   * @param {string} key - The environment variable key
   * @param {boolean} defaultValue - The default value to RETURN if the env variable is not set
   *
   * @returns {boolean} The env variable value
   */
  static getBoolean(key: string, defaultValue: boolean = false): boolean {
    const value = process.env[key];

    if (!value) return defaultValue;

    return value.toLowerCase() === 'true' || value === '1';
  }

  /**
   * Get environment variable as array
   *
   * @param {string} key - The environment variable key
   * @param {string} separator - The separator to use to split the environment variable value
   * @param {string[]} defaultValue - The default value to RETURN if the env variable is not set
   *
   * @returns {string[]} The env variable value
   * @description The env variable value is split by the separator and trimmed
   */
  static getArray(key: string, separator: string = ',', defaultValue: string[] = []): string[] {
    const value = process.env[key];

    return value ? value.split(separator).map(item => item.trim()) : defaultValue;
  }
}

/** Get the current environment */
export const getCurrentEnvironment = (): Environment => {
  const environment = EnvironmentUtilities.getString('NODE_ENV', 'development') as Environment;
  const validEnvironments: Environment[] = ['development', 'staging', 'production'];

  return validEnvironments.includes(environment) ? environment : 'development';
};

/**
 * @description Environment-specific configurations
 *
 * @type {Record<Environment, Partial<AppConfig>>}
 *
 * @property {Partial<AppConfig>} development - Development environment configuration
 * @property {Partial<AppConfig>} staging - Staging environment configuration
 * @property {Partial<AppConfig>} production - Production environment configuration
 */
const environmentConfigs: Record<Environment, Partial<AppConfig>> = {
  development: {
    api: {
      baseUrl: 'http://localhost:8080',
      endpoints: {
        pilots: '/api/pilots.json',
        metadata: '/api/metadata.json'
      },
      timeout: 10000,
      retryAttempts: 3,
      retryDelay: 1000,
      cacheEnabled: true,
      cacheMaxAge: 300,
      userAgent: 'PilotRegistry/1.0'
    },
    security: {
      cspEnabled: false,
      securityHeadersEnabled: false,
      disableDevtools: false,
      disableContextMenu: false
    },
    logging: {
      level: 'debug',
      remoteEnabled: false,
      endpoint: '/api/logs'
    },
    performance: {
      monitoringEnabled: true,
      serviceWorkerEnabled: false,
      gcEnabled: false
    },
    monitoring: {
      errorTrackingEnabled: false,
      performanceTrackingEnabled: false,
      analyticsEnabled: false,
      healthCheckEnabled: false
    },
    build: {
      codeSplittingEnabled: true,
      treeShakingEnabled: true,
      minificationEnabled: false,
      sourceMapsEnabled: true,
      assetOptimizationEnabled: false,
      imageOptimizationEnabled: false
    }
  },
  staging: {
    api: {
      baseUrl: EnvironmentUtilities.getString('AWS_API_BASE_URL', 'https://YOUR_CLOUDFRONT_DOMAIN'),
      endpoints: {
        pilots: '/api/v1/pilots.json',
        metadata: '/api/v1/metadata.json'
      },
      timeout: 15000,
      retryAttempts: 3,
      retryDelay: 1000,
      cacheEnabled: true,
      cacheMaxAge: 1800,
      userAgent: 'PilotRegistry/1.0'
    },
    security: {
      cspEnabled: true,
      securityHeadersEnabled: true,
      disableDevtools: true,
      disableContextMenu: false
    },
    logging: {
      level: 'info',
      remoteEnabled: true,
      endpoint: '/api/logs'
    },
    performance: {
      monitoringEnabled: true,
      serviceWorkerEnabled: true,
      gcEnabled: false
    },
    monitoring: {
      errorTrackingEnabled: true,
      performanceTrackingEnabled: true,
      analyticsEnabled: false,
      healthCheckEnabled: false
    },
    build: {
      codeSplittingEnabled: true,
      treeShakingEnabled: true,
      minificationEnabled: true,
      sourceMapsEnabled: false,
      assetOptimizationEnabled: true,
      imageOptimizationEnabled: true
    }
  },
  production: {
    api: {
      baseUrl: EnvironmentUtilities.getString('AWS_API_BASE_URL', 'https://YOUR_CLOUDFRONT_DOMAIN'),
      endpoints: {
        pilots: '/api/v1/pilots.json',
        metadata: '/api/v1/metadata.json'
      },
      timeout: 15000,
      retryAttempts: 3,
      retryDelay: 1000,
      cacheEnabled: true,
      cacheMaxAge: 3600,
      userAgent: 'PilotRegistry/1.0'
    },
    security: {
      cspEnabled: true,
      securityHeadersEnabled: true,
      disableDevtools: true,
      disableContextMenu: true
    },
    logging: {
      level: 'warn',
      remoteEnabled: true,
      endpoint: '/api/logs'
    },
    performance: {
      monitoringEnabled: true,
      serviceWorkerEnabled: true,
      gcEnabled: false
    },
    monitoring: {
      errorTrackingEnabled: true,
      performanceTrackingEnabled: true,
      analyticsEnabled: true,
      healthCheckEnabled: true
    },
    build: {
      codeSplittingEnabled: true,
      treeShakingEnabled: true,
      minificationEnabled: true,
      sourceMapsEnabled: false,
      assetOptimizationEnabled: true,
      imageOptimizationEnabled: true
    }
  }
};

/**
 * Create base configuration from environment variables
 */
const createBaseConfig = (): AppConfig => ({
  /** Application Settings */
  nodeEnv: getCurrentEnvironment(),
  appVersion: EnvironmentUtilities.getString('APP_VERSION', '1.0.0'),
  buildId: EnvironmentUtilities.getString('BUILD_ID', 'local'),

  /** API Configuration */
  api: {
    baseUrl: EnvironmentUtilities.getString('API_BASE_URL', 'http://localhost:8080'),
    endpoints: {
      pilots: EnvironmentUtilities.getString('API_PILOTS_ENDPOINT', '/api/pilots.json'),
      metadata: EnvironmentUtilities.getString('API_METADATA_ENDPOINT', '/api/metadata.json')
    },
    timeout: EnvironmentUtilities.getNumber('API_TIMEOUT', 10000),
    retryAttempts: EnvironmentUtilities.getNumber('API_RETRY_ATTEMPTS', 3),
    retryDelay: EnvironmentUtilities.getNumber('API_RETRY_DELAY', 1000),
    cacheEnabled: EnvironmentUtilities.getBoolean('API_CACHE_ENABLED', true),
    cacheMaxAge: EnvironmentUtilities.getNumber('API_CACHE_MAX_AGE', 300),
    userAgent: EnvironmentUtilities.getString('API_USER_AGENT', 'PilotRegistry/1.0')
  },

  /** AWS Configuration */
  aws: {
    s3Bucket: EnvironmentUtilities.getString('AWS_S3_BUCKET'),
    cloudFrontDistributionId: EnvironmentUtilities.getString('AWS_CLOUDFRONT_DISTRIBUTION_ID'),
    cloudFrontDomain: EnvironmentUtilities.getString('AWS_CLOUDFRONT_DOMAIN'),
    region: EnvironmentUtilities.getString('AWS_REGION', 'us-east-1')
  },

  /** Security Settings */
  security: {
    cspEnabled: EnvironmentUtilities.getBoolean('CSP_ENABLED', false),
    securityHeadersEnabled: EnvironmentUtilities.getBoolean('SECURITY_HEADERS_ENABLED', false),
    disableDevtools: EnvironmentUtilities.getBoolean('DISABLE_DEVTOOLS', false),
    disableContextMenu: EnvironmentUtilities.getBoolean('DISABLE_CONTEXT_MENU', false)
  },

  /** Logging Configuration */
  logging: {
    level: EnvironmentUtilities.getString('LOG_LEVEL', 'debug') as LogLevel,
    remoteEnabled: EnvironmentUtilities.getBoolean('LOG_REMOTE_ENABLED', false),
    endpoint: EnvironmentUtilities.getString('LOG_ENDPOINT', '/api/logs')
  },

  /** Performance Settings */
  performance: {
    monitoringEnabled: EnvironmentUtilities.getBoolean('PERFORMANCE_MONITORING_ENABLED', true),
    serviceWorkerEnabled: EnvironmentUtilities.getBoolean('SERVICE_WORKER_ENABLED', false),
    gcEnabled: EnvironmentUtilities.getBoolean('GC_ENABLED', false)
  },

  /** Monitoring & Analytics */
  monitoring: {
    errorTrackingEnabled: EnvironmentUtilities.getBoolean('ERROR_TRACKING_ENABLED', false),
    performanceTrackingEnabled: EnvironmentUtilities.getBoolean(
      'PERFORMANCE_TRACKING_ENABLED',
      false
    ),
    analyticsEnabled: EnvironmentUtilities.getBoolean('ANALYTICS_ENABLED', false),
    healthCheckEnabled: EnvironmentUtilities.getBoolean('HEALTH_CHECK_ENABLED', false)
  },

  /** Build Optimization */
  build: {
    codeSplittingEnabled: EnvironmentUtilities.getBoolean('CODE_SPLITTING_ENABLED', true),
    treeShakingEnabled: EnvironmentUtilities.getBoolean('TREE_SHAKING_ENABLED', true),
    minificationEnabled: EnvironmentUtilities.getBoolean('MINIFICATION_ENABLED', false),
    sourceMapsEnabled: EnvironmentUtilities.getBoolean('SOURCE_MAPS_ENABLED', true),
    assetOptimizationEnabled: EnvironmentUtilities.getBoolean('ASSET_OPTIMIZATION_ENABLED', false),
    imageOptimizationEnabled: EnvironmentUtilities.getBoolean('IMAGE_OPTIMIZATION_ENABLED', false)
  },

  /** Caching Configuration */
  caching: {
    browserCacheEnabled: EnvironmentUtilities.getBoolean('BROWSER_CACHE_ENABLED', true),
    cdnCacheEnabled: EnvironmentUtilities.getBoolean('CDN_CACHE_ENABLED', false),
    serviceWorkerCacheEnabled: EnvironmentUtilities.getBoolean('SW_CACHE_ENABLED', false)
  },

  /** Rate Limiting */
  rateLimiting: {
    enabled: EnvironmentUtilities.getBoolean('RATE_LIMIT_ENABLED', false),
    window: EnvironmentUtilities.getNumber('RATE_LIMIT_WINDOW', 900000),
    maxRequests: EnvironmentUtilities.getNumber('RATE_LIMIT_MAX_REQUESTS', 100)
  },

  /** Compliance & Privacy */
  compliance: {
    gdprEnabled: EnvironmentUtilities.getBoolean('GDPR_ENABLED', false),
    privacyMode: EnvironmentUtilities.getString('PRIVACY_MODE', 'normal') as
      | 'strict'
      | 'normal'
      | 'relaxed',
    dataRetentionDays: EnvironmentUtilities.getNumber('DATA_RETENTION_DAYS', 90)
  }
});

/** Deep merge utility for configuration objects */
const deepMerge = <T extends object>(target: T, source: Partial<T>): T => {
  const result = { ...target };

  for (const key in source) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      const sourceValue = source[key];
      const targetValue = result[key];

      const isObject = (value: unknown): value is object =>
        typeof value === 'object' && value !== null && !Array.isArray(value);

      if (isObject(sourceValue) && isObject(targetValue)) {
        /** Recursively merge nested objects for deep merging */
        result[key] = deepMerge(targetValue, sourceValue as Partial<typeof targetValue>);
      } else if (typeof sourceValue !== 'undefined') {
        /** Only assign if the source value is explicitly defined */
        result[key] = sourceValue as typeof targetValue;
      }
    }
  }

  return result;
};

/**
 * Get the complete application configuration
 */
export const getAppConfig = (): AppConfig => {
  const environment = getCurrentEnvironment();
  const baseConfig = createBaseConfig();
  const environmentConfig = environmentConfigs[environment] || {};

  return deepMerge(baseConfig, environmentConfig);
};

/**
 * Validate configuration
 *
 */
export const validateConfig = (config: AppConfig): string[] => {
  const errors: string[] = [];

  // Validate API configuration
  if (!config.api.baseUrl) {
    errors.push('API base URL is required');
  }

  if (config.api.timeout <= 0) {
    errors.push('API timeout must be greater than 0');
  }

  if (config.api.retryAttempts < 0) {
    errors.push('API retry attempts must be non-negative');
  }

  /** Validate logging configuration */
  const validLogLevels: LogLevel[] = ['debug', 'info', 'warn', 'error'];
  if (!validLogLevels.includes(config.logging.level)) {
    errors.push(`Invalid log level: ${config.logging.level}`);
  }

  /** Validate privacy mode */
  const validPrivacyModes = ['strict', 'normal', 'relaxed'];

  if (!validPrivacyModes.includes(config.compliance.privacyMode)) {
    errors.push(`Invalid privacy mode: ${config.compliance.privacyMode}`);
  }

  return errors;
};

/**
 * Get environment-specific configuration
 *
 * @param {Environment} environment - The environment to get the configuration for
 *
 * @returns {Partial<AppConfig>} The environment-specific configuration
 */
export const getEnvironmentConfig = (environment?: Environment) => {
  const environment_ = environment || getCurrentEnvironment();

  return environmentConfigs[environment_] || {};
};

/**
 * Check if running in DEV
 *
 * @returns {boolean} DEV === true, else false
 */
export const isDevelopment = (): boolean => {
  return getCurrentEnvironment() === 'development';
};

/**
 * Check if running in Staging
 *
 * @returns {boolean} staging === true, else false
 */
export const isStaging = (): boolean => {
  return getCurrentEnvironment() === 'staging';
};

/**
 * Check if running in PROD
 *
 * @returns {boolean} PROD === true, else false
 */
export const isProduction = (): boolean => {
  return getCurrentEnvironment() === 'production';
};

/**
 * Get AWS configuration
 *
 * @returns {AppConfig['aws']} The AWS configuration
 */
export const getAwsConfig = () => {
  const config = getAppConfig();

  return config.aws;
};

/**
 * Check if AWS is configured
 *
 * @returns {boolean} True if AWS is configured, false otherwise
 */
export const isAwsConfigured = (): boolean => {
  const awsConfig = getAwsConfig();

  return !!(awsConfig.s3Bucket && awsConfig.cloudFrontDomain);
};

/** Initialize and validate configuration on module load */
const appConfig = getAppConfig();
const configErrors = validateConfig(appConfig);

if (configErrors.length > 0 && isDevelopment()) {
  console.warn('Configuration validation warnings:', configErrors);
}

/** Export the singleton configuration */
export { appConfig };
