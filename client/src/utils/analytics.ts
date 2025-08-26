/**
 * Analytics class
 *
 * This class provides a singleton for tracking user interactions &&
 * performance metrics.
 */
export class Analytics {
  private static instance: Analytics;
  private readonly events: Array<{
    type: string;
    timestamp: Date;
    data: Record<string, unknown>;
    sessionId: string;
  }> = [];
  private readonly sessionId: string;
  private readonly startTime: Date;
  private isEnabled: boolean = true;
  private sessionEndTracked: boolean = false;

  private constructor() {
    this.sessionId = this.generateSessionId();
    this.startTime = new Date();
    this.setupEventListeners();
  }

  /**
   * Get the singleton instance
   * @returns The singleton instance
   */
  public static getInstance(): Analytics {
    if (!Analytics.instance) {
      Analytics.instance = new Analytics();
    }

    return Analytics.instance;
  }

  /**
   * Custom event tracking
   * @param eventType - The event type
   * @param data - The data
   */
  public trackEvent(
    eventType: string,
    data: Record<string, unknown> = {}
  ): void {
    if (!this.isEnabled) return;

    /** Creates a new event */
    const event = {
      type: eventType,
      timestamp: new Date(),
      data: {
        ...data,
        sessionId: this.sessionId,
        userAgent: navigator.userAgent,
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight
        },
        timestamp: Date.now()
      },
      sessionId: this.sessionId
    };

    this.events.push(event);
    this.processEvent(event);
  }

  /**
   * Track user interactions
   * @param action - The action
   * @param target - The target
   * @param metadata - The metadata
   */
  public trackUserInteraction(
    action: string,
    target: string,
    metadata: Record<string, unknown> = {}
  ): void {
    this.trackEvent('user_interaction', {
      action,
      target,
      ...metadata
    });
  }

  /**
   * Track performance metrics
   * @param metric - The metric
   * @param value - The value
   * @param unit - The unit
   * @param metadata - The metadata
   */
  public trackPerformance(
    metric: string,
    value: number,
    unit: string = 'ms',
    metadata: Record<string, unknown> = {}
  ): void {
    this.trackEvent('performance', {
      metric,
      value,
      unit,
      ...metadata
    });
  }

  /**
   * Track search queries
   * @param query - The query
   * @param resultCount - The result count
   * @param selectedIndex - The selected index
   * @param metadata - The metadata
   */
  public trackSearch(
    query: string,
    resultCount: number,
    selectedIndex: number | null = null,
    metadata: Record<string, unknown> = {}
  ): void {
    this.trackEvent('search', {
      query: query.substring(0, 100),
      resultCount,
      selectedIndex,
      queryLength: query.length,
      hasResults: resultCount > 0,
      ...metadata
    });
  }

  /**
   * Track pilot selection
   * @param pilotId - The pilot id
   * @param pilotName - The pilot name
   * @param source - The source
   * @param metadata - The metadata
   */
  public trackPilotSelection(
    pilotId: string,
    pilotName: string,
    source: 'keyboard' | 'mouse' | 'touch',
    metadata: Record<string, unknown> = {}
  ): void {
    this.trackEvent('pilot_selection', {
      pilotId,
      pilotName: pilotName.substring(0, 50),
      source,
      ...metadata
    });
  }

  /**
   * Track errors
   * @param error - The error
   * @param context - The context
   * @param metadata - The metadata
   */
  public trackError(
    error: Error,
    context: string,
    metadata: Record<string, unknown> = {}
  ): void {
    this.trackEvent('error', {
      message: error.message,
      name: error.name,
      stack: error.stack?.substring(0, 500),
      context,
      ...metadata
    });
  }

  /** Tracks page view */
  public trackPageView(): void {
    this.trackEvent('page_view', {
      url: window.location.href,
      referrer: document.referrer,
      title: document.title
    });
  }

  /**
   * Track the lifecycle of a component
   * @param component - The component
   * @param action - The action
   * @param metadata - The metadata
   */
  public trackComponentLifecycle(
    component: string,
    action: 'mount' | 'unmount' | 'update',
    metadata: Record<string, unknown> = {}
  ): void {
    this.trackEvent('component_lifecycle', {
      component,
      action,
      ...metadata
    });
  }

  /** Sets up event listeners */
  private setupEventListeners(): void {
    /** Page visibility changes */
    document.addEventListener('visibilitychange', () => {
      this.trackEvent('visibility_change', {
        hidden: document.hidden,
        visibilityState: document.visibilityState
      });

      /** When the page becomes hidden, treat it as a session end signal */
      if (document.visibilityState === 'hidden') {
        this.trackSessionEnd();
      }
    });

    /** Track window resize events */
    let resizeTimeout: number;

    window.addEventListener('resize', () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = window.setTimeout(() => {
        this.trackEvent('viewport_resize', {
          width: window.innerWidth,
          height: window.innerHeight
        });
      }, 250);
    });

    /** Focus/Blur tracking */
    window.addEventListener('focus', () => {
      this.trackEvent('window_focus');
    });

    window.addEventListener('blur', () => {
      this.trackEvent('window_blur');
    });

    /** Using pagehide vs unload/beforeunload to enhance reliability && BFCache support */
    window.addEventListener('pagehide', () => {
      this.trackSessionEnd();
    });
  }

  /**
   * Processes an event
   * @param event - The event to process
   */
  private processEvent(event: {
    type: string;
    timestamp: Date;
    data: Record<string, unknown>;
    sessionId: string;
  }): void {
    /** Event processing in real time */
    this.analyzeEventPatterns(event);
    this.checkForAnomalies();
  }

  /**
   * Analyzes event patterns
   * @param event - The event to analyze
   */
  private analyzeEventPatterns(event: {
    type: string;
    timestamp: Date;
    data: Record<string, unknown>;
    sessionId: string;
  }): void {
    const eventCounts = this.getEventCounts();

    if (eventCounts[event.type] && eventCounts[event.type]! > 100) {
      console.warn(`High frequency event detected: ${event.type}`);
    }
  }

  /** Checks for anomalies in event patterns */
  private checkForAnomalies(): void {
    const recentEvents = this.events.filter(
      event => event.timestamp.getTime() > Date.now() - 1000
    );

    if (recentEvents.length > 50) {
      console.warn('High event frequency detected - possible spam');
    }
  }

  /** Tracks the end of a session */
  private trackSessionEnd(): void {
    if (this.sessionEndTracked) return;
    this.sessionEndTracked = true;

    const sessionDuration = Date.now() - this.startTime.getTime();
    const eventCount = this.events.length;

    this.trackEvent('session_end', {
      sessionDuration,
      eventCount,
      averageEventsPerMinute: (eventCount / (sessionDuration / 60000)).toFixed(
        2
      )
    });
  }

  /**
   * Gets the analytics data
   * @returns The analytics data
   */
  public getAnalyticsData(): {
    sessionId: string;
    startTime: Date;
    events: Array<{
      type: string;
      timestamp: Date;
      data: Record<string, unknown>;
    }>;
    summary: {
      totalEvents: number;
      sessionDuration: number;
      eventTypes: Record<string, number>;
    };
  } {
    const eventCounts = this.getEventCounts();
    const sessionDuration = Date.now() - this.startTime.getTime();

    /** Creates the analytics data */
    const data = {
      sessionId: this.sessionId,
      startTime: this.startTime,
      events: this.events.map(({ type, timestamp, data }) => ({
        type,
        timestamp,
        data
      })),
      summary: {
        totalEvents: this.events.length,
        sessionDuration,
        eventTypes: eventCounts
      }
    } satisfies {
      sessionId: string;
      startTime: Date;
      events: Array<{
        type: string;
        timestamp: Date;
        data: Record<string, unknown>;
      }>;
      summary: {
        totalEvents: number;
        sessionDuration: number;
        eventTypes: Record<string, number>;
      };
    };

    return data;
  }

  /**
   * Gets the event counts
   * @returns The event counts
   */
  private getEventCounts(): Record<string, number> {
    /** Extended Object interface with groupBy method */
    type ObjectWithGroupBy = {
      groupBy?: <T, K extends PropertyKey>(
        items: Iterable<T>,
        keySelector: (item: T, index: number) => K
      ) => Record<K, T[]>;
    }

    /** Extended Object interface with groupBy method */
    const maybeGroupBy:
      | (<T, K extends PropertyKey>(
          items: Iterable<T>,
          keySelector: (item: T, index: number) => K
        ) => Record<K, T[]>)
      | undefined = (Object as ObjectWithGroupBy).groupBy;

    if (typeof maybeGroupBy === 'function') {
      const grouped = maybeGroupBy(this.events, event => event.type);

      return Object.fromEntries(
        Object.entries(grouped).map(([type, array]) => [type, array.length])
      ) as Record<string, number>;
    }

    const counts: Record<string, number> = {};

    for (const event of this.events) {
      counts[event.type] = (counts[event.type] || 0) + 1;
    }

    return counts;
  }

  /**
   * Generates a session ID
   * @returns The session ID
   */
  private generateSessionId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Sets the analytics enabled state
   * @param enabled - The enabled state
   */
  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    this.trackEvent('analytics_toggle', { enabled });
  }

  /** Clears the analytics data */
  public clear(): void {
    this.events.length = 0;
  }

  /**
   * Exports analytics data as JSON
   * @returns The analytics data as JSON
   */
  public exportData(): string {
    return JSON.stringify(this.getAnalyticsData(), null, 2);
  }

  /**
   * Gets performance insights
   * @returns The performance insights
   */
  public getPerformanceInsights(): {
    averageEventFrequency: number;
    mostCommonEvents: Array<{ type: string; count: number }>;
    sessionDuration: number;
  } {
    const eventCounts = this.getEventCounts();
    const sessionDuration = Date.now() - this.startTime.getTime();
    const averageEventFrequency =
      this.events.length / (sessionDuration / 60000);

    const mostCommonEvents = Object.entries(eventCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([type, count]) => ({ type, count }));

    const insights = {
      averageEventFrequency,
      mostCommonEvents,
      sessionDuration
    } satisfies {
      averageEventFrequency: number;
      mostCommonEvents: Array<{ type: string; count: number }>;
      sessionDuration: number;
    };

    return insights;
  }

  /**
   * Gets user behavior insights
   * @returns The user behavior insights
   */
  public getUserBehaviorInsights(): {
    searchPatterns: Array<{ query: string; frequency: number }>;
    interactionPatterns: Record<string, number>;
    sessionEngagement: number;
  } {
    const searchEvents = this.events.filter(event => event.type === 'search');
    const interactionEvents = this.events.filter(
      event => event.type === 'user_interaction'
    );

    const searchQueries: Record<string, number> = {};

    searchEvents.forEach(event => {
      const query = event.data.query as string;

      if (query) {
        searchQueries[query] = (searchQueries[query] || 0) + 1;
      }
    });

    const searchPatterns = Object.entries(searchQueries)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([query, frequency]) => ({ query, frequency }));

    const interactionPatterns: Record<string, number> = {};

    interactionEvents.forEach(event => {
      const action = event.data.action as string;

      if (action) {
        interactionPatterns[action] = (interactionPatterns[action] || 0) + 1;
      }
    });

    /** Calculate session engagement - events per minute */
    const sessionDuration = Date.now() - this.startTime.getTime();
    const sessionEngagement = this.events.length / (sessionDuration / 60000);

    const insights = {
      searchPatterns,
      interactionPatterns,
      sessionEngagement
    } satisfies {
      searchPatterns: Array<{ query: string; frequency: number }>;
      interactionPatterns: Record<string, number>;
      sessionEngagement: number;
    };

    return insights;
  }
}
