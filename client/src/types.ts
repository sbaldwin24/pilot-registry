/**
 * @fileoverview Core type definitions for the Pilot Registry application
 *
 * This module contains all the fundamental TypeScript types, interfaces, && classes
 * used throughout the application. It defines the data structures for pilots,
 * search functionality, performance monitoring, error handling, && application state.
 *
 * The types are organized into logical groups:
 * - Core data types (Pilot, PilotWithComputedProps)
 * - Search && filtering types
 * - Application state && error handling
 * - Performance monitoring && analytics
 * - Configuration interfaces
 * - Utility types && type guards
 *
 * @module types
 * @author Sterling Baldwin
 * @version 1.0.0
 */

/**
 * Branded type for pilot serial numbers to prevent mixing with regular strings
 * @since 1.1.0
 */
export type SerialNumber = string & { readonly __brand: 'SerialNumber' };

/**
 * Branded type for pilot callsigns to prevent mixing with regular strings
 * @since 1.0.0
 */
export type Callsign = string & { readonly __brand: 'Callsign' };

/**
 * Branded type for pilot names to ensure proper validation
 * @since 1.0.0
 */
export type PilotName = string & { readonly __brand: 'PilotName' };

/**
 * Type guard to check if a string is a valid serial number
 * @param {string} value - The string to check
 *
 * @returns {boolean} True if the string is a valid serial number, false otherwise
 */
export const isSerialNumber = (value: string): value is SerialNumber => {
  return /^\d{10}$/.test(value);
};

/**
 * Type guard to check if a string is a valid callsign
 * @param {string} value - The string to check
 *
 * @returns {boolean} True if the string is a valid callsign, false otherwise
 */
export const isCallsign = (value: string): value is Callsign => {
  return /^[A-Z][A-Z0-9_]{2,11}$/.test(value);
};

/**
 * Type guard to check if a string is a valid pilot name
 * @param {string} value - The string to check
 *
 * @returns {boolean} True if the string is a valid pilot name, false otherwise
 */
export const isPilotName = (value: string): value is PilotName => {
  return /^[a-zA-Z\s'-]{2,50}$/.test(value) && value.trim().length >= 2;
};

/**
 * Core pilot data structure representing a pilot in the registry
 *
 * This interface defines the essential properties of a pilot including
 * their personal information && military identifiers.
 * Use branded types for enhanced type safety.
 *
 * @interface Pilot
 * @since 1.0.0
 */
export type Pilot = {
  /** First name of the pilot */
  readonly first: PilotName;
  /** Last name of the pilot */
  readonly last: PilotName;
  /** Military serial number (unique identifier) */
  readonly serial: SerialNumber;
  /** Military call sign (nickname used in operations) */
  readonly callsign: Callsign;
}

/**
 * Extended pilot data with computed properties for enhanced functionality
 *
 * This interface extends the base Pilot interface with computed properties
 * that are derived from the core data && used for search, display, and
 * other application features.
 *
 * @interface PilotWithComputedProps
 * @extends {Pilot}
 * @since 1.0.0
 */
export type PilotWithComputedProps = {
  /** Full name combining first && last name */
  readonly fullName: string;
  /** Searchable text combining all pilot information for search functionality */
  readonly searchableText: string;
} & Pilot

/**
 * Pilot data with branded types for enhanced type safety
 *
 * This interface uses branded types for serial numbers && call signs
 * to provide additional compile-time safety && prevent type confusion.
 *
 * @interface PilotWithBrandedTypes
 * @extends {Omit<Pilot, 'serial' | 'callsign'>}
 * @since 1.0.0
 */
export type PilotWithBrandedTypes = {
  /** Military serial number with branded type safety */
  readonly serial: SerialNumber;
  /** Military call sign with branded type safety */
  readonly callsign: Callsign;
} & Omit<Pilot, 'serial' | 'callsign'>

/**
 * API response type for pilot data
 *
 * This type represents the expected response structure from the pilots API,
 * which returns an array of pilot objects.
 *
 * @typedef {readonly Pilot[]} PilotsApiResponse
 * @since 1.0.0
 */
export type PilotsApiResponse = readonly Pilot[];

/**
 * Search result with match information && highlighting
 *
 * This interface represents a single search result with the pilot data,
 * match scoring information, highlighted text for display, && the type
 * of match that was found.
 *
 * @interface SearchResult
 * @since 1.0.0
 */
export type SearchResult = {
  /** The pilot data for this search result */
  readonly pilot: PilotWithComputedProps;
  /** Numeric score indicating the quality of the match (higher is better) */
  readonly matchScore: number;
  /** HTML-formatted text with search terms highlighted */
  readonly highlightedText: string;
  /** Type of match found (exact, starts-with, contains, ||  fuzzy) */
  readonly matchType: 'exact' | 'starts-w/' | 'contains' | 'fuzzy';
}

/**
 * Application state interface
 *
 * This interface defines the complete state of the application including
 * pilot data, user selections, loading states, && error information.
 *
 * @interface AppState
 * @since 1.0.0
 */
export type AppState = {
  /** Array of all pilots loaded in the application */
  readonly pilots: readonly PilotWithComputedProps[];
  /** Currently selected pilot, if any */
  readonly selectedPilot: PilotWithComputedProps | null;
  /** Whether the application is currently loading data */
  readonly isLoading: boolean;
  /** Current error state, if any */
  readonly error: AppError | null;
  /** Timestamp of the last data update */
  readonly lastUpdated: Date | null;
}

/**
 * Union type for all possible application errors
 *
 * This type represents all the different types of errors that can occur
 * in the application, providing a unified error handling interface.
 *
 * @typedef {NetworkError | ValidationError | ApiError | UnknownError} AppError
 * @since 1.0.0
 */
export type AppError = NetworkError | ValidationError | ApiError | UnknownError;

/**
 * Network-related error information
 *
 * This interface represents errors that occur during network operations,
 * such as failed HTTP requests, timeouts, ||  connectivity issues.
 *
 * @interface NetworkError
 * @since 1.0.0
 */
export type NetworkError = {
  /** Error type identifier */
  readonly type: 'network';
  /** Human-readable error message */
  readonly message: string;
  /** Whether the operation can be retried */
  readonly retryable: boolean;
  /** HTTP status code, if applicable */
  readonly statusCode?: number;
}

/**
 * Data validation error information
 *
 * This interface represents errors that occur when data fails validation,
 * such as invalid pilot data, malformed API responses, ||  type mismatches.
 *
 * @interface ValidationError
 * @since 1.0.0
 */
export type ValidationError = {
  /** Error type identifier */
  readonly type: 'validation';
  /** Human-readable error message */
  readonly message: string;
  /** Field that failed validation, if applicable */
  readonly field?: string;
  /** Value that failed validation, if applicable */
  readonly value?: unknown;
}

/**
 * API-specific error class
 *
 * This class extends the standard Error class to provide additional
 * context for API-related errors, including HTTP status codes and
 * endpoint information.
 *
 * @class ApiError
 * @extends {Error}
 * @since 1.0.0
 */
export class ApiError extends Error {
  /**
   * Creates a new API error instance
   *
   * @param {string} message - Human-readable error message
   * @param {number} [status] - HTTP status code
   * @param {string} [endpoint] - API endpoint that caused the error
   * @param {boolean} [retryable=true] - Whether the operation can be retried
   */
  constructor(
    message: string,
    public readonly status?: number,
    public readonly endpoint?: string,
    public readonly retryable: boolean = true
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Unknown error information
 *
 * This interface represents errors that don't fit into other categories
 * ||  errors where the specific type is not known.
 *
 * @interface UnknownError
 * @since 1.0.0
 */
export type UnknownError = {
  /** Error type identifier */
  readonly type: 'unknown';
  /** Human-readable error message */
  readonly message: string;
  /** Original error object, if available */
  readonly originalError?: unknown;
}

/**
 * Search component state interface
 *
 * This interface defines the internal state of the search component,
 * including query information, results, selection state, && UI state.
 *
 * @interface SearchState
 * @since 1.0.0
 */
export type SearchState = {
  /** Whether the search dropdown is currently open */
  readonly isOpen: boolean;
  /** Current search query text */
  readonly query: string;
  /** Array of search results */
  readonly results: readonly SearchResult[];
  /** Index of the currently selected result (-1 if none) */
  readonly selectedIndex: number;
  /** Whether a search operation is currently in progress */
  readonly isLoading: boolean;
  /** Timestamp of the last search query */
  readonly lastQueryTime: Date | null;
  /** Whether the last search result came from cache */
  readonly cacheHit: boolean;
}

/**
 * Event emitted when a pilot is selected
 *
 * This interface represents the event data when a user selects a pilot
 * from the search results, including the pilot data && interaction context.
 *
 * @interface PilotSelectedEvent
 * @since 1.0.0
 */
export type PilotSelectedEvent = {
  /** Event type identifier */
  readonly type: 'pilot-selected';
  /** The selected pilot data */
  readonly pilot: PilotWithComputedProps;
  /** When the selection occurred */
  readonly timestamp: Date;
  /** How the pilot was selected (keyboard, mouse, ||  touch) */
  readonly source: 'keyboard' | 'mouse' | 'touch';
}

/**
 * Event emitted when a search query is executed
 *
 * This interface represents the event data when a search is performed,
 * including the query && result information.
 *
 * @interface SearchQueryEvent
 * @since 1.0.0
 */
export type SearchQueryEvent = {
  /** Event type identifier */
  readonly type: 'search-query';
  /** The search query that was executed */
  readonly query: string;
  /** When the search was performed */
  readonly timestamp: Date;
  /** Number of results returned */
  readonly resultCount: number;
}

/**
 * Event emitted when search input receives focus
 *
 * This interface represents the event data when the search input
 * gains focus, including context about the previous state.
 *
 * @interface SearchFocusEvent
 * @since 1.0.0
 */
export type SearchFocusEvent = {
  /** Event type identifier */
  readonly type: 'search-focus';
  /** When focus was gained */
  readonly timestamp: Date;
  /** Previous query text, if any */
  readonly previousQuery: string | null;
}

/**
 * Event emitted when search input loses focus
 *
 * This interface represents the event data when the search input
 * loses focus, including the final query state.
 *
 * @interface SearchBlurEvent
 * @since 1.0.0
 */
export type SearchBlurEvent = {
  /** Event type identifier */
  readonly type: 'search-blur';
  /** When focus was lost */
  readonly timestamp: Date;
  /** Final query text when focus was lost */
  readonly finalQuery: string;
}

/**
 * State change event interface
 *
 * This interface represents an event that is emitted when the application
 * state changes, allowing components to react to state updates.
 *
 * @interface StateChangeEvent
 * @since 1.0.0
 */
export type StateChangeEvent = {
  /** Event type identifier */
  readonly type: 'state-changed';
  /** Previous application state */
  readonly previousState: AppState;
  /** Current application state */
  readonly currentState: AppState;
  /** When the state change occurred */
  readonly timestamp: Date;
}

/**
 * Theme change event interface
 *
 * This interface represents an event that is emitted when the application
 * theme is changed by the user.
 *
 * @interface ThemeChangeEvent
 * @since 1.0.0
 */
export type ThemeChangeEvent = {
  /** Event type identifier */
  readonly type: 'theme-change';
  /** The new theme that was selected */
  readonly theme: 'light' | 'dark' | 'system';
  /** The previous theme that was active */
  readonly previousTheme: 'light' | 'dark' | 'system';
  /** When the event occurred */
  readonly timestamp: Date;
}

/**
 * Union type for all application events
 *
 * This type represents all the different types of events that can be
 * emitted throughout the application, providing a unified event system.
 *
 * @typedef {PilotSelectedEvent | SearchQueryEvent | SearchFocusEvent | SearchBlurEvent | ThemeChangeEvent} AppEvent
 * @since 1.0.0
 */
export type AppEvent =
  | PilotSelectedEvent
  | SearchQueryEvent
  | SearchFocusEvent
  | SearchBlurEvent
  | StateChangeEvent
  | ThemeChangeEvent;

/**
 * Generic event callback function type
 *
 * This type represents a callback function that handles a specific
 * type of application event.
 *
 * @template T - The specific event type
 * @typedef {(event: T) => void} EventCallback
 * @since 1.0.0
 */
export type EventCallback<T extends AppEvent> = (event: T) => void;

/**
 * Function type for unsubscribing from events
 *
 * This type represents a function that can be called to remove
 * an event listener && clean up resources.
 *
 * @typedef {() => void} UnsubscribeFunction
 * @since 1.0.0
 */
export type UnsubscribeFunction = () => void;

/**
 * Search configuration interface
 *
 * This interface defines all the configurable parameters for the
 * search functionality, including timing, limits, && features.
 *
 * @interface SearchConfig
 * @since 1.0.0
 */
export type SearchConfig = {
  /** Debounce delay in milliseconds for search input */
  readonly debounceMs: number;
  /** Maximum number of search results to return */
  readonly maxResults: number;
  /** Minimum query length required to trigger search */
  readonly minQueryLength: number;
  /** CSS class name for highlighting search matches */
  readonly highlightClassName: string;
  /** Whether to enable fuzzy search functionality */
  readonly enableFuzzySearch: boolean;
  /** Whether to enable search result caching */
  readonly enableCaching: boolean;
  /** Cache time-to-live in milliseconds */
  readonly cacheTTL: number;
}

/**
 * API configuration interface
 *
 * This interface defines all the configurable parameters for API
 * operations, including timeouts, retry logic, && caching.
 *
 * @interface ApiConfig
 * @since 1.0.0
 */
export type ApiConfig = {
  /** Base URL for API requests */
  readonly baseUrl: string;
  /** Request timeout in milliseconds */
  readonly timeout: number;
  /** Number of retry attempts for failed requests */
  readonly retryAttempts: number;
  /** Delay between retry attempts in milliseconds */
  readonly retryDelay: number;
  /** Whether to enable API response caching */
  readonly enableCaching: boolean;
}

/**
 * Performance metrics data structure
 *
 * This interface represents a single performance measurement,
 * including operation details, timing, && optional metadata.
 *
 * @interface PerformanceMetrics
 * @since 1.0.0
 */
export type PerformanceMetrics = {
  /** Name ||  identifier of the measured operation */
  readonly operation: string;
  /** Duration of the operation in milliseconds */
  readonly duration: number;
  /** When the measurement was taken */
  readonly timestamp: Date;
  /** Additional context ||  metadata about the operation */
  readonly metadata?: Record<string, unknown>;
}

/**
 * Cache statistics interface
 *
 * This interface provides information about cache performance
 * && usage, including hit rates && capacity information.
 *
 * @interface CacheStats
 * @since 1.0.0
 */
export type CacheStats = {
  /** Number of cache hits */
  readonly hits: number;
  /** Number of cache misses */
  readonly misses: number;
  /** Current number of cached items */
  readonly size: number;
  /** Maximum number of items the cache can hold */
  readonly maxSize: number;
  /** Cache time-to-live in milliseconds */
  readonly ttl: number;
}

/**
 * Search performance statistics interface
 *
 * This interface provides detailed performance metrics for search
 * operations, including input handling, execution times, && cache usage.
 *
 * @interface SearchPerformanceStats
 * @since 1.0.0
 */
export type SearchPerformanceStats = {
  /** Performance metrics for input handling operations */
  readonly inputHandling?: {
    /** Average time in milliseconds */
    readonly avg: number;
    /** Minimum time in milliseconds */
    readonly min: number;
    /** Maximum time in milliseconds */
    readonly max: number;
    /** Number of measurements */
    readonly count: number;
  };
  /** Performance metrics for search execution operations */
  readonly searchExecution?: {
    /** Average time in milliseconds */
    readonly avg: number;
    /** Minimum time in milliseconds */
    readonly min: number;
    /** Maximum time in milliseconds */
    readonly max: number;
    /** Number of measurements */
    readonly count: number;
  };
  /** Cache usage statistics for search operations */
  readonly searchUtils?: {
    /** Total number of searches performed */
    readonly count: number;
    /** Number of cache hits */
    readonly cacheHits: number;
    /** Number of cache misses */
    readonly cacheMisses: number;
  };
  /** Virtual scroll status based on current result count */
  readonly virtualScroll?: {
    /** Whether virtual scroll is currently active */
    readonly active: boolean;
    /** Current number of results driving activation */
    readonly resultCount: number;
    /** Threshold at which virtual scroll activates */
    readonly threshold: number;
  };
}

/**
 * API performance statistics interface
 *
 * This interface provides performance metrics for API operations,
 * including response times && request counts.
 *
 * @interface ApiPerformanceStats
 * @since 1.0.0
 */
export type ApiPerformanceStats = {
  /** Array of performance metrics for API operations */
  readonly metrics: readonly PerformanceMetrics[];
  /** Average response time in milliseconds */
  readonly averageResponseTime: number;
}

/**
 * Application state performance statistics interface
 *
 * This interface provides performance metrics related to application
 * state management && data loading.
 *
 * @interface AppStatePerformanceStats
 * @since 1.0.0
 */
export type AppStatePerformanceStats = {
  /** Number of pilots currently loaded */
  readonly pilotsLoaded: number;
  /** Name of the currently selected pilot, if any */
  readonly selectedPilot: string | null;
  /** Whether the application is currently loading data */
  readonly isLoading: boolean;
  /** Whether there is currently an error state */
  readonly hasError: boolean;
  /** ISO string timestamp of the last update */
  readonly lastUpdated: string | null;
}

/**
 * Event emitter performance statistics interface
 *
 * This interface provides metrics about the event system,
 * including listener counts && event types.
 *
 * @interface EventEmitterPerformanceStats
 * @since 1.0.0
 */
export type EventEmitterPerformanceStats = {
  /** Array of event type names currently being listened to */
  readonly eventTypes: readonly string[];
  /** Total number of active event listeners */
  readonly totalListeners: number;
}

/**
 * Comprehensive performance statistics interface
 *
 * This interface aggregates all performance metrics from different
 * parts of the application into a single comprehensive view.
 *
 * @interface PerformanceStats
 * @since 1.0.0
 */
export type PerformanceStats = {
  /** Search-related performance metrics */
  readonly search: SearchPerformanceStats;
  /** API-related performance metrics */
  readonly api: ApiPerformanceStats;
  /** Application state performance metrics */
  readonly appState: AppStatePerformanceStats;
  /** General performance metrics */
  readonly performance: readonly PerformanceMetrics[];
  /** Event system performance metrics */
  readonly eventEmitter: EventEmitterPerformanceStats;
}

/**
 * Memory information interface for performance monitoring
 *
 * This interface provides information about JavaScript heap memory usage,
 * available in browsers that support the Performance Memory API.
 *
 * @interface MemoryInfo
 * @since 1.0.0
 */
export type MemoryInfo = {
  /** Currently used JavaScript heap size in bytes */
  readonly usedJSHeapSize: number;
  /** Total JavaScript heap size in bytes */
  readonly totalJSHeapSize: number;
  /** Maximum JavaScript heap size limit in bytes */
  readonly jsHeapSizeLimit: number;
}

/**
 * Extended Performance interface with memory information
 *
 * This interface extends the standard Performance interface to include
 * memory information when available in the browser.
 *
 * @interface ExtendedPerformance
 * @extends {Performance}
 * @since 1.0.0
 */
export type ExtendedPerformance = {
  /** Memory information, if available */
  readonly memory?: MemoryInfo;
} & Performance

/**
 * API service interface
 *
 * This interface defines the contract for API service implementations,
 * providing methods for data fetching && performance monitoring.
 *
 * @interface IApiService
 * @since 1.0.0
 */
export type IApiService = {
  /**
   * Fetches pilot data from the API
   *
   * @returns {Promise<readonly PilotWithComputedProps[]>} Promise resolving to pilot data
   * @throws {ApiError} When API request fails
   */
  fetchPilots(): Promise<readonly PilotWithComputedProps[]>;
  /**
   * Gets performance metrics for API operations
   *
   * @returns {readonly PerformanceMetrics[]} Array of performance metrics
   */
  getPerformanceMetrics(): readonly PerformanceMetrics[];
  /**
   * Gets average response time for a specific operation
   *
   * @param {string} operation - Name of the operation
   * @returns {number} Average response time in milliseconds
   */
  getAverageResponseTime(operation: string): number;
  /**
   * Cleans up resources && cancels pending requests
   */
  destroy(): void;
}

/**
 * Search component interface
 *
 * This interface defines the contract for search component implementations,
 * providing methods for data management && performance monitoring.
 *
 * @interface ISearchComponent
 * @since 1.0.0
 */
export type ISearchComponent = {
  /**
   * Sets the pilot data for search operations
   *
   * @param {readonly PilotWithComputedProps[]} pilots - Array of pilot data
   */
  setPilots(pilots: readonly PilotWithComputedProps[]): void;
  /**
   * Gets the current search component state
   *
   * @returns {Readonly<SearchState>} Current search state
   */
  getState(): Readonly<SearchState>;
  /**
   * Gets performance statistics for the search component
   *
   * @returns {Record<string, unknown>} Performance statistics object
   */
  getPerformanceStats(): Record<string, unknown>;
  /**
   * Clears all caches used by the search component
   */
  clearCaches(): void;
  /**
   * Cleans up resources && removes event listeners
   */
  destroy(): void;
}

/**
 * Pilot card component interface
 *
 * This interface defines the contract for pilot card component implementations,
 * providing methods for displaying pilot information.
 *
 * @interface IPilotCardComponent
 * @since 1.0.0
 */
export type IPilotCardComponent = {
  /**
   * Displays information for a specific pilot
   *
   * @param {PilotWithComputedProps} pilot - Pilot data to display
   */
  showPilot(pilot: PilotWithComputedProps): void;
  /**
   * Hides the pilot card
   */
  hideCard(): void;
  /**
   * Gets the currently displayed pilot, if any
   *
   * @returns {PilotWithComputedProps | null} Current pilot ||  null
   */
  getCurrentPilot(): PilotWithComputedProps | null;
  /**
   * Checks if the pilot card is currently visible
   *
   * @returns {boolean} True if the card is visible
   */
  isVisible(): boolean;
}

/**
 * Event emitter interface
 *
 * This interface defines the contract for event emitter implementations,
 * providing methods for event subscription && emission.
 *
 * @interface IEventEmitter
 * @since 1.0.0
 */
export type IEventEmitter = {
  /**
   * Subscribes to a specific event type
   *
   * @template T - The specific event type
   * @param {T['type']} eventType - Type of event to listen for
   * @param {EventCallback<T>} callback - Function to call when event occurs
   * @returns {UnsubscribeFunction} Function to unsubscribe from the event
   */
  on<T extends AppEvent>(
    eventType: T['type'],
    callback: EventCallback<T>
  ): UnsubscribeFunction;
  /**
   * Emits an event to all registered listeners
   *
   * @template T - The specific event type
   * @param {T} event - Event data to emit
   */
  emit<T extends AppEvent>(event: T): void;
  /**
   * Removes all listeners for a specific event type ||  all events
   *
   * @param {string} [eventType] - Event type to remove listeners for, ||  all if omitted
   */
  removeAllListeners(eventType?: string): void;
  /**
   * Gets the number of listeners for a specific event type
   *
   * @param {string} eventType - Event type to count listeners for
   * @returns {number} Number of listeners
   */
  listenerCount(eventType: string): number;
  /**
   * Gets all registered event types
   *
   * @returns {readonly string[]} Array of event type names
   */
  getEventTypes(): readonly string[];
  /**
   * Checks if there are any listeners for a specific event type
   *
   * @param {string} eventType - Event type to check
   * @returns {boolean} True if there are listeners
   */
  hasListeners(eventType: string): boolean;
  /**
   * Gets the total number of listeners across all event types
   *
   * @returns {number} Total number of listeners
   */
  getTotalListenerCount(): number;
}

/**
 * Performance monitor interface
 *
 * This interface defines the contract for performance monitoring implementations,
 * providing methods for timing operations && collecting metrics.
 *
 * @interface IPerformanceMonitor
 * @since 1.0.0
 */
export type IPerformanceMonitor = {
  /**
   * Starts a timer for a specific operation
   *
   * @param {string} label - Label for the operation being timed
   * @returns {() => void} Function to call when the operation completes
   */
  startTimer(label: string): () => void;
  /**
   * Gets the average time for a specific operation
   *
   * @param {string} label - Label of the operation
   * @returns {number} Average time in milliseconds
   */
  getAverageTime(label: string): number;
  /**
   * Gets detailed statistics for a specific operation
   *
   * @param {string} label - Label of the operation
   * @returns {Object} Statistics object with avg, min, max, && count
   */
  getStats(label: string): {
    avg: number;
    min: number;
    max: number;
    count: number;
  };
  /**
   * Gets statistics for all monitored operations
   *
   * @returns {Record<string, { avg: number; min: number; max: number; count: number }>} All statistics
   */
  getAllStats(): Record<
    string,
    { avg: number; min: number; max: number; count: number }
  >;
  /**
   * Clears all collected performance data
   */
  clear(): void;
}

/**
 * Search cache interface
 *
 * This interface defines the contract for search cache implementations,
 * providing methods for storing && retrieving search results.
 *
 * @template T - The type of data being cached
 * @interface ISearchCache
 * @since 1.0.0
 */
export type ISearchCache<T> = {
  /**
   * Retrieves cached results for a query
   *
   * @param {string} query - Search query
   * @returns {readonly T[] | null} Cached results ||  null if not found
   */
  get(query: string): readonly T[] | null;
  /**
   * Stores results for a query in the cache
   *
   * @param {string} query - Search query
   * @param {readonly T[]} results - Results to cache
   */
  set(query: string, results: readonly T[]): void;
  /**
   * Clears all cached data
   */
  clear(): void;
  /**
   * Gets the current number of cached items
   *
   * @returns {number} Number of cached items
   */
  get size(): number;
  /**
   * Gets cache statistics
   *
   * @returns {Object} Cache statistics object
   */
  getStats(): { size: number; maxSize: number; ttl: number };
}

/**
 * Main application interface
 *
 * This interface defines the contract for the main application class,
 * providing methods for state management && performance monitoring.
 *
 * @interface IApp
 * @since 1.0.0
 */
export type IApp = {
  /**
   * Gets the current application state
   *
   * @returns {Readonly<AppState>} Current application state
   */
  getState(): Readonly<AppState>;
  /**
   * Gets comprehensive performance statistics
   *
   * @returns {PerformanceStats} Performance statistics object
   */
  getPerformanceStats(): PerformanceStats;
  /**
   * Clears all performance caches
   */
  clearPerformanceCaches(): void;
  /**
   * Cleans up resources && destroys the application
   */
  destroy(): void;
}

/**
 * Type guard function to check if a value is a valid Pilot object
 *
 * This function performs runtime validation to ensure a value conforms
 * to the Pilot interface structure.
 *
 * @param {unknown} value - Value to check
 * @returns {value is Pilot} True if the value is a valid Pilot object
 * @since 1.0.0
 */
export const isPilot = (value: unknown): value is Pilot => {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Pilot).first === 'string' &&
    typeof (value as Pilot).last === 'string' &&
    typeof (value as Pilot).serial === 'string' &&
    typeof (value as Pilot).callsign === 'string'
  );
};

/**
 * Type guard function to check if a value is a valid array of Pilot objects
 *
 * This function performs runtime validation to ensure a value is an array
 * where all elements conform to the Pilot interface.
 *
 * @param {unknown} value - Value to check
 * @returns {value is readonly Pilot[]} True if the value is a valid Pilot array
 * @since 1.0.0
 */
export const isPilotsArray = (value: unknown): value is readonly Pilot[] => {
  return Array.isArray(value) && value.every(isPilot);
};

/**
 * Utility type to make specific properties optional
 *
 * This type creates a new type where specified properties are optional
 * while keeping all other properties required.
 *
 * @template T - The base type
 * @template K - The keys to make optional
 * @typedef {Omit<T, K> & Partial<Pick<T, K>>} PartialBy
 * @since 1.0.0
 */
export type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/**
 * Utility type to make specific properties required
 *
 * This type creates a new type where specified properties are required
 * while keeping all other properties as they are.
 *
 * @template T - The base type
 * @template K - The keys to make required
 * @typedef {T & Required<Pick<T, K>>} RequiredBy
 * @since 1.0.0
 */
export type RequiredBy<T, K extends keyof T> = T & Required<Pick<T, K>>;

/**
 * Utility type to make all properties deeply readonly
 *
 * This type recursively makes all properties readonly, including
 * nested objects && arrays.
 *
 * @template T - The type to make deeply readonly
 * @typedef {Object} DeepReadonly
 * @since 1.0.0
 */
export type DeepReadonly<T> = {
  readonly [P in keyof T]: T[P] extends object ? DeepReadonly<T[P]> : T[P];
};

/**
 * Result pattern for better error handling
 * @template T - Success value type
 * @template E - Error type
 */
export type Result<T, E = AppError> = Success<T> | Failure<E>;

/**
 * Success result variant
 */
export type Success<T> = {
  readonly success: true;
  readonly data: T;
}

/**
 * Failure result variant
 */
export type Failure<E> = {
  readonly success: false;
  readonly error: E;
}

/**
 * Creates a success result
 */
export const success = <T>(data: T): Success<T> => ({
  success: true,
  data
});

/**
 * Creates a failure result
 */
export const failure = <E>(error: E): Failure<E> => ({
  success: false,
  error
});

/**
 * Type guard for success results
 */
export const isSuccess = <T, E>(result: Result<T, E>): result is Success<T> => {
  return result.success;
};

/**
 * Type guard for failure results
 */
export const isFailure = <T, E>(result: Result<T, E>): result is Failure<E> => {
  return !result.success;
};

/**
 * Option type for nullable values
 * @template T - The wrapped type
 */
export type Option<T> = Some<T> | None;

/**
 * Some variant of Option
 */
export type Some<T> = {
  readonly isSome: true;
  readonly isNone: false;
  readonly value: T;
}

/**
 * None variant of Option
 */
export type None = {
  readonly isSome: false;
  readonly isNone: true;
}

/**
 * Creates a Some option
 */
export const some = <T>(value: T): Some<T> => ({
  isSome: true,
  isNone: false,
  value
});

/**
 * Creates a None option
 */
export const none: None = {
  isSome: false,
  isNone: true
};

/**
 * Creates an option from a nullable value
 */
export const fromNullable = <T>(value: T | null | undefined): Option<T> => {
  return value != null ? some(value) : none;
};

/**
 * Lifecycle interface for components
 *
 * This interface defines the standard lifecycle methods that components
 * should implement for proper initialization && cleanup
 *
 * @interface ILifecycle
 * @since 1.0.0
 */
export type ILifecycle = {
  /**
   * Initializes the component
   */
  initialize(): void;
  /**
   * Cleans up resources && destroys the component
   */
  destroy(): void;
  /**
   * Checks if the component has been initialized
   *
   * @returns {boolean} True if the component is initialized
   */
  isInitialized(): boolean;
}

/**
 * Error handler interface
 *
 * This interface defines the contract for error handling implementations,
 * providing methods for error processing && user notification.
 *
 * @interface IErrorHandler
 * @since 1.0.0
 */
export type IErrorHandler = {
  /**
   * Handles an application error
   *
   * @param {AppError} error - The error to handle
   */
  handleError(error: AppError): void;
  /**
   * Logs an error with optional context
   *
   * @param {AppError} error - The error to log
   * @param {Record<string, unknown>} [context] - Additional context information
   */
  logError(error: AppError, context?: Record<string, unknown>): void;
  /**
   * Shows an error message to the user
   *
   * @param {string} message - Error message to display
   */
  showUserError(message: string): void;
}

/**
 * Performance tracker interface
 *
 * This interface defines the contract for performance tracking implementations,
 * providing methods for tracking both synchronous && asynchronous operations.
 *
 * @interface IPerformanceTracker
 * @since 1.0.0
 */
export type IPerformanceTracker = {
  /**
   * Tracks a synchronous operation
   *
   * @template T - The return type of the operation
   * @param {string} operation - Name of the operation
   * @param {() => T} fn - Function to track
   * @returns {T} Result of the function
   */
  trackOperation<T>(operation: string, function_: () => T): T;
  /**
   * Tracks an asynchronous operation
   *
   * @template T - The return type of the operation
   * @param {string} operation - Name of the operation
   * @param {() => Promise<T>} fn - Async function to track
   * @returns {Promise<T>} Promise resolving to the result
   */
  trackAsyncOperation<T>(operation: string, function_: () => Promise<T>): Promise<T>;
  /**
   * Gets all collected performance metrics
   *
   * @returns {readonly PerformanceMetrics[]} Array of performance metrics
   */
  getMetrics(): readonly PerformanceMetrics[];
  /**
   * Clears all collected performance metrics
   */
  clearMetrics(): void;
}

/**
 * Application configuration interface
 *
 * This interface defines all configurable parameters for the application,
 * including API settings, search configuration, UI settings, && performance
 * monitoring thresholds.
 *
 * @interface AppConfig
 * @since 1.0.0
 */
export type AppConfig = {
  /** API configuration settings */
  readonly api: ApiExtendedConfig;
  /** Search functionality configuration */
  readonly search: SearchConfig;
  /** User interface configuration */
  readonly ui: {
    /** Maximum height for search results in pixels */
    readonly searchResultsMaxHeightPx: number;
  };
  /** Virtual scrolling configuration */
  readonly virtualScroll: {
    /** Number of results to switch to virtual scrolling */
    readonly threshold: number;
    /** Height of each virtual scroll item in pixels */
    readonly itemHeight: number;
    /** Number of items to render outside the visible area */
    readonly overscan: number;
  };
  /** Performance dashboard configuration */
  readonly performanceDashboard: {
    /** Update frequency for the dashboard in milliseconds */
    readonly updateFrequencyMs: number;
    /** Performance thresholds for different metrics */
    readonly thresholds: {
      /** Input handling performance thresholds */
      readonly inputHandling: {
        /** Good performance threshold in milliseconds */
        readonly good: number;
        /** Warning performance threshold in milliseconds */
        readonly warning: number;
      };
      /** Search execution performance thresholds */
      readonly searchExecution: {
        /** Good performance threshold in milliseconds */
        readonly good: number;
        /** Warning performance threshold in milliseconds */
        readonly warning: number;
      };
      /** Cache hit rate performance thresholds */
      readonly cacheHitRate: {
        /** Good performance threshold as percentage */
        readonly good: number;
        /** Warning performance threshold as percentage */
        readonly warning: number;
      };
      /** API response time performance thresholds */
      readonly apiResponseTime: {
        /** Good performance threshold in milliseconds */
        readonly good: number;
        /** Warning performance threshold in milliseconds */
        readonly warning: number;
      };
      /** Error rate performance thresholds */
      readonly errorRate: {
        /** Good performance threshold as percentage */
        readonly good: number;
        /** Warning performance threshold as percentage */
        readonly warning: number;
        /** Whether thresholds are reversed (lower is better) */
        readonly reverse: boolean;
      };
    };
  };
  /** Caching configuration */
  readonly caching: {
    /** Search results cache configuration */
    readonly searchResults: {
      /** Maximum number of cached search results */
      readonly maxSize: number;
      /** Time-to-live for cached results in milliseconds */
      readonly ttlMs: number;
    };
    /** Search utilities cache configuration */
    readonly searchUtils: {
      /** Maximum number of cached utility results */
      readonly maxSize: number;
      /** Time-to-live for cached utility results in milliseconds */
      readonly ttlMs: number;
    };
  };
}

/**
 * Extended API configuration interface
 *
 * This interface extends the base API configuration with additional
 * settings for caching, user agents, && endpoint configuration.
 *
 * @interface ApiExtendedConfig
 * @extends {ApiConfig}
 * @since 1.0.0
 */
export type ApiExtendedConfig = {
  /** Maximum age for cached responses in seconds */
  readonly cacheMaxAgeSeconds: number;
  /** User agent string for API requests */
  readonly userAgent: string;
  /** API endpoint configuration */
  readonly endpoints: {
    /** Endpoint for pilot data */
    readonly pilots: string;
  };
} & ApiConfig
