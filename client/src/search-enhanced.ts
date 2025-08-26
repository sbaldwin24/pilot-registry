import { appConfig } from './config';
import { announceToLiveRegion, ensureLiveRegion } from './utils/a11y';
import { PerformanceMonitor, SearchCache } from './utils/memoization';
import { sanitizeHighlightHtml } from './utils/sanitizer';
import {
  Debouncer,
  SearchUtils as SearchUtilities
} from './utils/search-utils';
import { VirtualScroll } from './utils/virtual-scroll';

import type {
  PilotSelectedEvent,
  PilotWithComputedProps,
  SearchConfig,
  SearchResult,
  SearchState
} from './types';
import type { EventEmitter } from './utils/event-emitter';

/** Improved search dropdown component, added virtual scrolling && performance optimizations */
export class SearchEnhanced {
  private readonly element: HTMLDivElement;
  private readonly inputElement: HTMLInputElement;
  private readonly labelElement: HTMLLabelElement;
  private readonly clearButtonElement: HTMLButtonElement;
  private dropdownElement!: HTMLDivElement;
  private resultsElement!: HTMLUListElement;
  private readonly eventEmitter: EventEmitter;
  private readonly debouncer: Debouncer;
  private readonly config: SearchConfig;
  private readonly performanceMonitor: PerformanceMonitor;
  private readonly searchCache: SearchCache<SearchResult>;
  private readonly overlayElement: HTMLDivElement;

  private pilots: readonly PilotWithComputedProps[] = [];
  private state: SearchState;
  private debouncedSearch: (query: string) => void;
  private virtualScroll: VirtualScroll | null = null;
  private renderQueue: number | null = null;

  constructor(eventEmitter: EventEmitter) {
    this.eventEmitter = eventEmitter;
    this.debouncer = new Debouncer();
    this.performanceMonitor = new PerformanceMonitor();
    this.searchCache = new SearchCache<SearchResult>(
      appConfig.caching.searchResults.maxSize,
      appConfig.caching.searchResults.ttlMs
    );

    const {
      element,
      inputElement,
      labelElement,
      clearButtonElement,
      overlayElement
    } = this.bindDOMElements();

    this.element = element;
    this.inputElement = inputElement;
    this.labelElement = labelElement;
    this.clearButtonElement = clearButtonElement;
    this.overlayElement = overlayElement;

    /** Config */
    const cfg = {
      debounceMs: appConfig.search.debounceMs,
      maxResults: appConfig.search.maxResults,
      minQueryLength: appConfig.search.minQueryLength,
      highlightClassName: appConfig.search.highlightClassName,
      enableFuzzySearch: appConfig.search.enableFuzzySearch,
      enableCaching: appConfig.search.enableCaching,
      cacheTTL: appConfig.search.cacheTTL
    } satisfies SearchConfig;

    this.config = cfg;

    /** State */
    const initialState = {
      isOpen: false,
      query: '',
      results: [],
      selectedIndex: -1,
      isLoading: false,
      lastQueryTime: null,
      cacheHit: false
    } satisfies SearchState;

    this.state = initialState;

    /** Debounced search function */
    this.debouncedSearch = this.debouncer.debounce(
      (query: string) => this.performSearch(query),
      this.config.debounceMs
    );

    this.createDropdownStructure();
    this.setupAccessibility();
    this.setupEventListeners();
    this.initializeClearButton();

    console.log('SearchEnhanced: Initialization completed');
    console.log('SearchEnhanced: Input element:', this.inputElement);
    console.log('SearchEnhanced: Dropdown element:', this.dropdownElement);

    // Add a small delay to show that search is ready
    setTimeout(() => {
      if (this.inputElement) {
        this.inputElement.placeholder = 'Search pilots... (Ready)';
        setTimeout(() => {
          this.inputElement.placeholder = 'Search pilots...';
        }, 2000);
      }
    }, 100);

    // Add visible indicator in dropdown for debugging
    if (this.dropdownElement && this.resultsElement) {
      this.resultsElement.innerHTML =
        '<li class="search-status-indicator">Search component initialized and ready</li>';
      setTimeout(() => {
        if (this.resultsElement) {
          this.resultsElement.innerHTML = '';
        }
      }, 3000);
    }
  }

  /** Query && validate all required DOM elements for the component */
  private bindDOMElements(): {
    element: HTMLDivElement;
    inputElement: HTMLInputElement;
    labelElement: HTMLLabelElement;
    clearButtonElement: HTMLButtonElement;
    overlayElement: HTMLDivElement;
  } {
    const element = document.querySelector('.search-form');
    const inputElement = element?.querySelector('.search-form__input');
    const labelElement = element?.querySelector('.sr-only');
    const clearButtonElement = element?.querySelector('.search-form__clear');
    const overlayElement = document.querySelector('.search-overlay');

    if (
      !element ||
      !inputElement ||
      !labelElement ||
      !clearButtonElement ||
      !overlayElement
    ) {
      console.error('Missing required elements:', {
        element: !!element,
        inputElement: !!inputElement,
        labelElement: !!labelElement,
        clearButtonElement: !!clearButtonElement,
        overlayElement: !!overlayElement
      });

      throw new Error('Required search elements not found');
    }

    const elements = {
      element: element as HTMLDivElement,
      inputElement: inputElement as HTMLInputElement,
      labelElement: labelElement as HTMLLabelElement,
      clearButtonElement: clearButtonElement as HTMLButtonElement,
      overlayElement: overlayElement as HTMLDivElement
    };

    return elements;
  }

  /** Create the dropdown DOM structure w/ virtual scroll support */
  private createDropdownStructure(): void {
    /** Use existing dropdown structure from HTML */
    this.dropdownElement = this.element.querySelector(
      '.search-form__dropdown'
    ) as HTMLDivElement;
    this.resultsElement = this.element.querySelector(
      '.search-form__results'
    ) as HTMLUListElement;

    if (!this.dropdownElement || !this.resultsElement) {
      throw new Error('Required dropdown elements not found');
    }

    /** Update existing dropdown attributes */
    this.dropdownElement.setAttribute('role', 'listbox');
    this.dropdownElement.setAttribute('aria-label', 'Pilot search results');
    this.dropdownElement.id = 'pilot-search-dropdown';

    /** Update existing results element */
    this.resultsElement.setAttribute('role', 'presentation');
    this.resultsElement.style.maxHeight = `${appConfig.ui.searchResultsMaxHeightPx}px`;
    this.resultsElement.style.overflowY = 'auto';
  }

  /** Setup accessibility */
  private setupAccessibility(): void {
    const inputId = 'pilot-search-input';
    const dropdownId = 'pilot-search-dropdown';

    this.inputElement.id = inputId;
    this.dropdownElement.id = dropdownId;

    /** ARIA attributes for combobox pattern */
    this.inputElement.setAttribute('role', 'combobox');
    this.inputElement.setAttribute('aria-expanded', 'false');
    this.inputElement.setAttribute('aria-haspopup', 'listbox');
    this.inputElement.setAttribute('aria-controls', dropdownId);
    this.inputElement.setAttribute('aria-owns', dropdownId);
    this.inputElement.setAttribute('aria-autocomplete', 'list');
    this.inputElement.setAttribute('autocomplete', 'off');

    /** Associate label w/ input */
    this.labelElement.setAttribute('for', inputId);

    ensureLiveRegion(this.element, 'search-live-region', {
      politeness: 'polite',
      atomic: true
    } satisfies { politeness?: 'polite' | 'assertive'; atomic?: boolean });
  }

  /** Initialize clear button state */
  private initializeClearButton(): void {
    /** Initial state - HIDDEN by default */
    this.clearButtonElement.setAttribute('aria-hidden', 'true');
    this.clearButtonElement.setAttribute('tabindex', '-1');

    /** Show the clear button if input has value */
    this.updateClearButtonVisibility(this.inputElement.value);
  }

  /** Performance optimized event listeners --> OH YEAH! */
  private setupEventListeners(): void {
    /** Input events w/ THROTTLING for ⚡ better performance ⚡ */
    this.inputElement.addEventListener('input', this.handleInput);
    this.inputElement.addEventListener('focus', this.handleFocus);
    this.inputElement.addEventListener('blur', this.handleBlur);
    this.inputElement.addEventListener('keydown', this.handleKeyDown);

    /** Clear button events */
    this.clearButtonElement.addEventListener('click', this.handleClearClick);
    this.clearButtonElement.addEventListener(
      'keydown',
      this.handleClearKeyDown
    );

    this.element.addEventListener('click', this.handleContainerClick);

    /** Close dropdown on overlay click */
    this.overlayElement.addEventListener('click', this.handleOverlayClick);

    this.resultsElement.addEventListener(
      'mousedown',
      this.handleResultMouseDown
    );

    this.resultsElement.addEventListener(
      'mouseover',
      this.handleResultMouseOver
    );

    /** Click outside to close dropdown */
    document.addEventListener('click', this.handleDocumentClick);

    /** Global keyboard shortcut for Cmd/Ctrl + K */
    document.addEventListener('keydown', this.handleGlobalKeyDown);
  }

  /**
   * Debounced search function
   * @param event - The event
   */
  private handleInput = (event: Event): void => {
    const endTimer = this.performanceMonitor.startTimer('input-handling');

    try {
      const target = event.target as HTMLInputElement;
      const query = target.value;

      this.setState({ query });
      this.updateClearButtonVisibility(query);

      // Open dropdown when user starts typing
      if (!this.state.isOpen && query.trim().length > 0) {
        this.openDropdown();
      }

      this.debouncedSearch(query);
    } finally {
      endTimer();
    }
  };

  /** Focus events */
  private handleFocus = (): void => {
    console.log('SearchEnhanced: Input focus event triggered');
    console.log('SearchEnhanced: Current state.isOpen:', this.state.isOpen);
    if (!this.state.isOpen) {
      console.log('SearchEnhanced: Opening dropdown due to focus');
      this.openDropdown();
    }
  };

  /** Blur events */
  private handleBlur = (event: FocusEvent): void => {
    setTimeout(() => {
      /** Is the NEW active element still w/in search component */
      if (!this.element.contains(document.activeElement) && this.state.isOpen) {
        this.closeDropdown();
      }
    }, 150);
  };

  /**
   * Keyboard navigation w/ ⚡ performance ⚡ optimizations
   * @param event - The event
   */
  private handleKeyDown = (event: KeyboardEvent): void => {
    const { key } = event;
    const { isOpen, results, selectedIndex } = this.state;

    switch (key) {
      case 'ArrowDown':
        event.preventDefault();

        if (!isOpen) {
          this.openDropdown();
        } else {
          const newIndex = Math.min(selectedIndex + 1, results.length - 1);

          this.setState({ selectedIndex: newIndex });
          this.updateAriaActiveDescendant();
          this.scrollToSelectedItem(newIndex);
        }
        break;

      case 'ArrowUp':
        event.preventDefault();

        if (isOpen) {
          const newIndex = Math.max(selectedIndex - 1, -1);

          this.setState({ selectedIndex: newIndex });
          this.updateAriaActiveDescendant();
          this.scrollToSelectedItem(newIndex);
        }
        break;

      case 'Enter':
        event.preventDefault();

        if (isOpen && selectedIndex >= 0) {
          const selected = results[selectedIndex];
          if (selected) {
            this.selectPilot(selected.pilot);
          }
        }
        break;

      case 'Escape':
        event.preventDefault();

        if (isOpen) {
          this.closeDropdown();

          /** Only blur if we want to remove focus entirely */
          /** The blur will be handled gracefully by handleBlur */
          this.inputElement.blur();
        }
        break;

      case 'Tab':
        if (isOpen) {
          this.closeDropdown();
        }
        break;
    }
  };

  /**
   * Focus input when container is clicked
   * @param event - The event
   */
  private handleContainerClick = (event: Event): void => {
    if (event.target === this.element || event.target === this.labelElement) {
      this.inputElement.focus();
    }
  };

  /**
   * Close dropdown when user clicks overlay
   * @param event - The event
   */
  private handleOverlayClick = (event: Event): void => {
    if (event.target === this.overlayElement) {
      this.closeDropdown();
    }
  };

  /**
   * Mouse down events
   * @param event - The event
   */
  private handleResultMouseDown = (event: Event): void => {
    event.preventDefault();

    const target = event.target as Element;
    const resultElement = target.closest('[data-pilot-index]') as HTMLElement;

    if (resultElement) {
      const index = parseInt(resultElement.dataset.pilotIndex!, 10);
      const result = this.state.results[index];

      if (result) {
        this.selectPilot(result.pilot);
      }
    }
  };

  /**
   * Mouse over events
   * @param event - The event
   */
  private handleResultMouseOver = (event: Event): void => {
    const target = event.target as Element;
    const resultElement = target.closest('[data-pilot-index]') as HTMLElement;

    if (resultElement) {
      const index = parseInt(resultElement.dataset.pilotIndex!, 10);

      this.setState({ selectedIndex: index });
      this.updateAriaActiveDescendant();
    }
  };

  /**
   * Clear button click handler
   * @param event - The event
   */
  private handleClearClick = (event: Event): void => {
    event.preventDefault();
    event.stopPropagation();

    this.clearSearch();
  };

  /**
   * Clear button keyboard handler
   * @param event - The event
   */
  private handleClearKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.stopPropagation();

      this.clearSearch();
    }
  };

  /**
   * Outside click handler
   * @param event - The event
   */
  private handleDocumentClick = (event: Event): void => {
    if (!this.element.contains(event.target as Node)) {
      this.closeDropdown();
    }
  };

  /**
   * Global keyboard shortcut for Cmd/Ctrl + K
   * @param event - The event
   */
  private handleGlobalKeyDown = (event: KeyboardEvent): void => {
    /** Mac && Windows compatible shortcut */
    if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
      event.preventDefault();

      /** Do not trigger if user is typing */
      const activeElement = document.activeElement;

      if (
        activeElement &&
        (activeElement.tagName === 'INPUT' ||
          activeElement.tagName === 'TEXTAREA' ||
          activeElement.getAttribute('contenteditable') === 'true')
      )
        return;

      this.inputElement.focus();
      this.inputElement.select();
    }
  };

  /**
   * Search w/ caching && performance monitoring
   * @param query - The query
   */
  private performSearch(query: string): void {
    const endTimer = this.performanceMonitor.startTimer('search-execution');

    try {
      if (!this.pilots.length) return;

      this.setState({ isLoading: true });

      const cacheKey = `${query}:${this.config.maxResults}`;
      const cached = this.searchCache.get(cacheKey);

      if (cached) {
        this.setState({
          results: cached,
          selectedIndex: -1,
          isLoading: false
        });
        this.renderResults();
        this.announceResults(cached.length);

        return;
      }

      if (this.renderQueue) {
        cancelAnimationFrame(this.renderQueue);
      }

      this.renderQueue = requestAnimationFrame(() => {
        const results = SearchUtilities.searchPilots(
          this.pilots,
          query,
          this.config.maxResults
        );

        /** Cache the results */
        this.searchCache.set(cacheKey, results);

        this.setState({
          results,
          selectedIndex: -1,
          isLoading: false
        });

        this.renderResults();
        this.announceResults(results.length);

        if (!this.state.isOpen && query.trim()) {
          this.openDropdown();
        }
      });
    } finally {
      endTimer();
    }
  }

  /** Open the dropdown */
  private openDropdown(): void {
    console.log('SearchEnhanced: openDropdown() called');
    console.log('SearchEnhanced: Element:', this.element);
    console.log('SearchEnhanced: Dropdown element:', this.dropdownElement);

    this.setState({ isOpen: true });
    this.element.classList.add('search-form--active');
    console.log('SearchEnhanced: Added search-form--active class');
    console.log('SearchEnhanced: Element classes:', this.element.className);

    this.inputElement.setAttribute('aria-expanded', 'true');
    this.overlayElement.classList.add('active');
    this.overlayElement.setAttribute('aria-hidden', 'false');

    if (!this.state.query.trim()) {
      console.log(
        'SearchEnhanced: Performing empty search to show initial results'
      );
      this.performSearch('');
    }
  }

  /** Close the dropdown */
  private closeDropdown(): void {
    this.setState({ isOpen: false, selectedIndex: -1 });
    this.element.classList.remove('search-form--active');
    this.inputElement.setAttribute('aria-expanded', 'false');
    this.inputElement.removeAttribute('aria-activedescendant');
    this.overlayElement.classList.remove('active');
    this.overlayElement.setAttribute('aria-hidden', 'true');
  }

  /**
   * Select the pilot
   * @param pilot - The pilot
   */
  private selectPilot(pilot: PilotWithComputedProps): void {
    this.inputElement.value = pilot.fullName;
    this.setState({
      query: pilot.fullName,
      selectedIndex: -1
    });

    this.updateClearButtonVisibility(pilot.fullName);
    this.closeDropdown();

    const event: PilotSelectedEvent = {
      type: 'pilot-selected',
      pilot,
      timestamp: new Date(),
      source: 'mouse'
    };

    this.eventEmitter.emit(event);
  }

  /** Clear the search input && reset state */
  private clearSearch(): void {
    this.inputElement.value = '';
    this.setState({
      query: '',
      results: [],
      selectedIndex: -1
    });

    this.updateClearButtonVisibility('');
    this.closeDropdown();
    this.inputElement.focus();

    /** Screen reader announcement */
    this.announceResults(0);
  }

  private updateClearButtonVisibility(query: string): void {
    const hasContent = query.trim().length > 0;

    this.clearButtonElement.classList.toggle(
      'search-form__clear--visible',
      hasContent
    );
    this.clearButtonElement.setAttribute('tabindex', hasContent ? '0' : '-1');

    /** Update ARIA attributes */
    this.clearButtonElement.setAttribute(
      'aria-hidden',
      hasContent ? 'false' : 'true'
    );
  }

  /**
   * Render the results
   * @private
   * @return {*}  {void}
   * @memberof SearchEnhanced
   *
   * @returns {void}
   */
  private renderResults(): void {
    const { results, selectedIndex, isLoading } = this.state;

    this.resultsElement.innerHTML = '';

    if (isLoading) {
      const loadingElement = document.createElement('li');

      loadingElement.className = 'search-form__loading';
      loadingElement.textContent = 'Searching...';
      loadingElement.setAttribute('role', 'status');

      this.resultsElement.appendChild(loadingElement);

      return;
    }

    if (results.length === 0) {
      const emptyElement = document.createElement('li');

      emptyElement.className = 'search-form__empty';
      emptyElement.textContent = 'No pilots found';
      emptyElement.setAttribute('role', 'status');

      this.resultsElement.appendChild(emptyElement);

      return;
    }

    /** Virtual Scrolling for large result sets */
    if (results.length > appConfig.virtualScroll.threshold) {
      this.setupVirtualScroll(results);
    } else {
      /** If previously using virtual scroll, tear it down to reflect current state */
      if (this.virtualScroll) {
        this.virtualScroll.destroy();
        this.virtualScroll = null;
      }

      this.renderAllResults(results, selectedIndex);
    }
  }

  /**
   *
   * Virtual scrolling for large result sets
   * @private
   * @param {readonly SearchResult[]} results
   * @memberof SearchEnhanced
   *
   * @returns {void}
   */
  private setupVirtualScroll(results: readonly SearchResult[]): void {
    if (this.virtualScroll) {
      this.virtualScroll.destroy();
    }

    this.virtualScroll = new VirtualScroll(
      this.resultsElement,
      results,
      appConfig.virtualScroll.itemHeight,
      appConfig.virtualScroll.overscan
    );

    /** Ensure ARIA selection reflects current state when virtual scroll is created */
    this.virtualScroll.setSelectedIndex(this.state.selectedIndex);
  }

  /**
   * Render all results for smaller lists
   * @private
   * @param {readonly SearchResult[]} results
   * @param {number} selectedIndex
   * @memberof SearchEnhanced
   *
   * @returns {void}
   */
  private renderAllResults(
    results: readonly SearchResult[],
    selectedIndex: number
  ): void {
    results.forEach((result, index) => {
      const resultElement = document.createElement('li');

      resultElement.className = 'search-form__result';
      resultElement.setAttribute('role', 'option');
      resultElement.setAttribute('data-pilot-index', index.toString());
      resultElement.id = `search-result-${index}`;

      if (index === selectedIndex) {
        resultElement.classList.add('search-form__result--selected');
        resultElement.setAttribute('aria-selected', 'true');
      } else {
        resultElement.setAttribute('aria-selected', 'false');
      }

      const nameElement = document.createElement('div');

      nameElement.className = 'search-form__result__name';
      nameElement.innerHTML = sanitizeHighlightHtml(result.highlightedText);

      const callsignElement = document.createElement('div');

      callsignElement.className = 'search-form__result__callsign';
      callsignElement.textContent = `"${result.pilot.callsign}"`;

      resultElement.appendChild(nameElement);
      resultElement.appendChild(callsignElement);

      this.resultsElement.appendChild(resultElement);
    });
  }

  /**
   * Scroll to the selected item
   *
   * @private
   * @param {number} index
   * @memberof SearchEnhanced
   *
   * @returns {void}
   */
  private scrollToSelectedItem(index: number): void {
    if (this.virtualScroll) {
      this.virtualScroll.scrollToItem(index);
    } else {
      const element = document.getElementById(`search-result-${index}`);

      if (element) {
        element.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  /**
   * ARIA active descendant updates for screen readers
   *
   * @private
   * @returns {void}
   */
  private updateAriaActiveDescendant(): void {
    const { selectedIndex } = this.state;

    if (selectedIndex >= 0) {
      this.inputElement.setAttribute(
        'aria-activedescendant',
        `search-result-${selectedIndex}`
      );
    } else {
      this.inputElement.removeAttribute('aria-activedescendant');
    }

    if (this.virtualScroll) {
      this.virtualScroll.setSelectedIndex(selectedIndex);
      return;
    }

    const allResults = this.resultsElement.querySelectorAll(
      '.search-form__result'
    );

    allResults.forEach((element, index) => {
      const isSelected = index === selectedIndex;

      element.classList.toggle('search-form__result--selected', isSelected);
      element.setAttribute('aria-selected', isSelected.toString());
    });
  }

  /**
   * Screen reader announcement
   *
   * @private
   * @param {number} count
   * @memberof SearchEnhanced
   *
   * @returns {void}
   */
  private announceResults(count: number): void {
    const liveRegion = document.getElementById('search-live-region');

    const message =
      count === 0
        ? 'No pilots found'
        : `${count} pilot${count === 1 ? '' : 's'} found`;

    announceToLiveRegion('search-live-region', message);
  }

  /** Sets the state */
  private setState(updates: Partial<SearchState>): void {
    this.state = { ...this.state, ...updates };
  }

  /** Sets the pilots data from the parent component */
  public setPilots(pilots: readonly PilotWithComputedProps[]): void {
    this.pilots = [...pilots].sort((a, b) => a.last.localeCompare(b.last));
  }

  /** Debugging search state */
  public getState(): Readonly<SearchState> {
    return { ...this.state };
  }

  /** Performance stats */
  public getPerformanceStats() {
    return {
      inputHandling: this.performanceMonitor.getStats('input-handling'),
      searchExecution: this.performanceMonitor.getStats('search-execution'),
      searchUtils: SearchUtilities.getPerformanceStats(),
      virtualScroll: {
        /** Reflect the actual usage of virtual scroll rather than inferring by count */
        active: this.virtualScroll !== null,
        resultCount: this.state.results.length,
        threshold: appConfig.virtualScroll.threshold
      }
    };
  }

  /** Clear ALL caches */
  public clearCaches(): void {
    this.searchCache.clear();
    this.performanceMonitor.clear();

    SearchUtilities.clearCaches();
  }

  /** Clean up */
  public destroy(): void {
    this.debouncer.cancel();

    /** Remove event listeners */
    document.removeEventListener('click', this.handleDocumentClick);

    this.overlayElement.removeEventListener('click', this.handleOverlayClick);
    this.inputElement.removeEventListener('input', this.handleInput);
    this.inputElement.removeEventListener('focus', this.handleFocus);
    this.inputElement.removeEventListener('blur', this.handleBlur);
    this.inputElement.removeEventListener('keydown', this.handleKeyDown);
    this.clearButtonElement.removeEventListener('click', this.handleClearClick);

    this.clearButtonElement.removeEventListener(
      'keydown',
      this.handleClearKeyDown
    );

    this.element.removeEventListener('click', this.handleContainerClick);

    this.resultsElement.removeEventListener(
      'mousedown',
      this.handleResultMouseDown
    );

    this.resultsElement.removeEventListener(
      'mouseover',
      this.handleResultMouseOver
    );

    /** Remove global keyboard shortcut listener */
    document.removeEventListener('keydown', this.handleGlobalKeyDown);

    if (this.virtualScroll) {
      this.virtualScroll.destroy();
    }

    if (this.renderQueue) {
      cancelAnimationFrame(this.renderQueue);
    }
  }
}
