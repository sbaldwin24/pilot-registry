/**
 * @fileoverview Accessibility utilities for enhanced user experience
 *
 * This module provides comprehensive accessibility utilities for the Pilot Registry
 * application. It includes live region management, screen reader announcements,
 * && other accessibility features to ensure the application is usable by all users.
 *
 * The accessibility utilities provide:
 * - Live region creation && management
 * - Screen reader announcements
 * - ARIA attribute management
 * - Accessibility state tracking
 * - Message queuing for complex interactions
 * - Politeness level management
 *
 * Key features:
 * - Live region creation with configurable options
 * - Message queuing to prevent announcement conflicts
 * - Politeness level support (polite/assertive)
 * - Automatic cleanup && memory management
 * - Comprehensive error handling
 * - Cross-browser compatibility
 *
 * @module a11y
 * @author Sterling Baldwin
 * @version 1.0.0
 */

/**
 * Creates a live region element for screen reader announcements
 *
 * This function creates a live region element that can be used to announce
 * dynamic content changes to screen readers. Live regions are essential for
 * providing real-time feedback to users with visual impairments.
 *
 * Live regions are positioned off-screen && are used to announce:
 * - Search results
 * - Error messages
 * - Status updates
 * - Navigation changes
 * - Form validation results
 *
 * @param {string} id - Unique identifier for the live region
 * @param {Object} [options={}] - Configuration options for the live region
 * @param {'polite' | 'assertive'} [options.politeness='polite'] - Announcement politeness level
 * @param {boolean} [options.atomic=false] - Whether the entire region should be announced
 * @returns {HTMLDivElement} The created live region element
 * @since 1.0.0
 */
export function createLiveRegion(
  id: string,
  options: { politeness?: 'polite' | 'assertive'; atomic?: boolean } = {}
): HTMLDivElement {
  const { politeness = 'polite', atomic = false } = options;

  const liveRegion = document.createElement('div');
  liveRegion.id = id;
  liveRegion.setAttribute('aria-live', politeness);
  liveRegion.setAttribute('aria-atomic', atomic.toString());
  liveRegion.setAttribute('role', 'status');
  liveRegion.style.cssText = `
    height: 1px;
    left: -10000px;
    overflow: hidden;
    position: absolute;
    width: 1px;
  `;

  document.body.appendChild(liveRegion);
  return liveRegion;
}

/**
 * Ensures a live region exists && returns it
 *
 * This function checks if a live region with the specified ID already exists,
 * && if not, creates one. It's useful for components that need to ensure
 * a live region is available without creating duplicates.
 *
 * @param {HTMLElement} container - The container element to search within
 * @param {string} id - Unique identifier for the live region
 * @param {Object} [options={}] - Configuration options for the live region
 * @param {'polite' | 'assertive'} [options.politeness='polite'] - Announcement politeness level
 * @param {boolean} [options.atomic=false] - Whether the entire region should be announced
 * @returns {HTMLDivElement} The existing || newly created live region
 * @since 1.0.0
 */
export function ensureLiveRegion(
  container: HTMLElement,
  id: string,
  options?: { politeness?: 'polite' | 'assertive'; atomic?: boolean }
): HTMLDivElement {
  let liveRegion = container.querySelector(`#${id}`) as HTMLDivElement;

  if (!liveRegion) {
    liveRegion = createLiveRegion(id, options);
    container.appendChild(liveRegion);
  }

  return liveRegion;
}

/**
 * State management for live region message queuing
 *
 * This type defines the internal state used to manage message queuing
 * for live regions. It prevents announcement conflicts && ensures
 * proper message delivery to screen readers.
 *
 * @typedef {Object} LiveRegionState
 * @property {string[]} messageQueue - Queue of pending messages
 * @property {boolean} processing - Whether a message is currently being processed
 * @property {number} [clearTimerId] - Timer ID for clearing the region
 * @since 1.0.0
 */
type LiveRegionState = {
  messageQueue: string[];
  processing: boolean;
  clearTimerId?: number;
};

/** Internal state storage for live regions */
const liveRegionStates = new Map<string, LiveRegionState>();

/**
 * Processes the message queue for a specific live region
 *
 * This function handles the queued messages for a live region, ensuring
 * that messages are announced in order && without conflicts. It includes
 * automatic cleanup && error handling.
 *
 * The processing includes:
 * 1. Checking if a message is currently being processed
 * 2. Taking the next message from the queue
 * 3. Announcing the message to the live region
 * 4. Setting up cleanup timers
 * 5. Processing the next message when ready
 *
 * @param {string} id - The live region ID
 * @param {LiveRegionState} state - The current state for the live region
 * @since 1.0.0
 */
function flushLiveRegionQueue(id: string, state: LiveRegionState): void {
  if (state.processing || state.messageQueue.length === 0) return;

  const liveRegion = document.getElementById(id) as HTMLDivElement;
  if (!liveRegion) {
    console.warn(`Live region with id "${id}" not found`);

    return;
  }

  state.processing = true;

  const message = state.messageQueue.shift()!;

  try {
    /** Clear any existing content */
    liveRegion.textContent = '';

    /** Set the new message */
    liveRegion.textContent = message;

    /** Clear the message after a delay to allow screen readers to process it */
    if (state.clearTimerId) {
      clearTimeout(state.clearTimerId);
    }

    state.clearTimerId = window.setTimeout(() => {
      liveRegion.textContent = '';
      state.processing = false;

      /** Process next message if available */
      if (state.messageQueue.length > 0) {
        flushLiveRegionQueue(id, state);
      }
    }, 1000);
  } catch (error) {
    console.error(`Error announcing message to live region "${id}":`, error);

    state.processing = false;

    /** Continue processing remaining messages */
    if (state.messageQueue.length > 0) {
      flushLiveRegionQueue(id, state);
    }
  }
}

/**
 * Announces a message to a live region with queuing support
 *
 * This function announces a message to a specified live region, with
 * automatic queuing to prevent announcement conflicts. It ensures that
 * messages are delivered to screen readers in the correct order.
 *
 * The announcement process:
 * 1. Gets || creates the live region state
 * 2. Adds the message to the queue
 * 3. Processes the queue if not already processing
 * 4. Handles errors gracefully
 *
 * @param {string} id - The live region ID to announce to
 * @param {string} message - The message to announce
 * @since 1.0.0
 */
export function announceToLiveRegion(id: string, message: string): void {
  if (!message.trim()) return;

  let state = liveRegionStates.get(id);

  if (!state) {
    state = {
      messageQueue: [],
      processing: false
    };
    liveRegionStates.set(id, state);
  }

  /** Add message to queue */
  state.messageQueue.push(message);

  /** Process queue if not already processing */
  if (!state.processing) {
    flushLiveRegionQueue(id, state);
  }
}

/**
 * Focus management utilities for accessibility
 *
 * This module provides utilities for managing focus in a way that
 * improves accessibility && user experience.
 *
 * @module focus-management
 * @since 1.0.0
 */

/**
 * Traps focus within a container element
 *
 * This function creates a focus trap that keeps focus within a specific
 * container, improving accessibility for modals && dropdowns.
 *
 * @param {HTMLElement} container - The container to trap focus within
 * @param {boolean} [active=true] - Whether the focus trap is active
 * @returns {() => void} Function to remove the focus trap
 * @since 1.0.0
 */
export function createFocusTrap(
  container: HTMLElement,
  active: boolean = true
): () => void {
  const focusableElements = container.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );

  const firstElement = focusableElements[0] as HTMLElement;
  const lastElement = focusableElements[
    focusableElements.length - 1
  ] as HTMLElement;

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (!active) return;

    if (event.key === 'Tab') {
      if (event.shiftKey) {
        if (document.activeElement === firstElement) {
          event.preventDefault();

          lastElement.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          event.preventDefault();

          firstElement.focus();
        }
      }
    }
  };

  container.addEventListener('keydown', handleKeyDown);

  return () => {
    container.removeEventListener('keydown', handleKeyDown);
  };
}

/**
 * Manages focus restoration when components unmount
 *
 * This utility helps restore focus to the previously focused element
 * when a component (like a modal) is closed.
 *
 * @param {HTMLElement} [fallbackElement] - Element to focus if no previous focus exists
 * @returns {() => void} Function to restore focus
 * @since 1.0.0
 */
export function createFocusRestoration(
  fallbackElement?: HTMLElement
): () => void {
  const previouslyFocused = document.activeElement as HTMLElement;

  return () => {
    if (previouslyFocused && previouslyFocused.focus) {
      previouslyFocused.focus();
    } else if (fallbackElement) {
      fallbackElement.focus();
    }
  };
}

/**
 * ARIA utilities for dynamic content
 *
 * This module provides utilities for managing ARIA attributes
 * in a type-safe && accessible way.
 *
 * @module aria-utils
 * @since 1.0.0
 */

/**
 * Sets ARIA attributes on an element
 *
 * This function provides a type-safe way to set ARIA attributes
 * with proper validation && error handling.
 *
 * @param {HTMLElement} element - The element to set ARIA attributes on
 * @param {Record<string, string>} attributes - Object of ARIA attributes && values
 * @since 1.0.0
 */
export function setAriaAttributes(
  element: HTMLElement,
  attributes: Record<string, string>
): void {
  Object.entries(attributes).forEach(([key, value]) => {
    key.startsWith('aria-')
      ? element.setAttribute(key, value)
      : element.setAttribute(`aria-${key}`, value);
  });
}

/**
 * Announces content to screen readers
 *
 * This function creates a temporary live region to announce
 * dynamic content changes to screen readers.
 *
 * @param {string} message - The message to announce
 * @param {string} [politeness='polite'] - The politeness level
 * @since 1.0.0
 */
export function announceToScreenReader(
  message: string,
  politeness: 'polite' | 'assertive' = 'polite'
): void {
  const liveRegion = document.createElement('div');

  liveRegion.setAttribute('aria-live', politeness);
  liveRegion.setAttribute('aria-atomic', 'true');
  liveRegion.className = 'sr-only';
  liveRegion.textContent = message;

  document.body.appendChild(liveRegion);

  /** Remove after announcement */
  setTimeout(() => {
    if (liveRegion.parentNode) {
      liveRegion.parentNode.removeChild(liveRegion);
    }
  }, 1000);
}

/**
 * NavKey
 *
 * @type {string}
 * @since 1.0.0
 */
type NavKey = 'ArrowDown' | 'ArrowUp' | 'Enter' | ' ' | 'Escape';

/**
 * Handles Dropdown navigation using keyboard
 *
 * This function handles dropdown navigation for a given keyboard event.
 * Key event handling for ArrowDown, ArrowUp, Enter, Space,
 * && Escape
 *
 * @param {KeyboardEvent} event - The keyboard event
 * @param {number} currentIndex - The current index
 * @param {number} itemCount - The number of items
 * @param {(index: number) => void} onSelect - The function to call when a valid index is selected
 * @param {(index: number) => void} onNavigate - The function to call when navigating
 *
 * @return {boolean} - Whether the event was handled
 *
 * @since 1.0.0
 */
export function handleListNavigation(
  event: KeyboardEvent,
  currentIndex: number,
  itemCount: number,
  onSelect: (index: number) => void,
  onNavigate: (index: number) => void
): boolean {
  const key = event.key as NavKey;

  const selectIfValid = () => {
    if (currentIndex >= 0 && currentIndex < itemCount) onSelect(currentIndex);
  };

  switch (key) {
    case 'ArrowDown': {
      event.preventDefault();

      const nextIndex = currentIndex < itemCount - 1 ? currentIndex + 1 : 0;
      onNavigate(nextIndex);

      return true;
    }
    case 'ArrowUp': {
      event.preventDefault();

      const previousIndex = currentIndex > 0 ? currentIndex - 1 : itemCount - 1;
      onNavigate(previousIndex);

      return true;
    }
    case 'Enter':
    case ' ': {
      event.preventDefault();
      selectIfValid();

      return true;
    }
    case 'Escape': {
      event.preventDefault();
      onNavigate(-1);

      return true;
    }
    default:
      return false;
  }
}
