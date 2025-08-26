/**
 * @fileoverview Search strategy implementations using the Strategy pattern
 *
 * This module provides different search strategies for pilot data using the
 * Strategy pattern. Each strategy implements a specific search algorithm
 * optimized for different use cases.
 *
 * @module search-strategies
 * @author Sterling Baldwin
 * @version 1.0.0
 */

import { escapeHtml } from '../utils/sanitizer';

import type { PilotWithComputedProps, SearchResult } from '../types';

/** Search strategy interface */
export type ISearchStrategy = {
  /**
   * Searches pilots using this strategy
   *
   * @param pilots - Array of pilots to search
   * @param query - Search query
   * @returns Array of search results with scores
   */
  search(
    pilots: readonly PilotWithComputedProps[],
    query: string
  ): readonly SearchResult[];

  /** Gets the name of this strategy */
  readonly name: string;

  /** Gets the description of this strategy */
  readonly description: string;
};

/** Base search strategy with common functionality */
abstract class BaseSearchStrategy implements ISearchStrategy {
  public abstract readonly name: string;
  public abstract readonly description: string;

  public abstract search(
    pilots: readonly PilotWithComputedProps[],
    query: string
  ): readonly SearchResult[];

  /** Highlights matching text in a string */
  protected highlightMatch(text: string, query: string): string {
    if (!query.trim()) return escapeHtml(text);

    const escapedText = escapeHtml(text);
    const escapedQuery = escapeHtml(query);
    const regex = new RegExp(
      `(${escapedQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`,
      'gi'
    );

    return escapedText.replace(regex, '<mark>$1</mark>');
  }

  /** Creates a search result */
  protected createSearchResult(
    pilot: PilotWithComputedProps,
    score: number,
    matchType: 'exact' | 'starts-w/' | 'contains' | 'fuzzy',
    query: string
  ): SearchResult {
    return {
      pilot,
      matchScore: score,
      highlightedText: this.highlightMatch(pilot.fullName, query),
      matchType
    };
  }

  /** Normalizes a string for comparison */
  protected normalize(string_: string): string {
    return string_.toLowerCase().trim();
  }
}

/**
 * Exact match search strategy
 *
 * This strategy prioritizes exact matches and provides the highest scores
 * for exact matches in names, callsigns, and serial numbers.
 */
export class ExactMatchStrategy extends BaseSearchStrategy {
  public readonly name = 'exact-match';
  public readonly description =
    'Prioritizes exact matches in names, callsigns, and serial numbers';

  /**
   * Searches pilots using this strategy
   *
   * @param pilots - Array of pilots to search
   * @param query - Search query
   *
   * @returns Array of search results with scores
   */
  public search(
    pilots: readonly PilotWithComputedProps[],
    query: string
  ): readonly SearchResult[] {
    if (!query.trim()) return [];

    const normalizedQuery = this.normalize(query);
    const results: SearchResult[] = [];

    for (const pilot of pilots) {
      let score = 0;
      let matchType: 'exact' | 'starts-w/' | 'contains' | 'fuzzy' = 'contains';

      /** Exact name match (highest priority) */
      if (this.normalize(pilot.fullName) === normalizedQuery) {
        score = 100;
        matchType = 'exact';
      } else if (this.normalize(pilot.callsign) === normalizedQuery) {
        /** Exact callsign match */
        score = 95;
        matchType = 'exact';
      } else if (pilot.serial === query) {
        /** Exact serial match */
        score = 90;
        matchType = 'exact';
      } else if (this.normalize(pilot.fullName).startsWith(normalizedQuery)) {
        /** Name starts with query */
        score = 80;
        matchType = 'starts-w/';
      } else if (this.normalize(pilot.callsign).startsWith(normalizedQuery)) {
        /** Callsign starts with query */
        score = 75;
        matchType = 'starts-w/';
      } else if (this.normalize(pilot.fullName).includes(normalizedQuery)) {
        /** Name contains query */
        score = 60;
        matchType = 'contains';
      } else if (this.normalize(pilot.callsign).includes(normalizedQuery)) {
        /** Callsign contains query */
        score = 55;
        matchType = 'contains';
      }

      if (score > 0) {
        results.push(this.createSearchResult(pilot, score, matchType, query));
      }
    }

    return results.sort((a, b) => b.matchScore - a.matchScore);
  }
}

/**
 * Fuzzy search strategy
 *
 * This strategy uses Levenshtein distance to find approximate matches,
 * useful for handling typos and partial matches.
 */
export class FuzzySearchStrategy extends BaseSearchStrategy {
  public readonly name = 'fuzzy-search';
  public readonly description =
    'Uses Levenshtein distance for approximate matching, handles typos well';

  private readonly maxDistance = 3; // Maximum edit distance
  private readonly minScore = 30; // Minimum score threshold

  public search(
    pilots: readonly PilotWithComputedProps[],
    query: string
  ): readonly SearchResult[] {
    if (!query.trim()) return [];

    const normalizedQuery = this.normalize(query);
    const results: SearchResult[] = [];

    for (const pilot of pilots) {
      const nameDistance = this.levenshteinDistance(
        this.normalize(pilot.fullName),
        normalizedQuery
      );
      const callsignDistance = this.levenshteinDistance(
        this.normalize(pilot.callsign),
        normalizedQuery
      );

      const minDistance = Math.min(nameDistance, callsignDistance);

      if (minDistance <= this.maxDistance) {
        // Calculate score based on distance (lower distance = higher score)
        const score = Math.max(this.minScore, 100 - minDistance * 20);
        const matchType: 'exact' | 'starts-w/' | 'contains' | 'fuzzy' =
          minDistance === 0 ? 'exact' : 'fuzzy';

        results.push(this.createSearchResult(pilot, score, matchType, query));
      }
    }

    return results.sort((a, b) => b.matchScore - a.matchScore);
  }

  /**
   * Calculates Levenshtein distance between two strings
   *
   * @param string1 - The first string
   * @param string2 - The second string
   *
   * @returns The Levenshtein distance between the two strings
   */
  private levenshteinDistance(string1: string, string2: string): number {
    const matrix: number[][] = Array(string2.length + 1)
      .fill(null)
      .map(() => Array(string1.length + 1).fill(0));

    for (let index = 0; index <= string1.length; index++) {
      matrix[0]![index] = index;
    }

    for (let index = 0; index <= string2.length; index++) {
      matrix[index]![0] = index;
    }

    for (let index = 1; index <= string2.length; index++) {
      for (let index_ = 1; index_ <= string1.length; index_++) {
        if (string1[index_ - 1] === string2[index - 1]) {
          matrix[index]![index_] = matrix[index - 1]![index_ - 1]!;
        } else {
          matrix[index]![index_] = Math.min(
            matrix[index - 1]![index_ - 1]! + 1, // substitution
            matrix[index]![index_ - 1]! + 1, // insertion
            matrix[index - 1]![index_]! + 1 // deletion
          );
        }
      }
    }

    return matrix[string2.length]![string1.length]!;
  }
}

/**
 * Multi-field search strategy
 *
 * This strategy searches across multiple fields with different weights
 * and combines scores for comprehensive matching
 */
export class MultiFieldStrategy extends BaseSearchStrategy {
  public readonly name = 'multi-field';
  public readonly description =
    'Searches across multiple fields with weighted scoring';

  private readonly fieldWeights = {
    fullName: 1.0,
    callsign: 0.9,
    serial: 0.8,
    first: 0.7,
    last: 0.7
  } as const;

  public search(
    pilots: readonly PilotWithComputedProps[],
    query: string
  ): readonly SearchResult[] {
    if (!query.trim()) return [];

    const normalizedQuery = this.normalize(query);
    const results: SearchResult[] = [];

    for (const pilot of pilots) {
      let totalScore = 0;
      let bestMatchType: 'exact' | 'starts-w/' | 'contains' | 'fuzzy' =
        'contains';

      /** Search in full name */
      const nameScore = this.getFieldScore(pilot.fullName, normalizedQuery);
      if (nameScore.score > 0) {
        totalScore += nameScore.score * this.fieldWeights.fullName;

        if (
          nameScore.matchType === 'exact' ||
          nameScore.matchType === 'starts-w/'
        ) {
          bestMatchType = nameScore.matchType;
        }
      }

      /** Search in callsign */
      const callsignScore = this.getFieldScore(pilot.callsign, normalizedQuery);
      if (callsignScore.score > 0) {
        totalScore += callsignScore.score * this.fieldWeights.callsign;

        if (
          callsignScore.matchType === 'exact' ||
          callsignScore.matchType === 'starts-w/'
        ) {
          bestMatchType = callsignScore.matchType;
        }
      }

      /** Search in serial (exact match only) */
      if (pilot.serial === query) {
        totalScore += 100 * this.fieldWeights.serial;
        bestMatchType = 'exact';
      }

      /** Search in first name */
      const firstScore = this.getFieldScore(pilot.first, normalizedQuery);
      if (firstScore.score > 0) {
        totalScore += firstScore.score * this.fieldWeights.first;
      }

      /** Search in last name */
      const lastScore = this.getFieldScore(pilot.last, normalizedQuery);
      if (lastScore.score > 0) {
        totalScore += lastScore.score * this.fieldWeights.last;
      }

      if (totalScore > 0) {
        results.push(
          this.createSearchResult(pilot, totalScore, bestMatchType, query)
        );
      }
    }

    return results.sort((a, b) => b.matchScore - a.matchScore);
  }

  /**
   * Gets the score for a specific field
   *
   * @param fieldValue - The value of the field to score
   * @param query - The search query
   *
   * @returns The score and match type for the field
   */
  private getFieldScore(
    fieldValue: string,
    query: string
  ): {
    score: number;
    matchType: 'exact' | 'starts-w/' | 'contains' | 'fuzzy';
  } {
    const normalizedField = this.normalize(fieldValue);

    if (normalizedField === query) {
      return { score: 100, matchType: 'exact' };
    }
    if (normalizedField.startsWith(query)) {
      return { score: 80, matchType: 'starts-w/' };
    }
    if (normalizedField.includes(query)) {
      return { score: 60, matchType: 'contains' };
    }

    return { score: 0, matchType: 'contains' };
  }
}

/**
 * Search strategy context that manages different strategies
 */
export class SearchStrategyContext {
  private strategy: ISearchStrategy;

  constructor(strategy: ISearchStrategy = new ExactMatchStrategy()) {
    this.strategy = strategy;
  }

  /** Sets the search strategy */
  public setStrategy(strategy: ISearchStrategy): void {
    this.strategy = strategy;
  }

  /** Gets the current strategy */
  public getStrategy(): ISearchStrategy {
    return this.strategy;
  }

  /** Executes search using the current strategy */
  public search(
    pilots: readonly PilotWithComputedProps[],
    query: string
  ): readonly SearchResult[] {
    return this.strategy.search(pilots, query);
  }
}

/** Available search strategies */
export const searchStrategies = {
  exactMatch: new ExactMatchStrategy(),
  fuzzySearch: new FuzzySearchStrategy(),
  multiField: new MultiFieldStrategy()
} as const;

/** Gets a search strategy by name */
export function getSearchStrategy(
  name: keyof typeof searchStrategies
): ISearchStrategy {
  return searchStrategies[name];
}

/** Gets all available search strategies */
export function getAllSearchStrategies(): readonly ISearchStrategy[] {
  return Object.values(searchStrategies);
}
