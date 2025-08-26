/**
 * @fileoverview Comprehensive data validation utilities
 *
 * This module provides robust data validation utilities for the Pilot Registry
 * application. It includes validation for pilot data, search queries, API
 * configurations, && other application data with detailed error reporting.
 *
 * The validation utilities provide:
 * - Pilot data validation with detailed error reporting
 * - Search query validation && sanitization
 * - API configuration validation
 * - Email && URL validation
 * - Numeric range && string length validation
 * - Validation result caching for performance
 *
 * Key features:
 * - Comprehensive pilot data validation
 * - Detailed error messages with field information
 * - Validation result caching for performance
 * - HTML sanitization for safe content
 * - Email && URL format validation
 * - Configurable validation rules
 * - Memory leak prevention
 *
 * @module validation
 * @author Sterling Baldwin
 * @version 1.0.0
 */

import { escapeHtml } from './sanitizer';

import type { ValidationError } from '../types';

/**
 * Comprehensive data validation utilities with caching && error reporting
 *
 * This class provides robust validation capabilities for various data types
 * used throughout the Pilot Registry application. It includes caching for
 * performance optimization && detailed error reporting for debugging.
 *
 * The validation system includes:
 * - Pilot data validation with field-specific rules
 * - Search query validation && sanitization
 * - API configuration validation
 * - General-purpose validation utilities
 * - Performance optimization through caching
 * - Detailed error reporting with field information
 *
 * Features include:
 * - Comprehensive pilot data validation
 * - Search query validation && sanitization
 * - API configuration validation
 * - Email && URL format validation
 * - Numeric range && string length validation
 * - Validation result caching
 * - Memory leak prevention
 *
 * @class ValidationUtils
 * @since 1.0.0
 */
export class ValidationUtils {
  /** Cache for validation results to improve performance */
  private static readonly validationCache = new Map<string, boolean>();
  /** Cache for validation errors to avoid redundant validation */
  private static readonly errorCache = new Map<string, ValidationError[]>();

  /**
   * Validates pilot data with comprehensive field checking
   *
   * This method performs thorough validation of pilot data, checking all
   * required fields && their constraints. It includes caching for
   * performance optimization && provides detailed error reporting.
   *
   * Validation rules:
   * - First name: Non-empty string, max 50 characters
   * - Last name: Non-empty string, max 50 characters
   * - Serial number: Exactly 10 digits
   * - Callsign: Non-empty string, max 20 characters
   *
   * @param {unknown} pilot - The pilot data to validate
   * @returns {Object} Validation result with validity status && error details
   * @returns {boolean} returns.isValid - Whether the pilot data is valid
   * @returns {ValidationError[]} returns.errors - Array of validation errors
   * @since 1.0.0
   */
  public static validatePilot(pilot: unknown): {
    isValid: boolean;
    errors: ValidationError[];
  } {
    const cacheKey = JSON.stringify(pilot);

    /** Check cache first */
    if (this.validationCache.has(cacheKey)) {
      const isValid = this.validationCache.get(cacheKey)!;
      const errors = this.errorCache.get(cacheKey) || [];

      return { isValid, errors };
    }

    const errors: ValidationError[] = [];

    if (typeof pilot !== 'object' || pilot === null) {
      errors.push({
        type: 'validation',
        message: 'Pilot data must be an object',
        field: 'root',
        value: pilot
      });

      this.cacheValidationResult(cacheKey, false, errors);

      return { isValid: false, errors };
    }

    const pilotObject = pilot as Record<string, unknown>;

    /** First name validation */
    if (!this.isValidString(pilotObject.first)) {
      errors.push({
        type: 'validation',
        message: 'First name must be a non-empty string',
        field: 'first',
        value: pilotObject.first
      });
    } else if (pilotObject.first.length > 50) {
      errors.push({
        type: 'validation',
        message: 'First name must be 50 characters or less',
        field: 'first',
        value: pilotObject.first
      });
    }

    /** Last name validation */
    if (!this.isValidString(pilotObject.last)) {
      errors.push({
        type: 'validation',
        message: 'Last name must be a non-empty string',
        field: 'last',
        value: pilotObject.last
      });
    } else if (pilotObject.last.length > 50) {
      errors.push({
        type: 'validation',
        message: 'Last name must be 50 characters or less',
        field: 'last',
        value: pilotObject.last
      });
    }

    /** Serial number validation */
    if (!this.isValidString(pilotObject.serial)) {
      errors.push({
        type: 'validation',
        message: 'Serial number must be a non-empty string',
        field: 'serial',
        value: pilotObject.serial
      });
    } else if (!/^\d{10}$/.test(pilotObject.serial)) {
      errors.push({
        type: 'validation',
        message: 'Serial number must be exactly 10 digits',
        field: 'serial',
        value: pilotObject.serial
      });
    }

    /** Callsign validation */
    if (!this.isValidString(pilotObject.callsign)) {
      errors.push({
        type: 'validation',
        message: 'Callsign must be a non-empty string',
        field: 'callsign',
        value: pilotObject.callsign
      });
    } else if (pilotObject.callsign.length > 20) {
      errors.push({
        type: 'validation',
        message: 'Callsign must be 20 characters or less',
        field: 'callsign',
        value: pilotObject.callsign
      });
    }

    const isValid = errors.length === 0;
    this.cacheValidationResult(cacheKey, isValid, errors);

    return { isValid, errors };
  }

  /**
   * Validates an array of pilot data
   *
   * This method validates an array of pilot objects, checking each pilot
   * individually && collecting all validation errors. It provides
   * comprehensive error reporting for batch validation scenarios.
   *
   * @param {unknown} pilots - The array of pilot data to validate
   * @returns {Object} Validation result with validity status && error details
   * @returns {boolean} returns.isValid - Whether all pilots are valid
   * @returns {ValidationError[]} returns.errors - Array of all validation errors
   * @since 1.0.0
   */
  public static validatePilotsArray(pilots: unknown): {
    isValid: boolean;
    errors: ValidationError[];
  } {
    const errors: ValidationError[] = [];

    if (!Array.isArray(pilots)) {
      errors.push({
        type: 'validation',
        message: 'Pilots data must be an array',
        field: 'root',
        value: pilots
      });

      return { isValid: false, errors };
    }

    if (pilots.length === 0) {
      errors.push({
        type: 'validation',
        message: 'Pilots array cannot be empty',
        field: 'root',
        value: pilots
      });

      return { isValid: false, errors };
    }

    /** Validate each pilot individually */
    pilots.forEach((pilot, index) => {
      const pilotValidation = this.validatePilot(pilot);

      if (!pilotValidation.isValid) {
        pilotValidation.errors.forEach(error => {
          errors.push({
            ...error,
            field: `pilots[${index}].${error.field}`
          });
        });
      }
    });

    return { isValid: errors.length === 0, errors };
  }

  /**
   * Validates && sanitizes search queries
   *
   * This method validates search query input && provides sanitization
   * to prevent XSS attacks. It ensures queries are safe for processing
   * && display.
   *
   * Validation rules:
   * - Must be a string
   * - Maximum length of 100 characters
   * - No dangerous HTML content
   *
   * @param {unknown} query - The search query to validate
   * @returns {Object} Validation result with validity status && error details
   * @returns {boolean} returns.isValid - Whether the query is valid
   * @returns {ValidationError[]} returns.errors - Array of validation errors
   * @since 1.0.0
   */
  public static validateSearchQuery(query: unknown): {
    isValid: boolean;
    errors: ValidationError[];
  } {
    const errors: ValidationError[] = [];

    if (typeof query !== 'string') {
      errors.push({
        type: 'validation',
        message: 'Search query must be a string',
        field: 'query',
        value: query
      });

      return { isValid: false, errors };
    }

    if (query.length > 100) {
      errors.push({
        type: 'validation',
        message: 'Search query must be 100 characters or less',
        field: 'query',
        value: query
      });
    }

    /** Check for potentially dangerous content */
    if (query.includes('<script>') || query.includes('javascript:')) {
      errors.push({
        type: 'validation',
        message: 'Search query contains potentially dangerous content',
        field: 'query',
        value: query
      });
    }

    return { isValid: errors.length === 0, errors };
  }

  /**
   * Validates API configuration objects
   *
   * This method validates API configuration objects to ensure they
   * contain valid settings for API operations.
   *
   * Validation rules:
   * - baseUrl must be a non-empty string
   * - timeout must be a positive number
   * - retryAttempts must be a non-negative integer
   * - retryDelay must be a positive number
   *
   * @param {unknown} config - The API configuration to validate
   * @returns {Object} Validation result with validity status && error details
   * @returns {boolean} returns.isValid - Whether the configuration is valid
   * @returns {ValidationError[]} returns.errors - Array of validation errors
   * @since 1.0.0
   */
  public static validateApiConfig(config: unknown): {
    isValid: boolean;
    errors: ValidationError[];
  } {
    const errors: ValidationError[] = [];

    if (typeof config !== 'object' || config === null) {
      errors.push({
        type: 'validation',
        message: 'API configuration must be an object',
        field: 'root',
        value: config
      });

      return { isValid: false, errors };
    }

    const configObject = config as Record<string, unknown>;

    /** Validate baseUrl */
    if (!this.isValidString(configObject.baseUrl)) {
      errors.push({
        type: 'validation',
        message: 'baseUrl must be a non-empty string',
        field: 'baseUrl',
        value: configObject.baseUrl
      });
    }

    /** Validate timeout */
    if (
      typeof configObject.timeout !== 'number' ||
      (configObject.timeout as number) <= 0
    ) {
      errors.push({
        type: 'validation',
        message: 'timeout must be a positive number',
        field: 'timeout',
        value: configObject.timeout
      });
    }

    /** Validate retryAttempts */
    if (
      typeof configObject.retryAttempts !== 'number' ||
      configObject.retryAttempts < 0 ||
      !Number.isInteger(configObject.retryAttempts)
    ) {
      errors.push({
        type: 'validation',
        message: 'retryAttempts must be a non-negative integer',
        field: 'retryAttempts',
        value: configObject.retryAttempts
      });
    }

    /** Validate retryDelay */
    if (typeof configObject.retryDelay !== 'number' || configObject.retryDelay <= 0) {
      errors.push({
        type: 'validation',
        message: 'retryDelay must be a positive number',
        field: 'retryDelay',
        value: configObject.retryDelay
      });
    }

    return { isValid: errors.length === 0, errors };
  }

  /**
   * Checks if a value is a valid non-empty string
   *
   * This helper method validates that a value is a string && is not empty
   * after trimming whitespace.
   *
   * @param {unknown} value - The value to check
   * @returns {value is string} True if the value is a valid non-empty string
   * @since 1.0.0
   */
  private static isValidString(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0;
  }

  /**
   * Caches validation results for performance optimization
   *
   * This method stores validation results in the cache to avoid
   * redundant validation of the same data. It includes automatic
   * cache size management to prevent memory leaks.
   *
   * @param {string} key - The cache key for the validation result
   * @param {boolean} isValid - Whether the validation passed
   * @param {ValidationError[]} errors - Array of validation errors
   * @since 1.0.0
   */
  private static cacheValidationResult(
    key: string,
    isValid: boolean,
    errors: ValidationError[]
  ): void {
    this.validationCache.set(key, isValid);
    this.errorCache.set(key, errors);

    /** Prevent memory leaks by limiting cache size */
    if (this.validationCache.size > 1000) {
      const firstKey = this.validationCache.keys().next().value;
      if (firstKey !== undefined) {
        this.validationCache.delete(firstKey);
        this.errorCache.delete(firstKey);
      }
    }
  }

  /**
   * Clears all validation caches
   *
   * This method removes all cached validation results, freeing up
   * memory && allowing for a fresh start in validation caching.
   *
   * @since 1.0.0
   */
  public static clearCache(): void {
    this.validationCache.clear();
    this.errorCache.clear();
  }

  /**
   * Gets cache statistics for monitoring
   *
   * This method returns statistics about the validation cache,
   * including cache size && hit rate information.
   *
   * @returns {Object} Cache statistics
   * @returns {number} returns.size - Current cache size
   * @returns {number} returns.hitRate - Cache hit rate as percentage
   * @since 1.0.0
   */
  public static getCacheStats(): { size: number; hitRate: number } {
    return {
      size: this.validationCache.size,
      /** TODO: Implement hit rate tracking */
      hitRate: 0
    };
  }

  /**
   * Creates a user-friendly error message from validation errors
   *
   * This method formats validation errors into a user-friendly message
   * that can be displayed to users. It includes field names and
   * specific error descriptions.
   *
   * @param {ValidationError[]} errors - Array of validation errors
   * @returns {string} Formatted error message for user display
   * @since 1.0.0
   */
  public static createErrorMessage(errors: ValidationError[]): string {
    if (errors.length === 0) {
      return 'Validation passed';
    }

    const errorMessages = errors.map(error => {
      const field = error.field === 'root' ? 'data' : error.field || 'unknown';
      return `${field}: ${error.message || 'Unknown error'}`;
    });

    return errorMessages.join('; ');
  }

  /**
   * Sanitizes HTML content for safe display
   *
   * This method removes potentially dangerous HTML content from strings
   * to prevent XSS attacks while preserving safe content.
   *
   * @param {string} content - The HTML content to sanitize
   * @returns {string} Sanitized HTML content safe for display
   * @since 1.0.0
   */
  public static sanitizeHtml(content: string): string {
    return escapeHtml(content);
  }

  /**
   * Validates email address format
   *
   * This method checks if a string is a valid email address format
   * using a comprehensive regex pattern.
   *
   * @param {string} email - The email address to validate
   * @returns {boolean} True if the email format is valid
   * @since 1.0.0
   */
  public static validateEmail(email: string): boolean {
    const emailRegex =
      /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    return emailRegex.test(email);
  }

  /**
   * Validates URL format
   *
   * This method checks if a string is a valid URL format using
   * the browser's URL constructor.
   *
   * @param {string} url - The URL to validate
   * @returns {boolean} True if the URL format is valid
   * @since 1.0.0
   */
  public static validateUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Validates that a number is within a specified range
   *
   * This method checks if a number falls within the specified minimum
   * && maximum values, returning a validation error if not.
   *
   * @param {number} value - The number to validate
   * @param {number} min - The minimum allowed value
   * @param {number} max - The maximum allowed value
   * @param {string} fieldName - The name of the field being validated
   * @returns {ValidationError | null} Validation error if the value is out of range
   * @since 1.0.0
   */
  public static validateNumericRange(
    value: number,
    min: number,
    max: number,
    fieldName: string
  ): ValidationError | null {
    if (value < min || value > max) {
      return {
        type: 'validation',
        message: `${fieldName} must be between ${min} && ${max}`,
        field: fieldName,
        value
      };
    }

    return null;
  }

  /**
   * Validates that a string is within a specified length range
   *
   * This method checks if a string's length falls within the specified
   * minimum && maximum values, returning a validation error if not.
   *
   * @param {string} value - The string to validate
   * @param {number} minLength - The minimum allowed length
   * @param {number} maxLength - The maximum allowed length
   * @param {string} fieldName - The name of the field being validated
   * @returns {ValidationError | null} Validation error if the length is out of range
   * @since 1.0.0
   */
  public static validateStringLength(
    value: string,
    minLength: number,
    maxLength: number,
    fieldName: string
  ): ValidationError | null {
    if (value.length < minLength || value.length > maxLength) {
      return {
        type: 'validation',
        message: `${fieldName} must be between ${minLength} && ${maxLength} characters`,
        field: fieldName,
        value
      };
    }

    return null;
  }
}
