/**
 * @fileoverview Advanced search utilities with performance optimization
 *
 * This module provides comprehensive search functionality for the Pilot Registry
 * application, including fuzzy search, relevance scoring, result highlighting,
 * && performance optimization features.
 *
 * The search utilities provide:
 * - Fuzzy search with relevance scoring
 * - Search result highlighting
 * - Performance monitoring && caching
 * - Debounced search operations
 * - Memory-efficient search algorithms
 * - Comprehensive result ranking
 *
 * Key features:
 * - Multi-field search (name, callsign, serial)
 * - Fuzzy matching with Levenshtein distance
 * - Relevance scoring based on match type
 * - Result highlighting with HTML sanitization
 * - Performance monitoring && metrics
 * - Intelligent caching with TTL
 * - Debounced operations for performance
 *
 * @module search-utils
 * @author Sterling Baldwin
 * @version 1.0.0
 */

import { appConfig } from '../config';
import { PerformanceMonitor, SearchCache, memoize } from './memoization';
import { escapeHtml, sanitizeHighlightHtml } from './sanitizer';

import type { PilotWithComputedProps, SearchResult } from '../types';

/**
 * Advanced search utilities with scoring && highlighting
 *
 * This class provides comprehensive search functionality for pilot data,
 * including fuzzy search, relevance scoring, result highlighting, &&
 * performance optimization features.
 *
 * The search system includes:
 * - Multi-field search across pilot data
 * - Fuzzy matching with configurable thresholds
 * - Relevance scoring based on match quality
 * - Result highlighting with HTML sanitization
 * - Performance monitoring && caching
 * - Memory-efficient algorithms
 *
 * Features include:
 * - Exact, starts-with, contains, && fuzzy matching
 * - Relevance scoring with multiple factors
 * - Safe HTML highlighting of search terms
 * - Performance monitoring && metrics
 * - Intelligent caching with TTL
 * - Memory leak prevention
 *
 * @class SearchUtils
 * @since 1.0.0
 */
export class SearchUtils {
  /**
   * Search cache for performance optimization
   *
   * This cache stores search results to avoid redundant computations
   * && improve search performance. It includes TTL-based expiration
   * && size limits to prevent memory leaks.
   *
   * @type {SearchCache<SearchResult>}
   * @private
   * @static
   * @since 1.0.0
   */
  private static readonly searchCache = new SearchCache<SearchResult>(
    appConfig.caching.searchUtils.maxSize,
    appConfig.caching.searchUtils.ttlMs
  );

  /**
   * Performance monitor for search operations
   *
   * This monitor tracks performance metrics for search operations,
   * providing insights into search performance && optimization
   * opportunities.
   *
   * @type {PerformanceMonitor}
   * @private
   * @static
   * @since 1.0.0
   */
  private static readonly performanceMonitor = new PerformanceMonitor();

  /**
   * Searches pilots with fuzzy search, relevance scoring, && caching
   *
   * This method performs comprehensive search operations on pilot data,
   * including fuzzy matching, relevance scoring, result highlighting,
   * && performance optimization through caching.
   *
   * The search process includes:
   * 1. Query normalization && validation
   * 2. Cache lookup for existing results
   * 3. Multi-field search across pilot data
   * 4. Relevance scoring && ranking
   * 5. Result highlighting with HTML sanitization
   * 6. Caching of results for future use
   *
   * Search features:
   * - Exact matches (highest priority)
   * - Starts-with matches (high priority)
   * - Contains matches (medium priority)
   * - Fuzzy matches (lower priority)
   * - Relevance scoring based on match type && position
   * - Result ranking by score && alphabetical order
   *
   * @param {readonly PilotWithComputedProps[]} pilots - Array of pilots to search
   * @param {string} query - Search query string
   * @param {number} [maxResults=50] - Maximum number of results to return
   * @returns {readonly SearchResult[]} Array of search results with scores && highlighting
   * @since 1.0.0
   */
  public static searchPilots(
    pilots: readonly PilotWithComputedProps[],
    query: string,
    maxResults: number = 50
  ): readonly SearchResult[] {
    const endTimer = this.performanceMonitor.startTimer('search-pilots');

    try {
      // Safety checks for input validation
      if (!pilots || !Array.isArray(pilots)) {
        return [];
      }

      if (!query || typeof query !== 'string') {
        return pilots.slice(0, maxResults).map(
          pilot =>
            ({
              pilot,
              matchScore: 1,
              highlightedText: sanitizeHighlightHtml(
                escapeHtml(pilot.fullName || '')
              ),
              matchType: 'exact' as const
            }) satisfies SearchResult
        );
      }

      if (!query.trim()) {
        return pilots.slice(0, maxResults).map(
          pilot =>
            ({
              pilot,
              matchScore: 1,
              highlightedText: sanitizeHighlightHtml(
                escapeHtml(pilot.fullName || '')
              ),
              matchType: 'exact' as const
            }) satisfies SearchResult
        );
      }

      /** Check cache first */
      const cacheKey = `${query}:${maxResults}:${pilots.length}`;
      const cached = this.searchCache.get(cacheKey);

      if (cached) {
        return cached;
      }

      const normalizedQuery = query.toLowerCase().trim();
      const results: SearchResult[] = [];

      /** Memoized scoring function used for better performance */
      const memoizedScore = this.memoizedCalculateMatchScore;

      for (const pilot of pilots) {
        /** Safety check for pilot data */
        if (!pilot || typeof pilot !== 'object') {
          continue;
        }

        try {
          const score = memoizedScore(pilot, normalizedQuery) as number;

          if (score > 0) {
            results.push({
              pilot,
              matchScore: score,
              highlightedText: this.memoizedHighlightMatches(
                pilot.fullName || '',
                query
              ) as string,
              matchType: this.determineMatchType(pilot, normalizedQuery)
            } satisfies SearchResult);
          }
        } catch (error) {
          console.warn('Error processing pilot in search:', error, pilot);

          continue;
        }
      }

      /** Sort by relevance score (descending) then by last name */
      const sortedResults = results
        .sort((a, b) => {
          if (a.matchScore !== b.matchScore) {
            return b.matchScore - a.matchScore;
          }

          return a.pilot.last.localeCompare(b.pilot.last);
        })
        .slice(0, maxResults);

      /** Cache the results */
      this.searchCache.set(cacheKey, sortedResults);

      return sortedResults;
    } finally {
      endTimer();
    }
  }

  /**
   * Determines the type of match found for a pilot
   *
   * This method analyzes how a pilot matches the search query &&
   * categorizes the match type. The match type affects the relevance
   * scoring && helps users understand the quality of the match.
   *
   * Match types in order of preference:
   * - exact: Perfect match (highest priority)
   * - starts-w/: Query starts the pilot name (high priority)
   * - contains: Query found within pilot name (medium priority)
   * - fuzzy: Similar match using fuzzy algorithm (lower priority)
   *
   * @param {PilotWithComputedProps} pilot - The pilot to check
   * @param {string} query - The normalized search query
   * @returns {SearchResult['matchType']} The type of match found
   * @since 1.0.0
   */
  private static determineMatchType(
    pilot: PilotWithComputedProps,
    query: string
  ): SearchResult['matchType'] {
    // Safety checks
    if (
      !pilot ||
      !pilot.searchableText ||
      typeof pilot.searchableText !== 'string'
    ) {
      return 'contains';
    }

    if (!query || typeof query !== 'string') {
      return 'contains';
    }

    const searchableText = pilot.searchableText.toLowerCase();

    if (searchableText === query) {
      return 'exact';
    }

    if (searchableText.startsWith(query)) {
      return 'starts-w/';
    }

    if (searchableText.includes(query)) {
      return 'contains';
    }

    /** Fuzzy matching with similarity threshold */
    const similarity = this.calculateSimilarity(searchableText, query);
    if (similarity > 0.7) {
      return 'fuzzy';
    }

    return 'contains';
  }

  /**
   * Calculates a relevance score for a pilot based on search query
   *
   * This method computes a numerical score representing how well a pilot
   * matches the search query. The score is based on multiple factors
   * including match type, position, && field relevance.
   *
   * Scoring factors:
   * - Match type (exact > starts-with > contains > fuzzy)
   * - Field relevance (full name > callsign > serial)
   * - Position in text (earlier matches score higher)
   * - Query length (longer queries get higher scores)
   * - Fuzzy similarity (for fuzzy matches)
   *
   * @param {PilotWithComputedProps} pilot - The pilot to score
   * @param {string} query - The normalized search query
   * @returns {number} Relevance score (higher is better)
   * @since 1.0.0
   */
  private static calculateMatchScore(
    pilot: PilotWithComputedProps,
    query: string
  ): number {
    // Safety checks
    if (
      !pilot ||
      !pilot.searchableText ||
      typeof pilot.searchableText !== 'string'
    ) {
      return 0;
    }

    if (!query || typeof query !== 'string') {
      return 0;
    }

    const searchableText = pilot.searchableText.toLowerCase();
    const fullName = (pilot.fullName || '').toLowerCase();
    const callsign = (pilot.callsign || '').toLowerCase();

    /** Exact match gets highest score */
    if (searchableText === query) {
      return 100;
    }

    /** Starts-with match */
    if (searchableText.startsWith(query)) {
      let score = 80;

      /** Bonus for matching full name */
      if (fullName.startsWith(query)) {
        score += 10;
      }

      /** Bonus for matching callsign */
      if (callsign.startsWith(query)) {
        score += 5;
      }

      return score;
    }

    /** Contains match */
    if (searchableText.includes(query)) {
      let score = 60;

      /** Bonus for matching full name */
      if (fullName.includes(query)) {
        score += 10;
      }

      /** Bonus for matching callsign */
      if (callsign.includes(query)) {
        score += 5;
      }

      /** Position bonus (earlier matches score higher) */
      const position = searchableText.indexOf(query);
      const positionBonus = Math.max(0, 10 - Math.floor(position / 10));
      score += positionBonus;

      return score;
    }

    /** Fuzzy match */
    const similarity = this.calculateSimilarity(searchableText, query);
    if (similarity > 0.7) {
      return Math.floor(similarity * 50);
    }

    return 0;
  }

  /**
   * Calculates similarity between two strings using multiple algorithms
   *
   * This method computes the similarity between two strings using a
   * combination of algorithms including Levenshtein distance &&
   * character-based similarity.
   *
   * The similarity calculation:
   * 1. Normalizes strings to lowercase
   * 2. Calculates Levenshtein distance
   * 3. Computes character-based similarity
   * 4. Combines results for final similarity score
   *
   * @param {string} str1 - First string to compare
   * @param {string} str2 - Second string to compare
   * @returns {number} Similarity score between 0 && 1
   * @since 1.0.0
   */
  private static calculateSimilarity(string1: string, string2: string): number {
    const distance = this.levenshteinDistance(string1, string2);
    const maxLength = Math.max(string1.length, string2.length);
    return 1 - distance / maxLength;
  }

  /**
   * Highlights search terms in text with HTML markup
   *
   * This method adds HTML highlighting to search terms found in text,
   * making it easy for users to see where matches occurred. The
   * highlighting is done safely with HTML sanitization.
   *
   * The highlighting process:
   * 1. Escapes the original text for safety
   * 2. Creates a case-insensitive regex for the query
   * 3. Wraps matches in highlight tags
   * 4. Sanitizes the result to prevent XSS
   *
   * @param {string} text - The text to highlight
   * @param {string} query - The search query to highlight
   * @returns {string} HTML with highlighted search terms
   * @since 1.0.0
   */
  private static highlightMatches(text: string, query: string): string {
    /** Safety checks for input validation */
    if (!text || typeof text !== 'string') {
      return '';
    }

    if (!query || typeof query !== 'string') {
      return escapeHtml(text);
    }

    if (!query.trim()) {
      return escapeHtml(text);
    }

    try {
      const escapedText = escapeHtml(text);
      const escapedQuery = escapeHtml(query);
      const regex = new RegExp(`(${this.escapeRegExp(escapedQuery)})`, 'gi');

      const highlighted = escapedText.replace(
        regex,
        '<mark class="search-highlight">$1</mark>'
      );

      return sanitizeHighlightHtml(highlighted);
    } catch (error) {
      console.warn('Error during text highlighting:', error);

      /** Fallback: return escaped text without highlighting */
      return escapeHtml(text);
    }
  }

  /**
   * Calculates the Levenshtein distance between two strings
   *
   * This method implements the Levenshtein distance algorithm to measure
   * the minimum number of single-character edits required to change one
   * string into another. It's used for fuzzy matching in search.
   *
   * The algorithm:
   * 1. Creates a matrix to track edit distances
   * 2. Fills the matrix using dynamic programming
   * 3. Returns the final distance value
   *
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} Levenshtein distance (lower is more similar)
   * @since 1.0.0
   */
  private static levenshteinDistance(string1: string, string2: string): number {
    const matrix: number[][] = Array(string2.length + 1)
      .fill(null)
      .map(() => Array(string1.length + 1).fill(0));

    for (let index = 0; index <= string2.length; index++) {
      matrix[index]![0] = index;
    }

    for (let index = 0; index <= string1.length; index++) {
      matrix[0]![index] = index;
    }

    for (let index = 1; index <= string2.length; index++) {
      for (let index_ = 1; index_ <= string1.length; index_++) {
        if (string2.charAt(index - 1) === string1.charAt(index_ - 1)) {
          matrix[index]![index_] = matrix[index - 1]![index_ - 1]!;
        } else {
          matrix[index]![index_] = Math.min(
            matrix[index - 1]![index_ - 1]! + 1,
            matrix[index]![index_ - 1]! + 1,
            matrix[index - 1]![index_]! + 1
          );
        }
      }
    }

    return matrix[string2.length]![string1.length]!;
  }

  /**
   * Escapes special regex characters in a string
   *
   * This method escapes special regex characters to ensure that search
   * queries containing regex metacharacters are treated as literal text
   * rather than regex patterns.
   *
   * @param {string} string - The string to escape
   * @returns {string} The escaped string safe for regex use
   * @since 1.0.0
   */
  private static escapeRegExp(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Memoized version of calculateMatchScore for performance
   *
   * This memoized function caches match score calculations to avoid
   * redundant computations && improve search performance.
   *
   * @type {Function}
   * @private
   * @static
   * @since 1.0.0
   */
  private static readonly memoizedCalculateMatchScore = memoize(
    (pilot: PilotWithComputedProps, query: string) =>
      SearchUtils.calculateMatchScore(pilot, query),
    1000
  ) as (pilot: PilotWithComputedProps, query: string) => number;

  /**
   * Memoized version of highlightMatches for performance
   *
   * This memoized function caches highlighting operations to avoid
   * redundant HTML processing && improve search performance.
   *
   * @type {Function}
   * @private
   * @static
   * @since 1.0.0
   */
  private static readonly memoizedHighlightMatches = memoize(
    (text: string, query: string) => SearchUtils.highlightMatches(text, query),
    1000
  ) as (text: string, query: string) => string;

  /**
   * Gets performance statistics for search operations
   *
   * This method returns comprehensive performance metrics for search
   * operations, including timing data, cache statistics, && usage
   * information.
   *
   * @returns {Object} Performance statistics object
   * @since 1.0.0
   */
  public static getPerformanceStats() {
    return {
      searchPilots: this.performanceMonitor.getStats('search-pilots'),
      cache: this.searchCache.getStats()
    };
  }

  /**
   * Clears all caches used by search utilities
   *
   * This method clears all caches && performance data used by the
   * search utilities, freeing up memory && allowing for a fresh
   * start in performance monitoring.
   *
   * @since 1.0.0
   */
  public static clearCaches(): void {
    this.searchCache.clear();
    this.performanceMonitor.clear();
  }
}

/**
 * Debouncer utility for performance optimization
 *
 * This class provides debouncing functionality to limit the rate at which
 * functions are called. It's particularly useful for search input handling
 * to prevent excessive API calls && improve performance.
 *
 * The debouncer:
 * - Delays function execution until after a specified delay
 * - Cancels previous pending executions
 * - Provides status checking capabilities
 * - Prevents memory leaks through proper cleanup
 *
 * @class Debouncer
 * @since 1.0.0
 */
export class Debouncer {
  /** Timer ID for the current debounced execution */
  private timeoutId: number | null = null;

  /**
   * Creates a debounced version of a function
   *
   * This method creates a new function that delays execution of the
   * original function until after the specified delay has passed
   * since the last call.
   *
   * The debouncing process:
   * 1. Cancels any pending execution
   * 2. Schedules new execution after delay
   * 3. Returns the debounced function
   *
   * @template TArgs - The argument types of the function
   * @param {(...args: TArgs) => void} func - The function to debounce
   * @param {number} delay - The delay in milliseconds
   * @returns {(...args: TArgs) => void} The debounced function
   * @since 1.0.0
   */
  public debounce<TArguments extends readonly unknown[]>(
    function_: (...arguments_: TArguments) => void,
    delay: number
  ): (...arguments_: TArguments) => void {
    return (...arguments_: TArguments) => {
      if (this.timeoutId) {
        clearTimeout(this.timeoutId);
      }

      this.timeoutId = window.setTimeout(() => {
        function_(...arguments_);

        this.timeoutId = null;
      }, delay);
    };
  }

  /**
   * Cancels any pending debounced execution
   *
   * This method cancels the currently pending debounced function
   * execution && clears the timer. It's useful for cleanup
   * operations && preventing stale executions.
   *
   * @since 1.0.0
   */
  public cancel(): void {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);

      this.timeoutId = null;
    }
  }

  /**
   * Checks if there is a pending debounced execution
   *
   * This method returns whether there is currently a pending
   * debounced function execution waiting to be executed.
   *
   * @returns {boolean} True if there is a pending execution
   * @since 1.0.0
   */
  public isPending(): boolean {
    return this.timeoutId !== null;
  }
}
