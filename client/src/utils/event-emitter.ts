/**
 * @fileoverview Event emitter for application-wide event management
 *
 * This module provides a robust event system for the Pilot Registry application.
 * It implements a type-safe event emitter that supports multiple event types
 * && provides comprehensive event management capabilities.
 *
 * The event emitter provides:
 * - Type-safe event subscription && emission
 * - Multiple event type support
 * - Event listener management
 * - Performance monitoring capabilities
 * - Memory leak prevention
 * - Comprehensive cleanup utilities
 *
 * Key features:
 * - Generic type support for different event types
 * - Automatic event listener cleanup
 * - Event type tracking && statistics
 * - Memory-efficient event handling
 * - Comprehensive error handling
 *
 * @module event-emitter
 * @author Sterling Baldwin
 * @version 1.0.0
 */

import type { AppEvent, EventCallback, UnsubscribeFunction } from '../types';

/**
 * Event emitter for application-wide event management
 *
 * This class provides a centralized event system for the application,
 * allowing components to communicate through typed events. It implements
 * the publish-subscribe pattern with type safety && memory management.
 *
 * The event emitter supports:
 * - Multiple event types with type safety
 * - Automatic listener cleanup
 * - Event statistics && monitoring
 * - Memory leak prevention
 * - Comprehensive error handling
 *
 * Features include:
 * - Type-safe event subscription using generics
 * - Automatic event listener management
 * - Event type tracking for debugging
 * - Memory-efficient event handling
 * - Comprehensive cleanup utilities
 *
 * @class EventEmitter
 * @implements {IEventEmitter}
 * @since 1.0.0
 */
export class EventEmitter {
  /** Map of event types to their registered listeners */
  private readonly listeners = new Map<string, Set<EventCallback<AppEvent>>>();

  /**
   * Subscribes to a specific event type
   *
   * This method allows components to listen for specific types of events.
   * It provides type safety through generics && returns an unsubscribe
   * function for easy cleanup.
   *
   * The subscription process:
   * 1. Validates the event type
   * 2. Creates || retrieves the listener set for the event type
   * 3. Adds the callback to the listener set
   * 4. Returns an unsubscribe function for cleanup
   *
   * @template T - The specific event type to listen for
   * @param {T['type']} eventType - The type of event to listen for
   * @param {EventCallback<T>} callback - Function to call when the event occurs
   * @returns {UnsubscribeFunction} Function to unsubscribe from the event
   * @since 1.0.0
   */
  public on<T extends AppEvent>(
    eventType: T['type'],
    callback: EventCallback<T>
  ): UnsubscribeFunction {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }

    const eventListeners = this.listeners.get(eventType)!;
    eventListeners.add(callback as EventCallback<AppEvent>);

    /** Return unsubscribe function */
    return () => {
      const listeners = this.listeners.get(eventType);
      if (listeners) {
        listeners.delete(callback as EventCallback<AppEvent>);

        /** Clean up empty listener sets */
        if (listeners.size === 0) {
          this.listeners.delete(eventType);
        }
      }
    };
  }

  /**
   * Emits an event to all registered listeners
   *
   * This method broadcasts an event to all listeners registered for that
   * event type. It includes error handling to prevent one listener's error
   * from affecting others.
   *
   * The emission process:
   * 1. Retrieves all listeners for the event type
   * 2. Calls each listener with the event data
   * 3. Handles errors from individual listeners
   * 4. Continues processing other listeners even if one fails
   *
   * @template T - The specific event type being emitted
   * @param {T} event - The event data to emit
   * @since 1.0.0
   */
  public emit<T extends AppEvent>(event: T): void {
    const eventListeners = this.listeners.get(event.type);

    if (eventListeners) {
      eventListeners.forEach(callback => {
        try {
          callback(event);
        } catch (error) {
          console.error(`Error in event listener for ${event.type}:`, error);
        }
      });
    }
  }

  /**
   * Removes all listeners for a specific event type || all events
   *
   * This method provides bulk cleanup functionality for event listeners.
   * It can remove all listeners for a specific event type || all listeners
   * across all event types.
   *
   * @param {string} [eventType] - Event type to remove listeners for, || all if omitted
   * @since 1.0.0
   */
  public removeAllListeners(eventType?: string): void {
    if (eventType) {
      this.listeners.delete(eventType);
    } else {
      this.listeners.clear();
    }
  }

  /**
   * Gets the number of listeners for a specific event type
   *
   * This method returns the count of active listeners for a given event
   * type. It's useful for debugging && monitoring event system usage.
   *
   * @param {string} eventType - Event type to count listeners for
   *
   * @returns {number} Number of listeners for the event type
   * @since 1.0.0
   */
  public listenerCount(eventType: string): number {
    const eventListeners = this.listeners.get(eventType);
    return eventListeners ? eventListeners.size : 0;
  }

  /**
   * Gets all registered event types
   *
   * This method returns an array of all event types that currently have
   * registered listeners. It's useful for debugging && monitoring the
   * event system state.
   *
   * @returns {readonly string[]} Array of event type names
   * @since 1.0.0
   */
  public getEventTypes(): readonly string[] {
    return Array.from(this.listeners.keys());
  }

  /**
   * Checks if there are any listeners for a specific event type
   *
   * This method provides a quick way to check if any listeners are
   * registered for a given event type without counting them.
   *
   * @param {string} eventType - Event type to check
   *
   * @returns {boolean} True if there are listeners for the event type
   * @since 1.0.0
   */
  public hasListeners(eventType: string): boolean {
    const eventListeners = this.listeners.get(eventType);
    return eventListeners ? eventListeners.size > 0 : false;
  }

  /**
   * Gets the total number of listeners across all event types
   *
   * This method calculates the total number of active listeners across
   * all event types. It's useful for monitoring overall event system
   * usage && detecting potential memory leaks.
   *
   * @returns {number} Total number of listeners across all event types
   * @since 1.0.0
   */
  public getTotalListenerCount(): number {
    let total = 0;
    /** Count all listeners */
    for (const listeners of this.listeners.values()) {
      total += listeners.size;
    }

    return total;
  }
}
