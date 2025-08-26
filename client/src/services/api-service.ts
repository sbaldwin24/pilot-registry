/**
 * @fileoverview API service for data fetching && management
 *
 * This module provides a comprehensive API service for fetching && managing
 * pilot data from external sources. It includes features for error handling,
 * retry logic, performance monitoring, && data transformation.
 *
 * The API service provides:
 * - HTTP request handling with timeout && retry logic
 * - Automatic data validation && transformation
 * - Performance monitoring && metrics collection
 * - Comprehensive error handling && categorization
 * - Request cancellation support
 * - Caching configuration
 *
 * Key features:
 * - Configurable retry attempts && delays
 * - Request timeout handling with AbortController
 * - Performance metrics collection
 * - Data validation && type safety
 * - Error categorization (API, network, validation)
 * - Memory leak prevention
 *
 * @module api-service
 * @author Sterling Baldwin
 * @version 1.0.0
 */

import { appConfig } from '../config';
import { ApiError, isPilotsArray } from '../types';

import type {
  ApiExtendedConfig,
  AppError,
  IPerformanceTracker,
  NetworkError,
  PerformanceMetrics,
  Pilot,
  PilotWithComputedProps,
  PilotsApiResponse,
  UnknownError,
  ValidationError
} from '../types';

/**
 * Enhanced API service for pilot data management
 *
 * This service provides comprehensive API functionality for fetching pilot data
 * with advanced features including retry logic, circuit breaker patterns,
 * performance monitoring, and error handling.
 *
 * Key features:
 * - Automatic retry with exponential backoff
 * - Circuit breaker pattern for fault tolerance
 * - Request timeout handling
 * - Performance monitoring and metrics
 * - Comprehensive error categorization
 * - Request cancellation support
 * - Data validation and transformation
 *
 * The service implements the IApiService interface and provides
 * a robust foundation for API communication with built-in resilience
 * and monitoring capabilities.
 *
 * @class ApiService
 * @implements {IApiService}
 * @since 1.0.0
 */
export class ApiService {
  /** Configuration for API requests */
  private readonly config: ApiExtendedConfig;
  /** Active abort controllers for in-flight requests */
  private readonly activeControllers: Set<AbortController> = new Set();
  /** Performance metrics storage */
  private readonly performanceMetrics: PerformanceMetrics[] = [];
  /** Circuit breaker failure history */
  private failureHistory: number[] = [];
  /** Performance tracker for monitoring operations */
  private readonly performanceTracker: IPerformanceTracker;

  /**
   * Creates a new API service instance
   *
   * This constructor initializes the API service with configuration options.
   * It merges provided configuration with default values from the app config
   * && sets up the abort controller for request cancellation.
   *
   * @param {Partial<ApiExtendedConfig>} [config={}] - Optional configuration overrides
   * @since 1.0.0
   */
  constructor(config: Partial<ApiExtendedConfig> = {}) {
    const baseConfig = {
      baseUrl: appConfig.api.baseUrl,
      timeout: appConfig.api.timeout,
      retryAttempts: appConfig.api.retryAttempts,
      retryDelay: appConfig.api.retryDelay,
      enableCaching: appConfig.api.enableCaching,
      cacheMaxAgeSeconds: appConfig.api.cacheMaxAgeSeconds,
      userAgent: appConfig.api.userAgent,
      endpoints: appConfig.api.endpoints,
      ...config
    } satisfies ApiExtendedConfig;

    this.config = baseConfig;

    /** Initialize performance tracker */
    this.performanceTracker = {
      trackOperation: <T>(operation: string, function_: () => T): T => {
        const start = performance.now();

        try {
          const result = function_();

          this.recordPerformanceMetric(operation, performance.now() - start);

          return result;
        } catch (error) {
          this.recordPerformanceMetric(operation, performance.now() - start, {
            error: true
          });

          throw error;
        }
      },
      trackAsyncOperation: async <T>(
        operation: string,
        function_: () => Promise<T>
      ): Promise<T> => {
        const start = performance.now();

        try {
          const result = await function_();

          this.recordPerformanceMetric(operation, performance.now() - start);

          return result;
        } catch (error) {
          this.recordPerformanceMetric(operation, performance.now() - start, {
            error: true
          });

          throw error;
        }
      },
      getMetrics: (): readonly PerformanceMetrics[] => this.performanceMetrics,
      clearMetrics: (): void => {
        this.performanceMetrics.length = 0;
      }
    };
  }

  /**
   * Fetches pilot data with enhanced error handling && resilience
   *
   * This method fetches pilot data from the API with comprehensive error handling,
   * retry logic, && circuit breaker patterns for improved reliability.
   *
   * Features:
   * - Automatic retry with exponential backoff
   * - Circuit breaker pattern for fault tolerance
   * - Request timeout handling
   * - Comprehensive error categorization
   * - Performance monitoring && metrics
   * - Data validation && transformation
   *
   * @returns {Promise<readonly PilotWithComputedProps[]>} Promise resolving to pilot data
   * @throws {ApiError} When API request fails after all retries
   * @since 1.0.0
   */
  public async fetchPilots(): Promise<readonly PilotWithComputedProps[]> {
    return this.performanceTracker.trackAsyncOperation(
      'fetchPilots',
      async () => {
        const startTime = performance.now();

        try {
          /** Check circuit breaker state */
          if (this.isCircuitBreakerOpen()) {
            throw new ApiError(
              'Service temporarily unavailable due to recent failures',
              503,
              this.config.endpoints.pilots,
              true
            );
          }

          const response = await this.fetchWithRetry(
            this.config.endpoints.pilots
          );
          const pilots =
            await this.parseJsonResponse<PilotsApiResponse>(response);

          /** Validate && transform pilot data */
          this.validatePilotsResponse(pilots);

          const transformedPilots = pilots.map(this.transformPilot);

          /** Record success && reset circuit breaker */
          this.recordSuccess();
          this.recordPerformanceMetric(
            'fetchPilots',
            performance.now() - startTime
          );

          return transformedPilots;
        } catch (error) {
          /** Record failure && potentially open circuit breaker */
          this.recordFailure();
          this.recordPerformanceMetric(
            'fetchPilots',
            performance.now() - startTime,
            { error: true }
          );

          throw this.createAppError(error, this.config.endpoints.pilots);
        }
      }
    );
  }

  /**
   * Performs HTTP requests with automatic retry logic
   *
   * This method handles HTTP requests with configurable retry attempts and
   * delays. It includes timeout handling, proper headers, && error categorization.
   * The method will retry failed requests up to the configured number of attempts
   * with exponential backoff delays.
   *
   * Features:
   * - Configurable retry attempts && delays
   * - Request timeout with AbortController
   * - Proper HTTP headers including caching
   * - Error categorization for different failure types
   * - Exponential backoff between retries
   *
   * @param {string} url - The URL to fetch
   * @returns {Promise<Response>} Promise resolving to the HTTP response
   * @throws {Error} When all retry attempts fail
   * @since 1.0.0
   */
  private async fetchWithRetry(url: string): Promise<Response> {
    let lastError: Error | undefined;

    for (let attempt = 1; attempt <= this.config.retryAttempts; attempt++) {
      const controller = new AbortController();
      this.activeControllers.add(controller);

      /** Set timeout for request */
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, this.config.timeout);

      try {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            'Cache-Control': this.config.enableCaching
              ? `max-age=${appConfig.api.cacheMaxAgeSeconds}`
              : 'no-cache',
            'User-Agent': appConfig.api.userAgent
          }
        });

        if (!response.ok) {
          throw new ApiError(
            `HTTP ${response.status}: ${response.statusText}`,
            response.status,
            url,
            response.status >= 500
          );
        }

        return response;
      } catch (error) {
        /** Do not retry on known non-retryable API errors (e.g., 4xx) */
        if (error instanceof ApiError && error.status && error.status < 500) {
          throw error;
        }

        /** Normalize AbortError/timeouts as retryable network errors */
        lastError =
          error instanceof Error &&
          (error.name === 'AbortError' || /aborted|abort/iu.test(error.message))
            ? new Error('Request timed out')
            : (error as Error);

        if (attempt < this.config.retryAttempts) {
          await this.sleep(this.config.retryDelay * attempt);
        }
      } finally {
        clearTimeout(timeoutId);

        this.activeControllers.delete(controller);
      }
    }

    throw lastError || new Error('All retry attempts failed');
  }

  /**
   * Parses JSON response with error handling
   *
   * This method safely parses JSON responses from HTTP requests. It includes
   * proper error handling for malformed JSON && provides type-safe parsing
   * with TypeScript generics.
   *
   * @template T - The expected type of the parsed JSON
   * @param {Response} response - The HTTP response to parse
   * @returns {Promise<T>} Promise resolving to the parsed JSON data
   * @throws {ValidationError} When JSON parsing fails
   * @since 1.0.0
   */
  private async parseJsonResponse<T>(response: Response): Promise<T> {
    try {
      const text = await response.text();
      return JSON.parse(text) as T;
    } catch (error) {
      throw {
        type: 'validation',
        message: 'Invalid JSON response from server',
        field: 'response',
        value: error
      } satisfies ValidationError;
    }
  }

  /**
   * Validates the pilots response data
   *
   * This method performs runtime validation of the API response to ensure
   * it matches the expected structure. It uses type guards to verify that
   * the response is a valid array of pilot objects.
   *
   * @param {unknown} pilots - The response data to validate
   * @throws {ValidationError} When validation fails
   * @since 1.0.0
   */
  private validatePilotsResponse(
    pilots: unknown
  ): asserts pilots is PilotsApiResponse {
    if (!isPilotsArray(pilots)) {
      throw {
        type: 'validation',
        message: 'Invalid pilots data structure',
        field: 'pilots',
        value: pilots
      } satisfies ValidationError;
    }

    if (pilots.length === 0) {
      throw {
        type: 'validation',
        message: 'No pilots data received',
        field: 'pilots',
        value: pilots
      } satisfies ValidationError;
    }

    const invalidPilots = pilots.filter(pilot => !this.isValidPilotData(pilot));

    if (invalidPilots.length > 0) {
      throw {
        type: 'validation',
        message: `Invalid pilot data found: ${invalidPilots.length} entries`,
        field: 'pilots',
        value: invalidPilots
      } satisfies ValidationError;
    }
  }

  /**
   * Validates individual pilot data
   *
   * This method checks if a single pilot object has valid data. It verifies
   * that all required fields are present && have appropriate values.
   *
   * @param {Pilot} pilot - The pilot data to validate
   * @returns {boolean} True if the pilot data is valid
   * @since 1.0.0
   */
  private isValidPilotData(pilot: Pilot): boolean {
    return (
      typeof pilot.first === 'string' &&
      pilot.first.trim().length > 0 &&
      typeof pilot.last === 'string' &&
      pilot.last.trim().length > 0 &&
      typeof pilot.serial === 'string' &&
      pilot.serial.trim().length > 0 &&
      typeof pilot.callsign === 'string' &&
      pilot.callsign.trim().length > 0
    );
  }

  /**
   * Transforms pilot data to include computed properties
   *
   * This method converts raw pilot data from the API into the enhanced
   * PilotWithComputedProps format. It adds computed properties like fullName
   * && searchableText that are used throughout the application.
   *
   * @param {Pilot} pilot - The raw pilot data to transform
   * @returns {PilotWithComputedProps} The enhanced pilot data
   * @since 1.0.0
   */
  private transformPilot = (pilot: Pilot): PilotWithComputedProps => {
    const fullName = `${pilot.first} ${pilot.last}`;
    const searchableText =
      `${fullName} ${pilot.callsign} ${pilot.serial}`.toLowerCase();

    return {
      ...pilot,
      fullName,
      searchableText
    };
  };

  /**
   * Creates standardized application errors from various error types
   *
   * This method converts different types of errors into the standardized
   * AppError format used throughout the application. It categorizes errors
   * based on their type && provides appropriate metadata.
   *
   * @param {unknown} error - The error to convert
   * @param {string} _endpoint - The endpoint that caused the error
   * @returns {AppError} The standardized application error
   * @since 1.0.0
   */
  private createAppError(error: unknown, _endpoint: string): AppError {
    if (error instanceof ApiError) {
      return error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      return {
        type: 'network',
        message: 'Network error: Unable to connect to server',
        retryable: true,
        statusCode: 0
      } satisfies NetworkError;
    }

    if (error instanceof Error) {
      return {
        type: 'network',
        message: error.message,
        retryable: true
      } satisfies NetworkError;
    }

    return {
      type: 'unknown',
      message: 'An unexpected error occurred during API request',
      originalError: error
    } satisfies UnknownError;
  }

  /**
   * Records performance metrics for API operations
   *
   * This method stores performance measurements for API operations with
   * automatic memory management. It prevents memory leaks by limiting
   * the number of stored metrics && removes old entries when needed.
   *
   * @param {string} operation - Name of the operation
   * @param {number} duration - Duration in milliseconds
   * @param {Record<string, unknown>} [metadata] - Optional metadata
   * @since 1.0.0
   */
  private recordPerformanceMetric(
    operation: string,
    duration: number,
    metadata?: Record<string, unknown>
  ): void {
    this.performanceMetrics.push({
      operation,
      duration,
      timestamp: new Date(),
      metadata: metadata ?? {}
    });

    /** Memory leak prevention */
    if (this.performanceMetrics.length > 1000) {
      this.performanceMetrics.splice(0, this.performanceMetrics.length - 1000);
    }
  }

  /**
   * Gets all collected performance metrics
   *
   * This method returns a copy of all collected performance metrics.
   * The returned array is immutable to prevent external modification.
   *
   * @returns {readonly PerformanceMetrics[]} Array of performance metrics
   * @since 1.0.0
   */
  public getPerformanceMetrics(): readonly PerformanceMetrics[] {
    return [...this.performanceMetrics];
  }

  /**
   * Gets the average response time for a specific operation
   *
   * This method calculates the average response time for a given operation
   * based on collected performance metrics. It filters metrics by operation
   * name && calculates the mean duration.
   *
   * @param {string} operation - Name of the operation to calculate average for
   * @returns {number} Average response time in milliseconds, || 0 if no data
   * @since 1.0.0
   */
  public getAverageResponseTime(operation: string): number {
    const operationMetrics = this.performanceMetrics.filter(
      metric => metric.operation === operation
    );

    if (operationMetrics.length === 0) {
      return 0;
    }

    const totalDuration = operationMetrics.reduce(
      (sum, metric) => sum + metric.duration,
      0
    );

    return totalDuration / operationMetrics.length;
  }

  /**
   * Utility method to create delays for retry logic
   *
   * This method creates a promise that resolves after the specified
   * number of milliseconds. It's used in the retry logic to create
   * delays between retry attempts.
   *
   * @param {number} ms - Number of milliseconds to wait
   * @returns {Promise<void>} Promise that resolves after the delay
   * @since 1.0.0
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Cleans up resources && cancels pending requests
   *
   * This method performs cleanup operations including canceling any
   * pending HTTP requests && clearing performance metrics. It should
   * be called when the service is no longer needed to prevent memory
   * leaks && hanging requests.
   *
   * @since 1.0.0
   */
  public destroy(): void {
    /** Abort any in-flight requests and clear performance data */
    for (const controller of this.activeControllers) {
      controller.abort();
    }

    this.activeControllers.clear();
    this.performanceMetrics.length = 0;
  }

  /**
   * Circuit breaker implementation for fault tolerance
   *
   * This method implements a circuit breaker pattern to prevent cascading
   * failures && improve system resilience.
   *
   * @returns {boolean} True if circuit breaker is open (blocking requests)
   * @since 1.0.0
   */
  private isCircuitBreakerOpen(): boolean {
    const now = Date.now();
    const failureThreshold = 5;
    const timeoutMs = 30000;

    /** Clean old failures */
    this.failureHistory = this.failureHistory.filter(
      timestamp => now - timestamp < timeoutMs
    );

    /** Check if we've exceeded the failure threshold */
    if (this.failureHistory.length >= failureThreshold) {
      return true;
    }

    return false;
  }

  /**
   * Records a successful API call
   *
   * This method records successful API calls && resets the circuit breaker
   * state to allow normal operation.
   *
   * @since 1.0.0
   */
  private recordSuccess(): void {
    this.failureHistory = [];
  }

  /**
   * Records a failed API call
   *
   * This method records failed API calls && may trigger the circuit breaker
   * if too many failures occur in a short time period.
   *
   * @since 1.0.0
   */
  private recordFailure(): void {
    this.failureHistory.push(Date.now());
  }
}
