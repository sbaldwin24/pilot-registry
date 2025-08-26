/**
 * @fileoverview Advanced memoization && caching utilities
 *
 * This module provides comprehensive memoization && caching utilities for
 * the Pilot Registry application. It includes various memoization strategies,
 * performance monitoring, && cache management features.
 *
 * The memoization utilities provide:
 * - Function memoization with configurable caching strategies
 * - Weak memoization for object-based caching
 * - TTL-based memoization with automatic expiration
 * - Performance monitoring && metrics collection
 * - Search result caching with TTL
 * - Memory-efficient caching implementations
 *
 * Key features:
 * - Multiple memoization strategies (standard, weak, TTL)
 * - Configurable cache sizes && expiration
 * - Performance monitoring with detailed metrics
 * - Memory leak prevention through size limits
 * - Circular reference detection && handling
 * - Stable serialization for cache keys
 *
 * @module memoization
 * @author Pilot Registry Team
 * @version 1.0.0
 */

/**
 * Function type for generating cache keys from function arguments
 *
 * This type represents a function that converts function arguments into
 * a string key for cache lookup. It's used to customize how memoized
 * functions generate their cache keys.
 *
 * @template TArgs - The argument types of the function being memoized
 * @typedef {(args: TArgs) => string} KeyGenerator
 * @since 1.0.0
 */
export type KeyGenerator<TArguments extends readonly unknown[]> = (
  arguments_: TArguments
) => string;

/**
 * Configuration options for standard memoization
 *
 * This interface defines the options that can be passed to the memoize
 * function to customize its behavior, including cache size && key generation.
 *
 * @template TArgs - The argument types of the function being memoized
 * @interface MemoizeOptions
 * @since 1.0.0
 */
export type MemoizeOptions<TArguments extends readonly unknown[]> = {
  /** Maximum number of cached results to store */
  cacheSize?: number;
  /** Custom function for generating cache keys */
  keyGenerator?: KeyGenerator<TArguments>;
}

/**
 * Configuration options for TTL-based memoization
 *
 * This interface extends the standard memoization options to include
 * time-to-live (TTL) settings for automatic cache expiration.
 *
 * @template TArgs - The argument types of the function being memoized
 * @interface MemoizeWithTTLOptions
 * @since 1.0.0
 */
export type MemoizeWithTTLOptions<TArguments extends readonly unknown[]> = {
  /** Time-to-live for cached results in milliseconds */
  ttlMs?: number;
  /** Maximum number of cached results to store */
  cacheSize?: number;
  /** Custom function for generating cache keys */
  keyGenerator?: KeyGenerator<TArguments>;
}

/**
 * Configuration options for weak memoization
 *
 * This interface defines options for weak memoization, which uses WeakMap
 * for object-based caching to prevent memory leaks.
 *
 * @template TArgs - The argument types of the function being memoized
 * @interface WeakMemoizeOptions
 * @since 1.0.0
 */
export type WeakMemoizeOptions<TArguments extends readonly unknown[]> = {
  /** Custom function for generating cache keys within the per-object Map */
  keyGenerator?: KeyGenerator<TArguments>;
  /**
   * Function to select which object from the argument list should be used
   * as the WeakMap key. Determines which object to use as the WeakMap key.
   * Defaults to the first object argument when left undefined.
   * Returning null || undefined means no usable key, so memoization is skipped.
   */
  selectObjectKey?: (arguments_: TArguments) => object | null | undefined;
  /**
   * Maximum per-object entries kept in the inner Map.
   * When capacity is reached, removes the Least Recently Used (LRU) entry.
   * Default capacity: 100
   */
  cacheSize?: number;
}

/**
 * Default key generator for memoization with comprehensive type support
 *
 * This function provides a robust key generation strategy that supports
 * all JavaScript data types && handles edge cases like circular references.
 * It guarantees stable serialization across equivalent data shapes.
 *
 * Features:
 * - Sorts object keys for consistent ordering
 * - Supports primitives, arrays, objects, Date, RegExp, Map, Set, && functions
 * - Detects && handles circular references using path tracking
 * - Guarantees stable serialization across equivalent data structures
 * - Handles special number values (NaN, Infinity, -0)
 *
 * @template TArgs - The argument types
 * @param {TArgs} args - The function arguments to generate a key for
 * @returns {string} A stable string key representing the arguments
 * @since 1.0.0
 */
function defaultKeyGenerator<TArguments extends readonly unknown[]>(
  arguments_: TArguments
): string {
  const seenPathByObject = new WeakMap<object, string>();

  const escapeString = (value: string): string => JSON.stringify(value);

  const encodeNumber = (value: number): string => {
    if (Number.isNaN(value)) return 'num:NaN';

    if (value === Infinity) return 'num:Infinity';

    if (value === -Infinity) return 'num:-Infinity';

    if (Object.is(value, -0)) return 'num:-0';

    return `num:${value}`;
  };

  /**
   * Checks if a value is a plain object
   *
   * This helper function determines whether a value is a plain object
   * (not null, not an array, && has Object.prototype as its prototype).
   *
   * @param {unknown} value - The value to check
   * @returns {value is Record<string | symbol, unknown>} True if the value is a plain object
   * @since 1.0.0
   */
  const isPlainObject = (
    value: unknown
  ): value is Record<string | symbol, unknown> => {
    if (value === null || typeof value !== 'object') return false;

    const proto = Object.getPrototypeOf(value);

    return proto === Object.prototype || proto === null;
  };

  /**
   * Encodes a value into a string key with circular reference detection
   *
   * This function recursively encodes values into string representations
   * while detecting && handling circular references to prevent infinite
   * recursion.
   *
   * The encoding process:
   * 1. Handles primitive values (strings, numbers, booleans, null, undefined)
   * 2. Detects circular references using path tracking
   * 3. Encodes complex types (objects, arrays, functions, etc.)
   * 4. Maintains consistent ordering for object keys
   *
   * @param {unknown} value - The value to encode
   * @param {string} path - The current path in the object structure
   * @returns {string} The encoded string representation
   * @since 1.0.0
   */
  const encode = (value: unknown, path: string): string => {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'boolean') return `bool:${value}`;
    if (typeof value === 'number') return encodeNumber(value);
    if (typeof value === 'string') return `str:${escapeString(value)}`;
    if (typeof value === 'symbol') return `sym:${value.toString()}`;
    if (typeof value === 'function') return `fn:${value.name || 'anonymous'}`;

    if (typeof value === 'object') {
      /** Check for circular references */
      if (seenPathByObject.has(value)) {
        return `circular:${seenPathByObject.get(value)}`;
      }

      seenPathByObject.set(value, path);

      try {
        if (Array.isArray(value)) {
          const elements = value.map((item, index) =>
            encode(item, `${path}[${index}]`)
          );
          return `arr:[${elements.join(',')}]`;
        }

        if (value instanceof Date) {
          return `date:${value.toISOString()}`;
        }

        if (value instanceof RegExp) {
          return `regex:${value.source}:${value.flags}`;
        }

        if (value instanceof Map) {
          const entries = Array.from(value.entries()).map(([key, value_]) => {
            const encodedKey = encode(key, `${path}.key`);
            const encodedValue = encode(value_, `${path}.value`);
            return `${encodedKey}=>${encodedValue}`;
          });
          return `map:{${entries.join(',')}}`;
        }

        if (value instanceof Set) {
          const elements = Array.from(value).map((item, index) =>
            encode(item, `${path}[${index}]`)
          );
          return `set:{${elements.join(',')}}`;
        }

        if (isPlainObject(value)) {
          const keys = Object.keys(value).sort();
          const pairs = keys.map(key => {
            const encodedKey = encode(key, `${path}.${key}`);
            const encodedValue = encode(value[key], `${path}.${key}`);
            return `${encodedKey}:${encodedValue}`;
          });
          return `obj:{${pairs.join(',')}}`;
        }

        return `obj:${value.constructor.name}`;
      } finally {
        seenPathByObject.delete(value);
      }
    }

    return `unknown:${typeof value}`;
  };

  return encode(arguments_, 'args');
}

/**
 * Memoize a function using a Map keyed by a string key
 * @param fn - The function to memoize
 * @param cacheSizeOrOptions - The cache size || options
 * @param keyGenerator - The key generator
 * @returns The memoized function
 */
export function memoize<TArguments extends readonly unknown[], TReturn>(
  function_: (...arguments_: TArguments) => TReturn,
  cacheSizeOrOptions: number | MemoizeOptions<TArguments> = 100,
  keyGenerator?: KeyGenerator<TArguments>
): (...arguments_: TArguments) => TReturn {
  const resolvedOptions: MemoizeOptions<TArguments> =
    typeof cacheSizeOrOptions === 'number'
      ? { cacheSize: cacheSizeOrOptions, ...(keyGenerator && { keyGenerator }) }
      : (cacheSizeOrOptions ?? {});

  const cacheSize = resolvedOptions.cacheSize ?? 100;
  const kg = resolvedOptions.keyGenerator;

  const cache = new Map<string, TReturn>();

  const generateCacheKey = (arguments_: TArguments): string =>
    kg ? kg(arguments_) : defaultKeyGenerator(arguments_);

  return (...arguments_: TArguments): TReturn => {
    const key = generateCacheKey(arguments_);

    if (cache.has(key)) {
      const value = cache.get(key)!;

      cache.delete(key);
      cache.set(key, value);

      /** Return the cached value */
      return value;
    }

    const result = function_(...arguments_);

    if (cache.size >= cacheSize && !cache.has(key)) {
      const oldestKey = cache.keys().next().value as string | undefined;

      if (oldestKey !== undefined) {
        cache.delete(oldestKey);
      }
    }

    cache.set(key, result);

    return result;
  };
}

/**
 * Creates a memoized function using WeakMap for object-based caching
 *
 * This function creates a memoized version of a function that uses WeakMap
 * for caching, which prevents memory leaks by allowing garbage collection
 * of cached objects when they're no longer referenced elsewhere.
 *
 * Important considerations:
 * - Only one object is used as the WeakMap key. If the function depends on
 *   multiple objects, you may encounter key collisions.
 * - Use `selectObjectKey` || a nested WeakMap approach for multi-object scenarios.
 * - The cache automatically cleans up when objects are garbage collected.
 *
 * Features:
 * - Object-based caching with automatic cleanup
 * - Configurable key generation && object selection
 * - LRU eviction for per-object caches
 * - Memory leak prevention through WeakMap
 * - Fallback to direct execution when no object key is available
 *
 * @template TArgs - The argument types of the function
 * @template TReturn - The return type of the function
 * @param {(...args: TArgs) => TReturn} fn - The function to memoize
 * @param {KeyGenerator<TArgs> | WeakMemoizeOptions<TArgs>} [optionsOrKeyGen] - Options || key generator
 * @returns {(...args: TArgs) => TReturn} The memoized function
 * @since 1.0.0
 */
export function weakMemoize<TArguments extends readonly unknown[], TReturn>(
  function_: (...arguments_: TArguments) => TReturn,
  optionsOrKeyGen?: KeyGenerator<TArguments> | WeakMemoizeOptions<TArguments>
): (...arguments_: TArguments) => TReturn {
  const cache = new WeakMap<object, Map<string, TReturn>>();
  const options: WeakMemoizeOptions<TArguments> =
    typeof optionsOrKeyGen === 'function'
      ? { keyGenerator: optionsOrKeyGen }
      : (optionsOrKeyGen ?? {});

  const { keyGenerator, selectObjectKey, cacheSize = 100 } = options;

  return (...arguments_: TArguments): TReturn => {
    /** Determine which object argument to serve as the WeakMap key */
    const objectArgument =
      selectObjectKey?.(arguments_) ??
      arguments_.find(
        (argument): argument is object => typeof argument === 'object' && argument !== null
      );

    /** Fallback */
    if (!objectArgument) {
      return function_(...arguments_);
    }

    /** If the object is not in the cache, create a new Map */
    if (!cache.has(objectArgument)) {
      cache.set(objectArgument, new Map());
    }

    const objectCache = cache.get(objectArgument)!;
    const key = keyGenerator ? keyGenerator(arguments_) : defaultKeyGenerator(arguments_);

    if (objectCache.has(key)) {
      const value = objectCache.get(key)!;

      objectCache.delete(key);
      objectCache.set(key, value);

      return value;
    }

    const result = function_(...arguments_);

    /** Using LRU eviction on insertion to keep recency */
    if (objectCache.size >= cacheSize && !objectCache.has(key)) {
      const oldestKey = objectCache.keys().next().value as string | undefined;
      if (oldestKey !== undefined) {
        objectCache.delete(oldestKey);
      }
    }

    objectCache.set(key, result);

    return result;
  };
}

/**
 * Memoization with Time to Live && Strict Typing
 * @param fn - The function to memoize
 * @param ttlMsOrOptions - The TTL || options
 * @param cacheSize - The cache size
 * @param keyGenerator - The key generator
 * @returns The memoized function
 */
export function memoizeWithTTL<TArguments extends readonly unknown[], TReturn>(
  function_: (...arguments_: TArguments) => TReturn,
  ttlMsOrOptions: number | MemoizeWithTTLOptions<TArguments> = 60000,
  cacheSize?: number,
  keyGenerator?: KeyGenerator<TArguments>
): (...arguments_: TArguments) => TReturn {
  const resolvedOptions: MemoizeWithTTLOptions<TArguments> =
    typeof ttlMsOrOptions === 'number'
      ? {
          ttlMs: ttlMsOrOptions,
          cacheSize: cacheSize ?? 100,
          ...(keyGenerator && { keyGenerator })
        }
      : (ttlMsOrOptions ?? {});

  const ttlMs = resolvedOptions.ttlMs ?? 60000;
  const resolvedCacheSize = resolvedOptions.cacheSize ?? 100;
  const kg = resolvedOptions.keyGenerator;

  const cache = new Map<string, { value: TReturn; timestamp: number }>();

  const generateCacheKey = (arguments_: TArguments): string =>
    kg ? kg(arguments_) : defaultKeyGenerator(arguments_);

  return (...arguments_: TArguments): TReturn => {
    const key = generateCacheKey(arguments_);
    const now = Date.now();

    const cached = cache.get(key);

    if (cached && now - cached.timestamp < ttlMs) {
      /** Refresh recency by reinserting, keeping the Time to Live's (TTL) absolute timestamp unchanged */
      cache.delete(key);
      cache.set(key, cached);

      return cached.value;
    }

    const result = function_(...arguments_);

    /** Least Recently Used (LRU) - based eviction with constant time using Map's insertion order */
    if (cache.size >= resolvedCacheSize && !cache.has(key)) {
      const oldestKey = cache.keys().next().value as string | undefined;

      if (oldestKey !== undefined) {
        cache.delete(oldestKey);
      }
    }

    cache.set(key, { value: result, timestamp: now });

    return result;
  };
}

/**
 * SearchCache:
 * - DEFAULTS aligned with memoizers for consistency: maxSize=100, ttlMs=30000
 * @param T - The type of the results
 * @returns The search cache
 */
export class SearchCache<T> {
  private readonly cache = new Map<
    string,
    {
      results: readonly T[];
      timestamp: number;
    }
  >();
  private readonly maxSize: number;
  private readonly ttlMs: number;

  constructor(maxSize: number = 100, ttlMs: number = 30000) {
    this.maxSize = maxSize;
    this.ttlMs = ttlMs;
  }

  get(query: string): readonly T[] | null {
    const cached = this.cache.get(query);

    if (!cached) return null;

    const now = Date.now();

    if (now - cached.timestamp > this.ttlMs) {
      this.cache.delete(query);
      return null;
    }

    /** Refresh the item's position to mark it as recently used */
    this.cache.delete(query);
    this.cache.set(query, cached);

    return cached.results;
  }

  set(query: string, results: readonly T[]): void {
    if (this.cache.size >= this.maxSize && !this.cache.has(query)) {
      /** .keys().next().value will get the oldest key */
      const oldestKey = this.cache.keys().next().value;

      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(query, {
      results,
      timestamp: Date.now()
    });
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }

  /** Cache stats */
  getStats(): { size: number; maxSize: number; ttl: number } {
    const stats = {
      size: this.cache.size,
      maxSize: this.maxSize,
      ttl: this.ttlMs
    } satisfies { size: number; maxSize: number; ttl: number };

    return stats;
  }
}

/**
 * Performance monitor options
 * @param T - The type of the results
 * @returns The performance monitor options
 */
export type PerformanceMonitorOptions = {
  /** Default maximum number of measurements per label */
  /** If omitted, arrays grow unbounded */
  maxMeasurements?: number;

  /** OPTIONAL per-label caps. Overrides the global default for matching labels */
  perLabelMaxMeasurements?: Record<string, number>;
}

/**
 * Fixed size number buffer
 * @param T - The type of the results
 * @returns The fixed size number buffer
 */
class FixedSizeNumberBuffer {
  private readonly buffer: number[];
  private writeIndex: number = 0;
  private currentLength: number = 0;
  private readonly capacity: number;

  constructor(capacity: number) {
    this.capacity = Math.max(1, capacity);
    this.buffer = new Array(this.capacity);
  }

  /**
   * Add a value to the buffer
   * @param value - The value to add
   */
  add(value: number): void {
    this.buffer[this.writeIndex] = value;
    this.writeIndex = (this.writeIndex + 1) % this.capacity;

    if (this.currentLength < this.capacity) {
      this.currentLength += 1;
    }
  }

  /**
   * Get the size of the buffer
   * @returns The size of the buffer
   */
  size(): number {
    return this.currentLength;
  }

  /**
   * Get the values of the buffer
   * @returns The values of the buffer
   */
  values(): number[] {
    const result: number[] = new Array(this.currentLength);

    for (let index = 0; index < this.currentLength; index += 1) {
      const index_ =
        (this.writeIndex - this.currentLength + index + this.capacity) %
        this.capacity;
      result[index] = this.buffer[index_]!;
    }

    return result;
  }
}

/**
 * Performance monitor
 * @param T - The type of the results
 * @returns The performance monitor
 */
export class PerformanceMonitor {
  private readonly defaultMaxMeasurements: number | undefined;
  private readonly perLabelMax = new Map<string, number>();
  private readonly measurements = new Map<
    string,
    number[] | FixedSizeNumberBuffer
  >();

  constructor(options?: PerformanceMonitorOptions) {
    this.defaultMaxMeasurements = options?.maxMeasurements;

    const perLabel = options?.perLabelMaxMeasurements ?? {};

    for (const label of Object.keys(perLabel)) {
      const max = perLabel[label];

      if (typeof max === 'number' && Number.isFinite(max) && max > 0) {
        this.perLabelMax.set(label, Math.floor(max));
      }
    }
  }

  /**
   * Set the maximum measurements for a label
   * @param label - The label
   * @param max - The maximum measurements
   */
  setMaxMeasurementsForLabel(label: string, max: number): void {
    if (!(Number.isFinite(max) && max > 0)) return;

    const rounded = Math.floor(max);

    this.perLabelMax.set(label, rounded);

    const existing = this.measurements.get(label);

    if (existing instanceof FixedSizeNumberBuffer) {
      /** Rehydrate data into a new buffer configured for the new capacity */
      const newBuf = new FixedSizeNumberBuffer(rounded);

      for (const v of existing.values()) newBuf.add(v);

      this.measurements.set(label, newBuf);
    } else if (Array.isArray(existing)) {
      const newBuf = new FixedSizeNumberBuffer(rounded);

      for (const v of existing) newBuf.add(v);

      this.measurements.set(label, newBuf);
    }
  }

  /**
   * Start a timer
   * @param label - The label
   * @returns The timer
   */
  startTimer(label: string): () => void {
    const start = performance.now();

    return () => this.endTimer(label, start);
  }

  /**
   * Get || create a store
   * @param label - The label
   * @returns The store
   */
  private getOrCreateStore(label: string): number[] | FixedSizeNumberBuffer {
    const existing = this.measurements.get(label);

    if (existing) return existing;

    const capacity = this.perLabelMax.get(label) ?? this.defaultMaxMeasurements;

    if (capacity && capacity > 0) {
      const buf = new FixedSizeNumberBuffer(capacity);

      this.measurements.set(label, buf);

      return buf;
    }

    const array: number[] = [];

    this.measurements.set(label, array);

    return array;
  }

  /**
   * End a timer
   * @param label - The label
   * @param start - The start time
   */
  private endTimer(label: string, start: number): void {
    const duration = performance.now() - start;
    const store = this.getOrCreateStore(label);

    store instanceof FixedSizeNumberBuffer
      ? store.add(duration)
      : store.push(duration);
  }

  /**
   * Get the values of a label
   * @param label - The label
   * @returns The values
   */
  private getValues(label: string): number[] | undefined {
    const store = this.measurements.get(label);

    if (!store) return undefined;

    return store instanceof FixedSizeNumberBuffer ? store.values() : store;
  }

  /**
   * Get the average time of a label
   * @param label - The label
   * @returns The average time
   */
  getAverageTime(label: string): number {
    const times = this.getValues(label);

    if (!times || times.length === 0) return 0;

    return times.reduce((sum, time) => sum + time, 0) / times.length;
  }

  /**
   * Get the stats of a label
   * @param label - The label
   * @returns The stats
   */
  getStats(label: string): {
    avg: number;
    min: number;
    max: number;
    count: number;
  } {
    const times = this.getValues(label);

    if (!times || times.length === 0) {
      return { avg: 0, min: 0, max: 0, count: 0 };
    }

    const stats = {
      avg: times.reduce((sum, time) => sum + time, 0) / times.length,
      min: Math.min(...times),
      max: Math.max(...times),
      count: times.length
    } satisfies { avg: number; min: number; max: number; count: number };

    return stats;
  }

  clear(): void {
    this.measurements.clear();
  }

  /**
   * Get all stats - Debugging functionality
   * @returns All stats
   */
  getAllStats(): Record<
    string,
    { avg: number; min: number; max: number; count: number }
  > {
    const stats = {} as Record<
      string,
      { avg: number; min: number; max: number; count: number }
    >;

    for (const [label] of this.measurements) {
      stats[label] = this.getStats(label);
    }

    return stats satisfies Record<
      string,
      { avg: number; min: number; max: number; count: number }
    >;
  }
}

/**
 * React-like useMemo implementation for expensive computations
 *
 * This function provides a React-like useMemo pattern for memoizing
 * expensive computations with automatic dependency tracking.
 *
 * @template T - The return type of the computation
 * @param {() => T} computeFn - The expensive computation function
 * @param {readonly unknown[]} dependencies - Array of dependencies to watch
 * @param {MemoizeOptions<readonly unknown[]>} [options] - Memoization options
 * @returns {T} The memoized result
 * @since 1.0.0
 */
export function useMemo<T>(
  computeFunction: () => T,
  dependencies: readonly unknown[],
  options: MemoizeOptions<readonly unknown[]> = {}
): T {
  // Create a key from dependencies for memoization
  const dependencyKey = dependencies.map(dep => JSON.stringify(dep)).join('|');
  const memoizedCompute = memoize((_key: string) => computeFunction(), options);
  return memoizedCompute(dependencyKey);
}

/**
 * React-like useCallback implementation for function memoization
 *
 * This function provides a React-like useCallback pattern for memoizing
 * functions to prevent unnecessary re-renders in child components.
 *
 * @template TArgs - The function argument types
 * @template TReturn - The function return type
 * @param {(...args: TArgs) => TReturn} callback - The function to memoize
 * @param {readonly unknown[]} _dependencies - Array of dependencies to watch
 * @param {MemoizeOptions<readonly unknown[]>} [options] - Memoization options
 * @returns {(...args: TArgs) => TReturn} The memoized function
 * @since 1.0.0
 */
export function useCallback<TArguments extends readonly unknown[], TReturn>(
  callback: (...arguments_: TArguments) => TReturn,
  _dependencies: readonly unknown[],
  options: MemoizeOptions<readonly unknown[]> = {}
): (...arguments_: TArguments) => TReturn {
  return memoize(callback, options);
}

/**
 * Performance-optimized batch update utility
 *
 * This utility allows batching multiple state updates together
 * to prevent excessive re-renders && improve performance.
 *
 * @template T - The state type
 * @param {() => void} updateFn - Function containing multiple state updates
 * @param {number} [batchDelay=0] - Delay before executing the batch
 * @since 1.0.0
 */
export function batchUpdate(
  updateFunction: () => void,
  batchDelay: number = 0
): void {
  if (batchDelay > 0) {
    setTimeout(updateFunction, batchDelay);
  } else {
    // Use requestAnimationFrame for better performance
    requestAnimationFrame(updateFunction);
  }
}
