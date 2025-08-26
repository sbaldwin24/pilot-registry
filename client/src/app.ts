/**
 * @fileoverview Main application module for the Pilot Registry
 *
 * This module contains the core application logic, state management, && component
 * coordination for the Pilot Registry application. It implements a modular architecture
 * with dependency injection for better testability && maintainability.
 *
 * The application provides:
 * - Centralized state management for pilot data && UI state
 * - Component coordination && event handling
 * - Performance monitoring && tracking
 * - Error handling && user feedback
 * - Lifecycle management for all components
 * - Dynamic imports && lazy loading for optimal bundle size
 *
 * Key features:
 * - Dependency injection pattern for loose coupling
 * - Event-driven architecture for component communication
 * - Comprehensive error handling with user-friendly messages
 * - Performance tracking for optimization insights
 * - Memory leak prevention && resource cleanup
 * - Code splitting && lazy loading
 *
 * @module app
 * @author Sterling Baldwin
 * @version 1.0.0
 */

import { PilotCard } from './components/PilotCard';
import { ThemeSwitch } from './components/ThemeSwitch';
import { SearchEnhanced } from './search-enhanced';
import { ApiService } from './services/api-service';
import { ApiError } from './types';
import { EventEmitter } from './utils/event-emitter';

import type {
  AppError,
  AppState,
  IApiService,
  IApp,
  IErrorHandler,
  IEventEmitter,
  IPerformanceTracker,
  IPilotCardComponent,
  ISearchComponent,
  PerformanceMetrics,
  PerformanceStats,
  PilotSelectedEvent,
  StateChangeEvent
} from './types';

/** Dynamic imports for lazy loading */
type PerformanceDashboardModule =
  typeof import('./components/PerformanceDashboard');
type PerformanceDashboard = PerformanceDashboardModule['PerformanceDashboard'];

/**
 * Error handler implementation for the application
 *
 * This class provides comprehensive error handling capabilities including
 * error logging, user notification, && error categorization. It implements
 * the IErrorHandler interface && provides both console logging && user-facing
 * error messages.
 *
 * Features:
 * - Categorized error handling (API, network, validation, unknown)
 * - Structured error logging with context
 * - User-friendly error notifications
 * - Animated error message display
 * - Automatic error message cleanup
 *
 * @class ErrorHandler
 * @implements {IErrorHandler}
 *
 * @returns {void}
 * @since 1.0.0
 */
class ErrorHandler implements IErrorHandler {
  /**
   * Handles application errors with appropriate categorization && logging
   *
   * This method processes errors based on their type && provides appropriate
   * handling for each category. It logs errors to the console && may display
   * user-friendly messages for certain error types.
   *
   * @param {AppError} error - The error to handle
   * @since 1.0.0
   */
  handleError(error: AppError): void {
    console.error('Application error:', error);

    this.logError(error);
  }

  /**
   * Logs errors with structured information && optional context
   *
   * This method creates detailed error logs with categorized information
   * based on the error type. It includes relevant metadata such as HTTP
   * status codes, endpoints, field names, && original error objects.
   *
   * @param {AppError} error - The error to log
   * @param {Record<string, unknown>} [context] - Additional context information
   *
   * @returns {void}
   * @since 1.0.0
   */
  logError(error: AppError, context?: Record<string, unknown>): void {
    let errorDetails: Record<string, unknown> = { message: error.message };

    if (error instanceof ApiError) {
      errorDetails = {
        type: 'api',
        message: error.message,
        status: error.status,
        endpoint: error.endpoint
      };
    } else if (error.type === 'network') {
      errorDetails = {
        type: 'network',
        message: error.message,
        statusCode: error.statusCode,
        retryable: error.retryable
      };
    } else if (error.type === 'validation') {
      errorDetails = {
        type: 'validation',
        message: error.message,
        field: error.field,
        value: error.value
      };
    } else if (error.type === 'unknown') {
      errorDetails = {
        type: 'unknown',
        message: error.message,
        originalError: error.originalError
      };
    }

    const errorLog = {
      timestamp: new Date().toISOString(),
      error: errorDetails,
      context
    };

    console.error('Error logged:', errorLog);
  }

  /**
   * Shows user-friendly error messages with animated display
   *
   * This method creates && displays animated error messages to the user.
   * The messages are positioned in the top-right corner of the screen and
   * automatically disappear after 5 seconds. They include smooth animations
   * for better user experience.
   *
   * @param {string} message - The error message to display
   *
   * @returns {void}
   * @since 1.0.0
   */
  showUserError(message: string): void {
    const errorElement = document.createElement('div');

    errorElement.className = 'error-message';
    errorElement.textContent = message;
    errorElement.style.cssText = `
      animation: slide-in-right 0.3s ease-out;
      background-color: oklch(66.36% 0.2231 25.7);
      border-radius: 4px;
      box-shadow: 0 4px 6px oklch(0 0 0 / 10%);
      color: white;
      padding-block: 12px;
      padding-inline: 16px;
      position: fixed;
      right: 20px;
      top: 20px;
      z-index: 1000;
    `;

    document.body.appendChild(errorElement);

    /** Remove after 5 seconds */
    setTimeout(() => {
      if (errorElement.parentNode !== null) {
        errorElement.style.animation = 'slideOutRight 0.3s ease-in';

        setTimeout(() => {
          if (errorElement.parentNode !== null) {
            errorElement.parentNode.removeChild(errorElement);
          }
        }, 300);
      }
    }, 5000);
  }
}

/**
 * Performance tracker for monitoring application operations
 *
 * This class provides comprehensive performance monitoring capabilities
 * for both synchronous && asynchronous operations. It tracks execution
 * times, collects metrics, && provides insights for performance optimization.
 *
 * Features:
 * - Synchronous && asynchronous operation tracking
 * - Automatic metric collection && storage
 * - Memory leak prevention with size limits
 * - Detailed performance statistics
 * - Metadata support for additional context
 *
 * @class PerformanceTracker
 * @implements {IPerformanceTracker}
 *
 * @returns {void}
 * @since 1.0.0
 */
class PerformanceTracker implements IPerformanceTracker {
  /** Array to store performance metrics */
  private readonly metrics: PerformanceMetrics[] = [];

  /**
   * Tracks the execution time of a synchronous operation
   *
   * This method wraps a synchronous function && measures its execution time.
   * It automatically handles errors && records them in the metrics. The
   * result of the function is returned unchanged.
   *
   * @template T - The return type of the operation
   * @param {string} operation - Name || identifier of the operation
   * @param {() => T} fn - The function to track
   *
   * @returns {T} The result of the function
   * @since 1.0.0
   */
  trackOperation<T>(operation: string, function_: () => T): T {
    const start = performance.now();

    try {
      const result = function_();
      this.recordMetric(operation, performance.now() - start);

      return result;
    } catch (error) {
      this.recordMetric(operation, performance.now() - start, { error: true });

      throw error;
    }
  }

  /**
   * Tracks the execution time of an asynchronous operation
   *
   * This method wraps an asynchronous function && measures its execution time.
   * It automatically handles errors && records them in the metrics. The
   * promise result is returned unchanged.
   *
   * @template T - The return type of the operation
   * @param {string} operation - Name || identifier of the operation
   * @param {() => Promise<T>} fn - The async function to track
   * @param {Record<string, unknown>} [metadata] - Optional contextual data for the metric.
   *
   * @returns {Promise<T>} Promise resolving to the result
   * @since 1.0.0
   */
  async trackAsyncOperation<T>(
    operation: string,
    function_: () => Promise<T>
  ): Promise<T> {
    const start = performance.now();

    try {
      const result = await function_();

      this.recordMetric(operation, performance.now() - start);

      return result;
    } catch (error) {
      this.recordMetric(operation, performance.now() - start, { error: true });

      throw error;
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
  getMetrics(): readonly PerformanceMetrics[] {
    return [...this.metrics];
  }

  /**
   * Clears all collected performance metrics
   *
   * This method removes all stored performance metrics, freeing up memory
   * && allowing for a fresh start in performance monitoring.
   *
   * @since 1.0.0
   */
  clearMetrics(): void {
    this.metrics.length = 0;
  }

  /**
   * Records a performance metric for an operation
   *
   * - Adds a metric entry containing the operation name, duration, && a timestamp
   * - Conditionally includes `metadata` only when provided
   * - OMITTED if `undefined`
   * - Only keeps the most recent 1,000 metrics to limit memory usage
   *
   * @private
   * @param {string} operation - A short identifier for the operation being measured.
   * @param {number} duration - The elapsed time of the operation in milliseconds.
   * @param {Record<string, unknown>} [metadata] - Optional contextual data for the metric.
   *
   * @returns {void}
   */
  private recordMetric(
    operation: string,
    duration: number,
    metadata?: Record<string, unknown>
  ): void {
    this.metrics.push({
      operation,
      duration,
      timestamp: new Date(),
      ...(metadata !== undefined ? { metadata } : {})
    } satisfies PerformanceMetrics);

    /** Memory leak prevention */
    if (this.metrics.length > 1000) {
      this.metrics.splice(0, this.metrics.length - 1000);
    }
  }
}

/**
 * Main application class with state management && component coordination
 *
 * This class serves as the central orchestrator for the Pilot Registry application.
 * It manages application state, coordinates between components, handles events,
 * && provides a unified interface for the application lifecycle.
 *
 * Architecture features:
 * - Dependency injection for better testability
 * - Event-driven component communication
 * - Centralized state management
 * - Comprehensive error handling
 * - Performance monitoring integration
 * - Memory leak prevention
 * - Dynamic imports && lazy loading
 *
 * The application follows a modular architecture where components are loosely
 * coupled && communicate through events. This design promotes maintainability,
 * testability, && extensibility.
 *
 * @class App
 * @implements {IApp}
 * @since 1.0.0
 */
export class App implements IApp {
  /** API service for data fetching */
  private readonly apiService: IApiService;
  /** Event emitter for component communication */
  private readonly eventEmitter: IEventEmitter;
  /** Search component instance */
  private search: ISearchComponent | null;
  /** Pilot card component for displaying pilot details */
  private readonly pilotCard: IPilotCardComponent;
  /** Theme switch component for theme switching */
  private readonly themeSwitch: ThemeSwitch;

  /** Performance dashboard component (lazy loaded) */
  private performanceDashboard: PerformanceDashboard | null = null;
  /** Performance dashboard instance */
  private performanceDashboardInstance: unknown = null;

  /** Error handler for application errors */
  private readonly errorHandler: IErrorHandler;
  /** Performance tracker for monitoring operations */
  private readonly performanceTracker: IPerformanceTracker;
  /** Current application state */
  private state: AppState;
  /** Whether the application has been initialized */
  private isInitialized = false;

  /**
   * Creates a new application instance
   *
   * This constructor initializes the application with optional dependency
   * injection for better testability. If dependencies are not provided,
   * default implementations are used.
   *
   * The initialization process:
   * 1. Sets up dependencies with fallbacks
   * 2. Initializes application state
   * 3. Sets up event listeners
   * 4. Begins loading pilot data
   *
   * @param {IApiService} [apiService] - API service implementation
   * @param {IEventEmitter} [eventEmitter] - Event emitter implementation
   * @param {ISearchComponent} [search] - Search component implementation
   * @param {IPilotCardComponent} [pilotCard] - Pilot card component implementation
   * @param {IErrorHandler} [errorHandler] - Error handler implementation
   * @param {IPerformanceTracker} [performanceTracker] - Performance tracker implementation
   * @since 1.0.0
   */
  constructor(
    apiService?: IApiService,
    eventEmitter?: IEventEmitter,
    search?: ISearchComponent,
    pilotCard?: IPilotCardComponent,
    errorHandler?: IErrorHandler,
    performanceTracker?: IPerformanceTracker
  ) {
    console.log('App: Constructor started');

    try {
      console.log('App: Creating ApiService...');
      this.apiService = apiService ?? new ApiService();
      console.log('App: ApiService created');

      console.log('App: Creating EventEmitter...');
      this.eventEmitter = eventEmitter ?? new EventEmitter();
      console.log('App: EventEmitter created');

      /** Wait for the DOM to be ready before SearchEnhanced is initialized */
      this.search = search ?? null;
      console.log('App: Search component set to null (will be initialized later)');

      console.log('App: Creating PilotCard...');
      this.pilotCard = pilotCard ?? new PilotCard();
      console.log('App: PilotCard created');

      console.log('App: Creating ErrorHandler...');
      this.errorHandler = errorHandler ?? new ErrorHandler();
      console.log('App: ErrorHandler created');

      console.log('App: Creating PerformanceTracker...');
      this.performanceTracker = performanceTracker ?? new PerformanceTracker();
      console.log('App: PerformanceTracker created');

      /** Init theme switch with event emitter */
      console.log('App: Creating ThemeSwitch...');
      this.themeSwitch = new ThemeSwitch(this.eventEmitter);
      console.log('App: ThemeSwitch created');

      /** Init state */
      console.log('App: Initializing state...');
      const initialState = {
        pilots: [],
        selectedPilot: null,
        isLoading: false,
        error: null,
        lastUpdated: null
      } satisfies AppState;

      this.state = initialState;
      console.log('App: State initialized');

      /** Event listeners */
      console.log('App: Setting up event listeners...');
      this.setupEventListeners();
      console.log('App: Event listeners set up');
    } catch (error) {
      console.error('App: Constructor failed:', error);
      throw error;
    }

    /** Wait for DOM to be ready before initializing */
    console.log('App: Document ready state:', document.readyState);
    if (document.readyState === 'loading') {
      console.log('App: Waiting for DOMContentLoaded event');
      document.addEventListener('DOMContentLoaded', () => {
        console.log('App: DOMContentLoaded event fired, initializing app');
        this.initializeApp();
      });
    } else {
      console.log('App: DOM already ready, initializing app immediately');
      this.initializeApp();
    }
  }

  /**
   * Checks if the application is ready for use
   *
   * This method determines whether the application has been fully initialized
   * && has loaded the necessary pilot data. It's useful for determining
   * when the application is ready to handle user interactions.
   *
   * Note: The application can be "ready" even if search functionality is unavailable.
   *
   * @returns {boolean} True if the app is ready, false otherwise
   * @since 1.0.0
   */
  public isReady(): boolean {
    return this.isInitialized && this.state.pilots.length > 0;
  }

  /**
   * Checks if the search functionality is available
   *
   * This method determines whether the search component was successfully
   * initialized && is ready for use.
   *
   * @returns {boolean} True if search is available, false otherwise
   * @since 1.0.0
   */
  public isSearchAvailable(): boolean {
    return this.search !== null;
  }

  /**
   * Sets up event listeners for application events
   *
   * This method registers event handlers for various application events.
   * It establishes the communication channels between components and
   * ensures proper event flow throughout the application.
   *
   * @returns {void}
   * @since 1.0.0
   */
  private setupEventListeners(): void {
    this.eventEmitter.on('pilot-selected', this.handlePilotSelected);
  }

  /**
   * Initializes the application by loading pilot data
   *
   * This method performs the initial setup of the application, including
   * initializing the search component && loading pilot data from the API.
   * It handles errors gracefully && ensures the application is in a
   * consistent state after initialization.
   *
   * @returns {Promise<void>} Promise that resolves when initialization is complete
   * @since 1.0.0
   */
  private async initializeApp(): Promise<void> {
    console.log('App: initializeApp() called');
    console.log('App: DOM elements check:');
    console.log(
      `App: - theme-switch-container exists:
      ${!!document.getElementById('theme-switch-container')}
    `
    );
    console.log(
      `App: - performance-dashboard-container exists:
      ${!!document.getElementById('performance-dashboard-container')}
    `
    );
    console.log(
      `App: - search-form exists:
      ${!!document.querySelector('.search-form')}
    `
    );

    try {
      let searchInitialized = false;

      /** Once the DOM is ready, initialize the Search component */
      if (this.search === null) {
        try {
          // Check if required DOM elements exist before creating SearchEnhanced
          const searchForm = document.querySelector('.search-form');
          const searchInput = searchForm?.querySelector('.search-form__input');
          const searchOverlay = document.querySelector('.search-overlay');

          if (searchForm && searchInput && searchOverlay) {
            this.search = new SearchEnhanced(this.eventEmitter as EventEmitter);
            console.log('App: SearchEnhanced initialized successfully');
            searchInitialized = true;
          } else {
            console.warn('App: Required search DOM elements not found, skipping search initialization');
            console.log('App: Search elements check:', {
              searchForm: !!searchForm,
              searchInput: !!searchInput,
              searchOverlay: !!searchOverlay
            });
            searchInitialized = false;
          }
        } catch (error) {
          console.error(`Failed to initialize SearchEnhanced:`, error);
          console.warn(
            'Application will continue in degraded mode without search functionality'
          );

          this.errorHandler.handleError(this.createAppError(error));

          /** Continue initialization even without search functionality */
          searchInitialized = false;
        }
      } else {
        searchInitialized = true;
      }

      /** Initialize theme switch component */
      try {
        this.initializeThemeSwitch();
        console.log('App: Theme switch initialized successfully');
      } catch (error) {
        console.error('App: Failed to initialize theme switch:', error);
        // Continue without theme switch
      }

      /** Always load pilots, even if search failed to initialize */
      await this.loadPilots();

      this.isInitialized = true;

      /** Show user warning if search is not available */
      if (!searchInitialized) {
        this.errorHandler.showUserError(
          'Search functionality is temporarily unavailable. Please refresh the page.'
        );
      }

      /** Lazy load performance dashboard only when needed */
      try {
        void this.setupPerformanceDashboard();
        console.log('App: Performance dashboard setup initiated');
      } catch (error) {
        console.error('App: Failed to setup performance dashboard:', error);
        // Continue without performance dashboard
      }
    } catch (error) {
      this.errorHandler.handleError(this.createAppError(error));
    }
  }

  /**
   * Initializes the theme switch component
   *
   * This method initializes the theme switch component && places it
   * in the designated container in the header.
   *
   * @returns {void}
   * @since 1.0.0
   */
  private initializeThemeSwitch(): void {
    try {
      console.log('App: Initializing theme switch...');
      console.log(`App: Theme switch instance: ${this.themeSwitch}`);

      this.themeSwitch.initialize();
      console.log('App: Theme switch initialized');

      const container = document.getElementById('theme-switch-container');
      console.log(
        `'App: Theme switch container found: ${!!container} ${container}`
      );

      if (container) {
        /** Add a visible indicator that we reached this point */
        container.innerHTML =
          '<div class="debug-indicator debug-indicator--error">Theme Switch Loading...</div>';

        const themeSwitchElement = this.themeSwitch.getContainer();
        console.log(
          `App: Theme switch element created:
          ${!!themeSwitchElement},
          ${themeSwitchElement}`
        );

        if (themeSwitchElement) {
          /** Clear loading indicator */
          container.innerHTML = '';
          container.appendChild(themeSwitchElement);

          console.log('App: Theme switch element appended to container');
          console.log(`
            App: Container children after append:
            ${container.children.length}
          `);
        } else {
          console.error('App: Theme switch element is null');
          container.innerHTML =
            '<div class="debug-indicator debug-indicator--error">Theme Switch Error: No Element</div>';
        }
      } else {
        console.error('App: Theme switch container not found in DOM');
        console.log(`
          App: Available elements with "theme" in ID:
          ${Array.from(document.querySelectorAll('[id*="theme"]')).map(
            element => element.id
          )}
        `);
      }
    } catch (error) {
      console.error(`App: Failed to initialize theme switch:', ${error}`);
    }
  }

  /**
   * Sets up the performance dashboard with lazy loading
   *
   * This method dynamically imports the performance dashboard component
   * only when it's needed, reducing the initial bundle size.
   *
   * @returns {void}
   * @since 1.0.0
   */
  private setupPerformanceDashboard(): void {
    console.log('App: Setting up performance dashboard...');

    import('./components/PerformanceDashboard')
      .then(module => {
        console.log('App: Performance dashboard module loaded', module);
        this.performanceDashboard = module.PerformanceDashboard;

        const container = document.getElementById(
          'performance-dashboard-container'
        );
        console.log(
          'App: Performance dashboard container found:',
          !!container,
          container
        );
        console.log(
          'App: Available elements with "performance" in ID:',
          Array.from(document.querySelectorAll('[id*="performance"]')).map(
            element => element.id
          )
        );

        if (!container) {
          console.error(
            'App: Performance dashboard container not found in DOM'
          );
          return;
        }

        /** Add a visible indicator */
        container.innerHTML =
          '<div class="debug-indicator debug-indicator--loading">Performance Dashboard Loading...</div>';

        console.log('App: Creating performance dashboard instance...');
        this.performanceDashboardInstance = new this.performanceDashboard(
          this,
          container
        );
        console.log(
          `App: Performance dashboard instance created:
          ${this.performanceDashboardInstance}
        `
        );
        console.log(
          `App: Container children after dashboard creation:
          ${container.children.length}
        `
        );
      })
      .catch(error => {
        console.error(`App: Failed to load performance dashboard: ${error}`);
      });
  }

  /**
   * Loads pilot data from the API with error handling && performance tracking
   *
   * This method fetches pilot data from the API && updates the application state.
   * It includes comprehensive error handling, performance tracking, && user
   * feedback. The method also updates the search component with the loaded data.
   *
   * @returns {Promise<void>} Promise that resolves when pilot data is loaded
   * @since 1.0.0
   */
  private async loadPilots(): Promise<void> {
    return this.performanceTracker.trackAsyncOperation(
      'loadPilots',
      async () => {
        this.setState({ isLoading: true, error: null });

        try {
          const pilots = await this.apiService.fetchPilots();

          this.setState({
            pilots,
            isLoading: false,
            error: null,
            lastUpdated: new Date()
          });

          if (this.search !== null) {
            this.search.setPilots(pilots);
          }

          console.info(`Successfully loaded ${pilots.length} pilots`);
        } catch (error) {
          const appError = this.createAppError(error);

          this.setState({
            isLoading: false,
            error: appError
          });

          this.errorHandler.handleError(appError);
          this.errorHandler.showUserError(this.getErrorMessage(appError));
        }
      }
    );
  }

  /**
   * Handles pilot selection events from the search component
   *
   * This method processes pilot selection events && updates the application
   * state accordingly. It also triggers the display of pilot information
   * in the pilot card component.
   *
   * @param {PilotSelectedEvent} event - The pilot selection event
   *
   * @returns {void}
   * @since 1.0.0
   */
  private handlePilotSelected = (event: PilotSelectedEvent): void => {
    this.performanceTracker.trackOperation('pilotSelection', () => {
      this.setState({ selectedPilot: event.pilot });
      this.pilotCard.showPilot(event.pilot);
    });
  };

  /**
   * Updates application state immutably with performance optimization
   *
   * This method updates the application state by creating a new state object
   * with the provided updates merged in. It includes performance optimization
   * to prevent unnecessary re-renders && state updates.
   *
   * @param {Partial<AppState>} updates - The state updates to apply
   * @param {boolean} [forceUpdate=false] - Whether to force update even if values are the same
   * @since 1.0.0
   */
  private setState(
    updates: Partial<AppState>,
    forceUpdate: boolean = false
  ): void {
    /** Performance optimization: check if state actually changed */
    const hasChanges = Object.keys(updates).some(key => {
      const currentValue = this.state[key as keyof AppState];
      const newValue = updates[key as keyof AppState];

      return forceUpdate || currentValue !== newValue;
    });

    if (!hasChanges) {
      return;
    }

    const previousState = this.state;
    this.state = { ...this.state, ...updates };

    /** Notify components of state change (React-like pattern) */
    this.notifyStateChange(previousState, this.state);
  }

  /**
   * Notifies components of state changes for reactive updates
   *
   * This method implements a React-like state change notification system
   * that allows components to react to state changes efficiently.
   *
   * @param {AppState} previousState - The previous state
   * @param {AppState} currentState - The current state
   *
   * @returns {void}
   * @since 1.0.0
   */
  private notifyStateChange(
    previousState: AppState,
    currentState: AppState
  ): void {
    this.eventEmitter.emit({
      type: 'state-changed',
      previousState,
      currentState,
      timestamp: new Date()
    } as StateChangeEvent);

    /** Update search component if pilots changed */
    if (previousState.pilots !== currentState.pilots && this.search !== null) {
      this.search.setPilots(currentState.pilots);
    }
  }

  /**
   * Creates an AppError from various error types
   *
   * This method converts different types of errors into the standardized
   * AppError format. It handles API errors, network errors, && unknown
   * errors, providing appropriate categorization && metadata.
   *
   * @param {unknown} error - The error to convert
   * @returns {AppError} The standardized application error
   * @since 1.0.0
   */
  private createAppError(error: unknown): AppError {
    if (error instanceof ApiError) {
      return error;
    }

    if (error instanceof Error) {
      return {
        type: 'network',
        message: error.message,
        retryable: true
      };
    }

    return {
      type: 'unknown',
      message: 'An unexpected error occurred',
      originalError: error
    };
  }

  /**
   * Extracts user-friendly error messages from AppError objects
   *
   * This method converts technical error information into user-friendly
   * messages that can be displayed to users. It handles different error
   * types && provides appropriate messaging for each scenario.
   *
   * @param {AppError} error - The error to extract message from
   * @returns {string} User-friendly error message
   * @since 1.0.0
   */
  private getErrorMessage(error: AppError): string {
    if (error instanceof ApiError) {
      if (error.status === 404) {
        return 'Pilot data not found. Please check your connection.';
      }

      if (error.status === 408) {
        return 'Request timed out. Please try again.';
      }

      if (error.status && error.status >= 500) {
        return 'Server error. Please try again later.';
      }

      return error.message;
    }

    if (error.type === 'network') {
      if (error.statusCode === 404) {
        return 'Pilot data not found. Please check your connection.';
      }

      if (error.statusCode === 408) {
        return 'Request timed out. Please try again.';
      }

      if (error.statusCode && error.statusCode >= 500) {
        return 'Server error. Please try again later.';
      }

      return error.message;
    }

    if (error.type === 'validation') {
      return `Validation error: ${error.message}`;
    }

    if (error.type === 'unknown') {
      return 'An unexpected error occurred while loading pilot data.';
    }

    return (error as { message: string }).message;
  }

  /**
   * Gets the current application state
   *
   * This method returns a read-only copy of the current application state.
   * The returned state is immutable to prevent external modifications
   * that could break the application's state management.
   *
   * @returns {Readonly<AppState>} The current application state
   * @since 1.0.0
   */
  public getState(): Readonly<AppState> {
    return { ...this.state };
  }

  /**
   * Gets comprehensive performance statistics
   *
   * This method aggregates performance data from all components and
   * provides a comprehensive view of application performance. It includes
   * metrics from search operations, API calls, application state, and
   * the event system.
   *
   * @returns {PerformanceStats} Comprehensive performance statistics
   * @since 1.0.0
   */
  public getPerformanceStats(): PerformanceStats {
    /** Get performance stats */
    const stats = {
      search: this.search !== null ? this.search.getPerformanceStats() : {},
      api: {
        metrics: this.apiService.getPerformanceMetrics(),
        averageResponseTime:
          this.apiService.getAverageResponseTime('fetchPilots')
      },
      appState: {
        pilotsLoaded: this.state.pilots.length,
        selectedPilot:
          this.state.selectedPilot !== null
            ? this.state.selectedPilot.fullName
            : null,
        isLoading: this.state.isLoading,
        hasError: this.state.error !== null,
        lastUpdated:
          this.state.lastUpdated !== null
            ? this.state.lastUpdated.toISOString()
            : null
      },
      performance: this.performanceTracker.getMetrics(),
      eventEmitter: {
        eventTypes: this.eventEmitter.getEventTypes(),
        totalListeners: this.eventEmitter.getTotalListenerCount()
      }
    } satisfies PerformanceStats;

    return stats;
  }

  /**
   * Clears all performance caches
   *
   * This method clears performance-related caches across all components.
   * It's useful for testing, debugging, || when performance data needs
   * to be reset.
   *
   * @returns {void}
   * @since 1.0.0
   */
  public clearPerformanceCaches(): void {
    this.search?.clearCaches();
    this.performanceTracker.clearMetrics();
  }

  /**
   * Cleans up resources && destroys the application
   *
   * This method performs comprehensive cleanup of all application resources.
   * It destroys components, removes event listeners, clears caches, and
   * ensures proper memory cleanup to prevent memory leaks.
   *
   * @returns {void}
   * @since 1.0.0
   */

  public destroy(): void {
    /** Clean up other components */
    this.apiService.destroy();
    this.eventEmitter.removeAllListeners();
    this.search?.destroy();
    this.themeSwitch.destroy();
    if (
      this.performanceDashboardInstance !== null &&
      typeof this.performanceDashboardInstance === 'object'
    ) {
      const instance = this.performanceDashboardInstance as {
        destroy?: () => void;
      };

      if (instance.destroy !== undefined) {
        instance.destroy();
      }
    }

    /** Clear performance metrics */
    this.performanceTracker.clearMetrics();
    this.isInitialized = false;
  }
}
