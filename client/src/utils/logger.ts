/**
 * @fileoverview Production logging utility
 *
 * This module provides structured logging capabilities for production environments
 * with support for different log levels, context enrichment, and remote logging.
 */

/** Log levels in order of severity */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
  FATAL = 4
}

/** Log entry structure */
export type LogEntry = {
  /** Log level */
  level: LogLevel;
  /** Log message */
  message: string;
  /** Timestamp */
  timestamp: Date;
  /** Logger context */
  context: string;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
  /** Error object if applicable */
  error?: Error;
  /** Stack trace if applicable */
  stack?: string;
}

/** Logger configuration */
export type LoggerConfig = {
  /** Minimum log level to output */
  level: LogLevel;
  /** Whether to enable console output */
  console: boolean;
  /** Whether to enable remote logging */
  remote: boolean;
  /** Remote logging endpoint */
  endpoint?: string;
  /** Maximum number of logs to buffer */
  bufferSize: number;
  /** Flush interval for remote logs (ms) */
  flushInterval: number;
  /** Context enrichers */
  enrichers: Array<() => Record<string, unknown>>;
}

/** Production logger with structured logging and remote capabilities */
export class Logger {
  private readonly config: LoggerConfig;
  private readonly context: string;
  private readonly buffer: LogEntry[] = [];
  private flushTimer: number | null = null;

  constructor(context: string, config: Partial<LoggerConfig> = {}) {
    this.context = context;
    this.config = {
      level: LogLevel.INFO,
      console: true,
      remote: false,
      bufferSize: 100,
      flushInterval: 30000,
      enrichers: [],
      ...config
    };

    if (this.config.remote && this.config.endpoint) {
      this.startFlushTimer();
    }
  }

  /** Logs a debug message */
  public debug(message: string, metadata?: Record<string, unknown>): void {
    this.log(LogLevel.DEBUG, message, metadata);
  }

  /** Logs an info message */
  public info(message: string, metadata?: Record<string, unknown>): void {
    this.log(LogLevel.INFO, message, metadata);
  }

  /** Logs a warning message */
  public warn(message: string, metadata?: Record<string, unknown>): void {
    this.log(LogLevel.WARN, message, metadata);
  }

  /** Logs an error message */
  public error(
    message: string,
    error?: Error,
    metadata?: Record<string, unknown>
  ): void {
    this.log(LogLevel.ERROR, message, metadata, error);
  }

  /** Logs a fatal error message */
  public fatal(
    message: string,
    error?: Error,
    metadata?: Record<string, unknown>
  ): void {
    this.log(LogLevel.FATAL, message, metadata, error);
  }

  /** Core logging method */
  private log(
    level: LogLevel,
    message: string,
    metadata?: Record<string, unknown>,
    error?: Error
  ): void {
    if (level < this.config.level) {
      return;
    }

    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date(),
      context: this.context,
      metadata: this.enrichMetadata(metadata),
      ...(error && { error }),
      ...(error?.stack && { stack: error.stack })
    };

    if (this.config.console) {
      this.logToConsole(entry);
    }

    if (this.config.remote) {
      this.buffer.push(entry);

      if (this.buffer.length >= this.config.bufferSize) {
        this.flush();
      }
    }
  }

  /** Enriches metadata with context from enrichers */
  private enrichMetadata(
    metadata?: Record<string, unknown>
  ): Record<string, unknown> {
    let enriched = { ...metadata };

    for (const enricher of this.config.enrichers) {
      try {
        enriched = { ...enriched, ...enricher() };
      } catch (error) {
        console.warn('Logger enricher failed:', error);
      }
    }

    return enriched;
  }

  /** Logs to console with appropriate formatting */
  private logToConsole(entry: LogEntry): void {
    const timestamp = entry.timestamp.toISOString();
    const levelName = LogLevel[entry.level];
    const prefix = `[${timestamp}] ${levelName} [${entry.context}]`;

    const logMessage = `${prefix} ${entry.message}`;
    const logData = entry.metadata || {};

    switch (entry.level) {
      case LogLevel.DEBUG:
        console.debug(logMessage, logData);
        break;
      case LogLevel.INFO:
        console.info(logMessage, logData);
        break;
      case LogLevel.WARN:
        console.warn(logMessage, logData);
        break;
      case LogLevel.ERROR:
      case LogLevel.FATAL:
        console.error(logMessage, logData);

        if (entry.error) {
          console.error(entry.error);
        }
        break;
    }
  }

  /** Starts the flush timer for remote logging */
  private startFlushTimer(): void {
    this.flushTimer = window.setInterval(() => {
      this.flush();
    }, this.config.flushInterval);
  }

  /** Flushes buffered logs to remote endpoint */
  public async flush(): Promise<void> {
    if (
      !this.config.remote ||
      !this.config.endpoint ||
      this.buffer.length === 0
    ) {
      return;
    }

    const logs = [...this.buffer];
    this.buffer.length = 0;

    try {
      await fetch(this.config.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ logs })
      });
    } catch (error) {
      console.warn('Failed to send logs to remote endpoint:', error);

      /** Re-add logs to buffer for retry */
      this.buffer.unshift(...logs);
    }
  }

  /** Creates a child logger with additional context */
  public child(childContext: string): Logger {
    return new Logger(`${this.context}:${childContext}`, this.config);
  }

  /** Destroys the logger and cleans up resources */
  public destroy(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }

    this.flush();
  }
}

/** Default context enrichers */
export const defaultEnrichers = {
  /** Adds browser information */
  browser: (): Record<string, unknown> => ({
    userAgent: navigator.userAgent,
    language: navigator.language,
    platform: navigator.platform,
    cookieEnabled: navigator.cookieEnabled,
    onLine: navigator.onLine
  }),

  /** Adds page information */
  page: (): Record<string, unknown> => ({
    url: window.location.href,
    referrer: document.referrer,
    title: document.title
  }),

  /** Adds performance information */
  performance: (): Record<string, unknown> => {
    if (typeof window.performance === 'undefined') return {};

    const performanceWithMemory = window.performance as Performance & {
      memory?: {
        usedJSHeapSize: number;
        totalJSHeapSize: number;
        jsHeapSizeLimit: number;
      };
    };

    return {
      memory: performanceWithMemory.memory
        ? {
            usedJSHeapSize: performanceWithMemory.memory.usedJSHeapSize,
            totalJSHeapSize: performanceWithMemory.memory.totalJSHeapSize,
            jsHeapSizeLimit: performanceWithMemory.memory.jsHeapSizeLimit
          }
        : undefined,
      timing: window.performance.timing
        ? {
            navigationStart: window.performance.timing.navigationStart,
            loadEventEnd: window.performance.timing.loadEventEnd
          }
        : undefined
    };
  },

  /** Adds viewport information */
  viewport: (): Record<string, unknown> => ({
    width: window.innerWidth,
    height: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio
  })
};

/** Global logger instance */
let globalLogger: Logger | null = null;

/** Initializes global logger */
export function initializeLogger(config?: Partial<LoggerConfig>): Logger {
  if (globalLogger) {
    globalLogger.destroy();
  }

  const loggerConfig: Partial<LoggerConfig> = {
    level:
      process.env.NODE_ENV === 'production' ? LogLevel.WARN : LogLevel.DEBUG,
    console: true,
    remote: process.env.NODE_ENV === 'production',
    endpoint: '/api/logs',
    enrichers: [
      defaultEnrichers.browser,
      defaultEnrichers.page,
      defaultEnrichers.performance,
      defaultEnrichers.viewport
    ],
    ...config
  };

  globalLogger = new Logger('app', loggerConfig);
  return globalLogger;
}

/** Gets the global logger instance */
export function getLogger(): Logger {
  if (!globalLogger) {
    initializeLogger();
  }
  return globalLogger!;
}

/** Creates a logger for a specific context */
export function createLogger(
  context: string,
  config?: Partial<LoggerConfig>
): Logger {
  return new Logger(context, config);
}
