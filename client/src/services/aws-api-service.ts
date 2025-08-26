/**
 * @fileoverview AWS-optimized API service for CloudFront + S3
 *
 * This module provides an AWS-optimized API service that extends the base ApiService
 * with CloudFront-specific optimizations, S3 fallback capabilities, and enhanced
 * monitoring for AWS infrastructure.
 *
 * Key features:
 * - CloudFront edge caching optimization
 * - S3 direct fallback for reliability
 * - AWS-specific error handling
 * - CDN performance metrics
 * - Cache hit rate monitoring
 *
 * @module aws-api-service
 * @author Sterling Baldwin
 * @version 1.0.0
 */

import { ApiError } from '../types';
import { ApiService } from './api-service';

import type {
  ApiExtendedConfig,
  PerformanceMetrics,
  PilotWithComputedProps,
  PilotsApiResponse
} from '../types';

/**
 * AWS-optimized API service with CloudFront support
 *
 * This service extends the base ApiService with AWS-specific optimizations
 * including CloudFront cache handling, S3 fallback mechanisms, and enhanced
 * performance monitoring for CDN metrics.
 *
 * Features:
 * - CloudFront edge caching optimization
 * - S3 direct fallback capability
 * - Enhanced error handling for AWS services
 * - Performance monitoring for CDN metrics
 * - Cache hit rate tracking
 * - Response source identification
 *
 * @class AwsApiService
 * @extends {ApiService}
 * @since 1.0.0
 */
export class AwsApiService extends ApiService {
  /** S3 direct access URL for fallback */
  private readonly s3DirectUrl?: string;

  /** CloudFront-specific metrics */
  private cloudFrontMetrics: {
    cacheHits: number;
    cacheMisses: number;
    totalRequests: number;
    s3Fallbacks: number;
  } = {
    cacheHits: 0,
    cacheMisses: 0,
    totalRequests: 0,
    s3Fallbacks: 0
  };

  /**
   * Creates a new AWS API service instance
   *
   * This constructor initializes the AWS-optimized API service with CloudFront
   * and S3 configurations. It automatically configures S3 direct access as a
   * fallback mechanism when the AWS_S3_BUCKET environment variable is available.
   *
   * @param {Partial<ApiExtendedConfig>} [config={}] - Optional configuration overrides
   * @since 1.0.0
   */
  constructor(config: Partial<ApiExtendedConfig> = {}) {
    super(config);

    // Configure S3 direct access as fallback
    const s3Bucket = process.env.AWS_S3_BUCKET;
    if (s3Bucket) {
      this.s3DirectUrl = `https://${s3Bucket}.s3.amazonaws.com`;
      console.log(
        `AwsApiService: S3 fallback configured for bucket: ${s3Bucket}`
      );
    } else {
      console.warn(
        'AwsApiService: AWS_S3_BUCKET not configured, S3 fallback unavailable'
      );
    }
  }

  /**
   * Fetch pilots with CloudFront optimization
   *
   * This method extends the base fetchPilots method with CloudFront-specific
   * optimizations and S3 fallback capabilities. It tracks CDN performance
   * metrics and handles AWS-specific error scenarios.
   *
   * @returns {Promise<readonly PilotWithComputedProps[]>} Promise resolving to pilot data
   * @throws {ApiError} When both CloudFront and S3 fallback fail
   * @since 1.0.0
   */
  public async fetchPilots(): Promise<readonly PilotWithComputedProps[]> {
    return this.performanceTracker.trackAsyncOperation(
      'fetchPilots',
      async () => {
        const startTime = performance.now();

        try {
          // Check circuit breaker state
          if (this.isCircuitBreakerOpen()) {
            throw new ApiError(
              'Service temporarily unavailable due to recent failures',
              503,
              this.config.endpoints.pilots,
              true
            );
          }

          const response = await this.fetchWithCloudFrontOptimization(
            this.config.endpoints.pilots
          );

          const pilots =
            await this.parseJsonResponse<PilotsApiResponse>(response);

          // Validate pilot data
          this.validatePilotsResponse(pilots);

          const transformedPilots = pilots.map(this.transformPilot);

          // Record success and reset circuit breaker
          this.recordSuccess();

          // Track CloudFront-specific metrics
          const cacheHit = this.isCacheHit(response);
          const responseSource = this.getResponseSource(response);

          this.updateCloudFrontMetrics(cacheHit, responseSource === 's3');

          this.recordPerformanceMetric(
            'fetchPilots',
            performance.now() - startTime,
            {
              cacheHit,
              source: responseSource,
              awsOptimized: true
            }
          );

          return transformedPilots;
        } catch (error) {
          // Record failure and potentially open circuit breaker
          this.recordFailure();
          this.recordPerformanceMetric(
            'fetchPilots',
            performance.now() - startTime,
            { error: true, awsOptimized: true }
          );

          throw this.createAppError(error, this.config.endpoints.pilots);
        }
      }
    );
  }

  /**
   * Optimized fetch with CloudFront and S3 fallback
   *
   * This method implements a two-tier fallback strategy:
   * 1. Primary: CloudFront CDN for optimal performance
   * 2. Fallback: Direct S3 access for reliability
   *
   * @param {string} url - The API endpoint URL to fetch
   * @returns {Promise<Response>} Promise resolving to HTTP response
   * @throws {Error} When both CloudFront and S3 access fail
   * @private
   * @since 1.0.0
   */
  private async fetchWithCloudFrontOptimization(
    url: string
  ): Promise<Response> {
    this.cloudFrontMetrics.totalRequests++;

    try {
      // Try CloudFront first
      const response = await this.fetchWithRetry(url);

      // If CloudFront returns a server error, try S3 direct
      if (!response.ok && response.status >= 500 && this.s3DirectUrl) {
        console.warn(
          `AwsApiService: CloudFront error ${response.status}, trying S3 direct...`
        );
        return await this.fetchFromS3Direct(url);
      }

      return response;
    } catch (error) {
      // If CloudFront fails completely, try S3 direct
      if (this.s3DirectUrl) {
        console.warn(
          'AwsApiService: CloudFront failed, trying S3 direct...',
          error
        );
        return await this.fetchFromS3Direct(url);
      }

      throw error;
    }
  }

  /**
   * Direct S3 access as fallback mechanism
   *
   * This method provides direct access to S3 when CloudFront is unavailable
   * or experiencing issues. It maintains the same timeout and error handling
   * patterns as the primary CloudFront access.
   *
   * @param {string} url - The API endpoint URL to fetch from S3
   * @returns {Promise<Response>} Promise resolving to HTTP response from S3
   * @throws {Error} When S3 direct access fails or is not configured
   * @private
   * @since 1.0.0
   */
  private async fetchFromS3Direct(url: string): Promise<Response> {
    if (!this.s3DirectUrl) {
      throw new ApiError(
        'S3 direct access not configured - set AWS_S3_BUCKET environment variable',
        503,
        url
      );
    }

    this.cloudFrontMetrics.s3Fallbacks++;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const s3Url = `${this.s3DirectUrl}${url}`;
      console.log(`AwsApiService: Fetching from S3 direct: ${s3Url}`);

      const response = await fetch(s3Url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': this.config.userAgent
          // S3 doesn't require additional headers for public access
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new ApiError(
          `S3 direct access failed: HTTP ${response.status}`,
          response.status,
          s3Url
        );
      }

      console.log('AwsApiService: S3 direct access successful');
      return response;
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError(
        `S3 direct access error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        503,
        url
      );
    }
  }

  /**
   * Check if response came from CloudFront cache
   *
   * This method analyzes response headers to determine if the response
   * was served from CloudFront's edge cache, which is crucial for
   * performance monitoring and cache hit rate calculations.
   *
   * @param {Response} response - The HTTP response to analyze
   * @returns {boolean} True if response came from CloudFront cache
   * @private
   * @since 1.0.0
   */
  private isCacheHit(response: Response): boolean {
    const cacheStatus = response.headers.get('x-cache');
    const cfCacheStatus = response.headers.get('cloudfront-cache-status');

    return (
      (cacheStatus?.includes('Hit') || cfCacheStatus?.includes('Hit')) ?? false
    );
  }

  /**
   * Determine response source (CloudFront, S3, etc.)
   *
   * This method analyzes response headers to identify the source of the
   * response, which helps with debugging and performance optimization.
   *
   * @param {Response} response - The HTTP response to analyze
   * @returns {string} The identified response source
   * @private
   * @since 1.0.0
   */
  private getResponseSource(response: Response): string {
    const server = response.headers.get('server');
    const cacheStatus = response.headers.get('x-cache');
    const cfHeaders = response.headers.get('x-amz-cf-id');

    if (cfHeaders || cacheStatus) return 'cloudfront';
    if (server?.includes('AmazonS3')) return 's3';
    return 'unknown';
  }

  /**
   * Update CloudFront-specific metrics
   *
   * This method tracks CloudFront performance metrics including cache
   * hit rates and fallback usage for monitoring and optimization.
   *
   * @param {boolean} cacheHit - Whether the request was a cache hit
   * @param {boolean} s3Fallback - Whether S3 fallback was used
   * @private
   * @since 1.0.0
   */
  private updateCloudFrontMetrics(
    cacheHit: boolean,
    s3Fallback: boolean
  ): void {
    if (cacheHit) {
      this.cloudFrontMetrics.cacheHits++;
    } else {
      this.cloudFrontMetrics.cacheMisses++;
    }
  }

  /**
   * Get CloudFront-specific performance metrics
   *
   * This method returns comprehensive CloudFront performance metrics
   * including cache hit rates, response times, and error rates for
   * monitoring and optimization purposes.
   *
   * @returns {object} CloudFront performance metrics
   * @public
   * @since 1.0.0
   */
  public getCloudFrontMetrics() {
    const baseMetrics = this.getPerformanceMetrics();

    return {
      totalRequests: this.cloudFrontMetrics.totalRequests,
      cacheHitRate: this.calculateCacheHitRate(),
      averageResponseTime: this.getAverageResponseTime('fetchPilots'),
      errorRate: this.calculateErrorRate(baseMetrics),
      s3FallbackRate: this.calculateS3FallbackRate(),
      cacheHits: this.cloudFrontMetrics.cacheHits,
      cacheMisses: this.cloudFrontMetrics.cacheMisses,
      s3Fallbacks: this.cloudFrontMetrics.s3Fallbacks
    };
  }

  /**
   * Calculate cache hit rate percentage
   *
   * @returns {number} Cache hit rate as percentage (0-100)
   * @private
   * @since 1.0.0
   */
  private calculateCacheHitRate(): number {
    const totalCacheRequests =
      this.cloudFrontMetrics.cacheHits + this.cloudFrontMetrics.cacheMisses;
    if (totalCacheRequests === 0) return 0;

    return (this.cloudFrontMetrics.cacheHits / totalCacheRequests) * 100;
  }

  /**
   * Calculate error rate percentage
   *
   * @param {PerformanceMetrics[]} metrics - Performance metrics array
   * @returns {number} Error rate as percentage (0-100)
   * @private
   * @since 1.0.0
   */
  private calculateErrorRate(metrics: PerformanceMetrics[]): number {
    if (metrics.length === 0) return 0;

    const errors = metrics.filter(m => m.metadata?.error).length;
    return (errors / metrics.length) * 100;
  }

  /**
   * Calculate S3 fallback rate percentage
   *
   * @returns {number} S3 fallback rate as percentage (0-100)
   * @private
   * @since 1.0.0
   */
  private calculateS3FallbackRate(): number {
    if (this.cloudFrontMetrics.totalRequests === 0) return 0;

    return (
      (this.cloudFrontMetrics.s3Fallbacks /
        this.cloudFrontMetrics.totalRequests) *
      100
    );
  }

  /**
   * Reset CloudFront metrics
   *
   * This method resets all CloudFront-specific metrics, useful for
   * testing or periodic metric collection.
   *
   * @public
   * @since 1.0.0
   */
  public resetCloudFrontMetrics(): void {
    this.cloudFrontMetrics = {
      cacheHits: 0,
      cacheMisses: 0,
      totalRequests: 0,
      s3Fallbacks: 0
    };
  }

  /**
   * Get detailed AWS infrastructure status
   *
   * This method provides comprehensive status information about the
   * AWS infrastructure including CloudFront and S3 configuration.
   *
   * @returns {object} AWS infrastructure status
   * @public
   * @since 1.0.0
   */
  public getAwsStatus() {
    return {
      cloudFrontConfigured: this.config.baseUrl.includes('cloudfront.net'),
      s3FallbackConfigured: !!this.s3DirectUrl,
      s3Bucket: process.env.AWS_S3_BUCKET || 'not configured',
      distributionId:
        process.env.AWS_CLOUDFRONT_DISTRIBUTION_ID || 'not configured',
      baseUrl: this.config.baseUrl,
      metrics: this.getCloudFrontMetrics()
    };
  }
}
