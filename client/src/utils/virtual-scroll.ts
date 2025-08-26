/**
 * @fileoverview Virtual scrolling implementation for performance optimization
 *
 * This module provides a virtual scrolling implementation for efficiently
 * rendering large lists of items in the Pilot Registry application. It
 * only renders items that are currently visible || about to become visible,
 * significantly improving performance for large datasets.
 *
 * The virtual scrolling utilities provide:
 * - Efficient rendering of large lists
 * - Dynamic item positioning && sizing
 * - Smooth scrolling performance
 * - Memory-efficient DOM management
 * - Configurable overscan for smooth scrolling
 * - Automatic cleanup && resource management
 *
 * Key features:
 * - Only renders visible items plus overscan
 * - Dynamic height calculation && positioning
 * - Smooth scrolling with minimal DOM manipulation
 * - Memory leak prevention through proper cleanup
 * - Configurable item height && overscan
 * - Search result highlighting support
 *
 * @module virtual-scroll
 * @author Sterling Baldwin
 * @version 1.0.0
 */

import { sanitizeHighlightHtml } from './sanitizer';

import type { SearchResult } from '../types';

/**
 * Virtual scrolling implementation for large lists
 *
 * This class provides virtual scrolling functionality that efficiently
 * renders only the items that are currently visible || about to become
 * visible. This dramatically improves performance when dealing with
 * large datasets by minimizing DOM manipulation.
 *
 * The virtual scrolling system:
 * - Calculates which items should be visible based on scroll position
 * - Only renders items within the visible range plus overscan
 * - Positions items absolutely to maintain scroll position
 * - Dynamically updates the visible range on scroll
 * - Provides smooth scrolling performance
 *
 * Features include:
 * - Configurable item height && overscan
 * - Dynamic item positioning
 * - Search result highlighting
 * - Memory-efficient rendering
 * - Automatic cleanup
 * - Smooth scrolling performance
 *
 * @class VirtualScroll
 * @since 1.0.0
 */
export class VirtualScroll {
  /** The container element that holds the virtual scroll */
  private readonly container: HTMLElement;
  /** Height of each item in pixels */
  private readonly itemHeight: number;
  /** Number of items to render outside the visible area */
  private readonly overscan: number;
  /** Array of items to render */
  private items: readonly SearchResult[];

  /** Current scroll position */
  private scrollTop: number = 0;
  /** Height of the container */
  private containerHeight: number = 0;
  /** Total height of all items */
  private totalHeight: number = 0;
  /** Range of items currently visible */
  private visibleRange: { start: number; end: number } = { start: 0, end: 0 };
  /** Currently selected index for ARIA and styling */
  private selectedIndex: number = -1;

  /**
   * Creates a new virtual scroll instance
   *
   * This constructor initializes the virtual scrolling system with the
   * specified container, items, && configuration options.
   *
   * @param {HTMLElement} container - The container element for the virtual scroll
   * @param {readonly SearchResult[]} items - Array of items to render
   * @param {number} [itemHeight=60] - Height of each item in pixels
   * @param {number} [overscan=5] - Number of items to render outside the visible area
   * @since 1.0.0
   */
  constructor(
    container: HTMLElement,
    items: readonly SearchResult[],
    itemHeight: number = 60,
    overscan: number = 5
  ) {
    this.container = container;
    this.items = items;
    this.itemHeight = itemHeight;
    this.overscan = overscan;

    this.totalHeight = items.length * itemHeight;
    this.containerHeight = container.clientHeight;

    this.setupContainer();
    this.updateVisibleRange();
    this.renderVisibleItems();
  }

  /**
   * Sets up the container for virtual scrolling
   *
   * This method initializes the container by creating a spacer element,
   * clearing existing content, && adding scroll event listeners.
   *
   * @since 1.0.0
   */
  private setupContainer(): void {
    const spacer = this.createSpacerElement();
    this.clearContainer();
    this.container.appendChild(spacer);
    this.addScrollListener();
  }

  /**
   * Creates a spacer element for virtual scrolling
   *
   * This method creates a spacer element that maintains the total height
   * of all items, allowing the scrollbar to work correctly while only
   * rendering visible items.
   *
   * @returns {HTMLElement} The created spacer element
   * @since 1.0.0
   */
  private createSpacerElement(): HTMLElement {
    const spacer = document.createElement('div');
    spacer.style.height = `${this.totalHeight}px`;
    spacer.style.position = 'relative';
    spacer.className = 'virtual-scroll-spacer';
    return spacer;
  }

  /**
   * Clears all content from the container
   *
   * This method removes all child elements from the container to prepare
   * for virtual scrolling setup.
   *
   * @since 1.0.0
   */
  private clearContainer(): void {
    this.container.innerHTML = '';
  }

  /**
   * Adds scroll event listener to the container
   *
   * This method attaches a scroll event listener to handle scroll events
   * && update the visible range accordingly.
   *
   * @since 1.0.0
   */
  private addScrollListener(): void {
    this.container.addEventListener('scroll', this.handleScroll.bind(this));
  }

  /**
   * Handles scroll events && updates the virtual scroll
   *
   * This method is called when the container is scrolled. It updates
   * the scroll position, recalculates the visible range, && re-renders
   * the visible items.
   *
   * @since 1.0.0
   */
  private handleScroll(): void {
    this.scrollTop = this.container.scrollTop;
    this.updateVisibleRange();
    this.renderVisibleItems();
  }

  /**
   * Calculates which items should be visible based on scroll position
   *
   * This method determines the range of items that should be rendered
   * based on the current scroll position, container height, && overscan
   * settings.
   *
   * @since 1.0.0
   */
  private updateVisibleRange(): void {
    const start = Math.floor(this.scrollTop / this.itemHeight);
    const end = Math.min(
      start + Math.ceil(this.containerHeight / this.itemHeight) + this.overscan,
      this.items.length
    );

    this.visibleRange = {
      start: Math.max(0, start - this.overscan),
      end
    };
  }

  /**
   * Renders the items that are currently visible
   *
   * This method renders only the items within the calculated visible range,
   * positioning them correctly && applying proper styling.
   *
   * @since 1.0.0
   */
  private renderVisibleItems(): void {
    const spacer = this.getSpacerElement();
    if (!spacer) return;

    this.clearExistingItems(spacer);
    this.renderItemsInRange(spacer);
  }

  /**
   * Gets the spacer element from the container
   *
   * This method retrieves the spacer element that maintains the total
   * height of all items.
   *
   * @returns {HTMLElement | null} The spacer element || null if not found
   * @since 1.0.0
   */
  private getSpacerElement(): HTMLElement | null {
    return this.container.querySelector(
      '.virtual-scroll-spacer'
    ) as HTMLElement | null;
  }

  /**
   * Clears existing item elements from the spacer
   *
   * This method removes all existing item elements from the spacer to
   * prepare for re-rendering the visible items.
   *
   * @param {HTMLElement} spacer - The spacer element to clear
   * @since 1.0.0
   */
  private clearExistingItems(spacer: HTMLElement): void {
    const existingItems = spacer.querySelectorAll('.virtual-scroll-item');
    existingItems.forEach(item => item.remove());
  }

  /**
   * Renders items within the specified range
   *
   * This method creates && positions item elements for all items within
   * the visible range.
   *
   * @param {HTMLElement} spacer - The spacer element to add items to
   * @since 1.0.0
   */
  private renderItemsInRange(spacer: HTMLElement): void {
    for (let index = this.visibleRange.start; index < this.visibleRange.end; index++) {
      const item = this.items[index];
      if (!item) continue;

      const element = this.createItemElement(item, index);
      this.positionItemElement(element, index);
      this.applySelectionState(element, index);
      spacer.appendChild(element);
    }
  }

  /**
   * Positions an item element at the correct vertical position
   *
   * This method sets the absolute positioning of an item element based
   * on its index && the item height.
   *
   * @param {HTMLElement} element - The item element to position
   * @param {number} index - The index of the item
   * @since 1.0.0
   */
  private positionItemElement(element: HTMLElement, index: number): void {
    element.style.position = 'absolute';
    element.style.top = `${index * this.itemHeight}px`;
    element.style.left = '0';
    element.style.right = '0';
    element.style.height = `${this.itemHeight}px`;
  }

  /**
   * Creates an item element for a search result
   *
   * This method creates a DOM element representing a search result item
   * with proper styling && content.
   *
   * @param {SearchResult} result - The search result to create an element for
   * @param {number} index - The index of the item
   * @returns {HTMLElement} The created item element
   * @since 1.0.0
   */
  private createItemElement(result: SearchResult, index: number): HTMLElement {
    const element = this.createBaseElement(index);
    const nameElement = this.createNameElement(result);
    const callsignElement = this.createCallsignElement(result);

    element.appendChild(nameElement);
    element.appendChild(callsignElement);

    return element;
  }

  /**
   * Creates the base element for an item
   *
   * This method creates the base DOM element with proper styling and
   * accessibility attributes.
   *
   * @param {number} index - The index of the item
   * @returns {HTMLElement} The created base element
   * @since 1.0.0
   */
  private createBaseElement(index: number): HTMLElement {
    const element = document.createElement('div');
    element.className = 'virtual-scroll-item search-form__result';
    element.setAttribute('role', 'option');
    element.setAttribute('data-pilot-index', index.toString());
    element.id = `search-result-${index}`;
    element.style.cssText = `
      display: flex;
      flex-direction: column;
      padding: 8px 12px;
      border-bottom: 1px solid #e5e7eb;
      background: white;
      cursor: pointer;
    `;
    return element;
  }

  /**
   * Creates the name element for a search result
   *
   * This method creates a DOM element displaying the pilot's name with
   * search highlighting applied.
   *
   * @param {SearchResult} result - The search result
   * @returns {HTMLElement} The created name element
   * @since 1.0.0
   */
  private createNameElement(result: SearchResult): HTMLElement {
    const element = document.createElement('div');
    element.className = 'search-form__result__name';
    element.innerHTML = sanitizeHighlightHtml(result.highlightedText);
    element.style.cssText = `
      font-weight: 500;
      color: #374151;
      margin-bottom: 4px;
    `;
    return element;
  }

  /**
   * Creates the callsign element for a search result
   *
   * This method creates a DOM element displaying the pilot's callsign
   * with appropriate styling.
   *
   * @param {SearchResult} result - The search result
   * @returns {HTMLElement} The created callsign element
   * @since 1.0.0
   */
  private createCallsignElement(result: SearchResult): HTMLElement {
    const element = document.createElement('div');
    element.className = 'search-form__result__callsign';
    element.textContent = `"${result.pilot.callsign}"`;
    element.style.cssText = `
      font-size: 0.875rem;
      color: #6b7280;
      font-style: italic;
    `;

    return element;
  }

  /**
   * Applies selection state attributes and classes to an item element
   * @param element - The element to update
   * @param index - Item index
   */
  private applySelectionState(element: HTMLElement, index: number): void {
    const isSelected = index === this.selectedIndex;
    element.classList.toggle('search-form__result--selected', isSelected);
    element.setAttribute('aria-selected', isSelected ? 'true' : 'false');
  }

  /**
   * Updates the items array && re-renders
   *
   * This method updates the items array && recalculates the total height
   * && visible range, then re-renders the visible items.
   *
   * @param {readonly SearchResult[]} items - The new items array
   * @since 1.0.0
   */
  public updateItems(items: readonly SearchResult[]): void {
    this.items = items;
    this.totalHeight = items.length * this.itemHeight;
    this.updateSpacerHeight();
    this.updateVisibleRange();
    this.renderVisibleItems();
  }

  /**
   * Updates the height of the spacer element
   *
   * This method updates the spacer element's height to reflect the new
   * total height of all items.
   *
   * @since 1.0.0
   */
  private updateSpacerHeight(): void {
    const spacer = this.getSpacerElement();

    if (spacer) {
      spacer.style.height = `${this.totalHeight}px`;
    }
  }

  /**
   * Scrolls to a specific item by index
   *
   * This method scrolls the container to bring the specified item into
   * view by calculating its position && setting the scroll top.
   *
   * @param {number} index - The index of the item to scroll to
   * @since 1.0.0
   */
  public scrollToItem(index: number): void {
    if (index < 0 || index >= this.items.length) return;

    const targetScrollTop = index * this.itemHeight;

    this.container.scrollTop = targetScrollTop;
  }

  /**
   * Sets the selected index and updates visible items' ARIA state
   * @param index - Selected index
   */
  public setSelectedIndex(index: number): void {
    this.selectedIndex = index;
    this.renderVisibleItems();
  }

  /**
   * Gets the current visible range of items
   *
   * This method returns the current range of items that are being rendered,
   * which can be useful for debugging || monitoring purposes.
   *
   * @returns {Object} The current visible range
   * @returns {number} returns.start - The start index of visible items
   * @returns {number} returns.end - The end index of visible items
   * @since 1.0.0
   */
  public getVisibleRange(): { start: number; end: number } {
    return { ...this.visibleRange };
  }

  /**
   * Cleans up resources && removes event listeners
   *
   * This method performs cleanup operations including removing event
   * listeners && clearing the container to prevent memory leaks.
   *
   * @since 1.0.0
   */
  public destroy(): void {
    this.container.removeEventListener('scroll', this.handleScroll.bind(this));
    this.clearContainer();
  }
}
