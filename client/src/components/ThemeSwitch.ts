/**
 * @fileoverview Theme Switch Component with Popover
 *
 * This component provides a theme switching functionality using the HTML popover attribute.
 * It includes a toggle button with moon and sun icons that opens a popover with theme options.
 * The component supports light, dark, and system theme modes with proper accessibility features.
 *
 * Features:
 * - HTML popover attribute for modern popover functionality
 * - Moon and sun icons for visual theme representation
 * - Support for light, dark, and system theme modes
 * - Keyboard navigation and accessibility compliance
 * - Smooth transitions and animations
 * - Local storage persistence
 * - System theme detection
 *
 * @module ThemeSwitch
 * @author Sterling Baldwin
 * @version 1.0.0
 */

import { EventEmitter } from '../utils/event-emitter';

import type { IEventEmitter, ThemeChangeEvent } from '../types';

/** Theme types supported by the component */
export type ThemeType = 'light' | 'dark' | 'system';

/** Theme switch component interface */
export type IThemeSwitch = {
  /** Get the current theme */
  getCurrentTheme(): ThemeType;

  /** Set the theme */
  setTheme(theme: ThemeType): void;

  /** Toggle between light and dark themes */
  toggleTheme(): void;

  /** Initialize the component */
  initialize(): void;

  /** Destroy the component and cleanup resources */
  destroy(): void;
}

/**
 * Theme Switch Component
 *
 * This class implements a theme switching component using the HTML popover attribute.
 * It provides a toggle button with moon/sun icons that opens a popover with theme options.
 * The component supports light, dark, and system theme modes with proper accessibility.
 *
 * @class ThemeSwitch
 * @implements {IThemeSwitch}
 * @since 1.0.0
 */
export class ThemeSwitch implements IThemeSwitch {
  /** The main container element */
  private container: HTMLElement | null = null;

  /** The toggle button element */
  private toggleButton: HTMLButtonElement | null = null;

  /** The popover element */
  private popover: HTMLDivElement | null = null;

  /** The current theme */
  private currentTheme: ThemeType = 'system';

  /** Event emitter for theme change events */
  private eventEmitter: IEventEmitter;

  /** Media query for system theme detection */
  private mediaQuery: MediaQueryList | null = null;

  /** Storage key for theme persistence */
  private readonly STORAGE_KEY = 'pilot-registry-theme';

  /** CSS custom property for theme transition */
  private readonly THEME_TRANSITION_PROPERTY = '--theme-transition-duration';

  /**
   * Creates a new ThemeSwitch instance
   *
   * @param {IEventEmitter} [eventEmitter] - Optional event emitter for theme change events
   * @since 1.0.0
   */
  constructor(eventEmitter?: IEventEmitter) {
    this.eventEmitter = eventEmitter || new EventEmitter();
    this.initializeSystemThemeDetection();
  }

  /**
   * Initialize the component
   *
   * This method creates the DOM elements, sets up event listeners,
   * and initializes the theme state from local storage.
   *
   * @since 1.0.0
   */
  public initialize(): void {
    console.log('ThemeSwitch: Starting initialization');
    try {
      this.createElements();
      console.log('ThemeSwitch: Elements created');
      this.setupEventListeners();
      console.log('ThemeSwitch: Event listeners setup');
      this.loadThemeFromStorage();
      console.log('ThemeSwitch: Theme loaded from storage:', this.currentTheme);
      this.applyTheme(this.currentTheme);
      console.log('ThemeSwitch: Theme applied');
      this.updateToggleButtonIcon();
      console.log('ThemeSwitch: Toggle button icon updated');
      console.log('ThemeSwitch: Initialization completed successfully');
    } catch (error) {
      console.error('ThemeSwitch: Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Get the current theme
   *
   * @returns {ThemeType} The current theme
   * @since 1.0.0
   */
  public getCurrentTheme(): ThemeType {
    return this.currentTheme;
  }

  /**
   * Set the theme
   *
   * @param {ThemeType} theme - The theme to set
   * @since 1.0.0
   */
  public setTheme(theme: ThemeType): void {
    const previousTheme = this.currentTheme;

    this.currentTheme = theme;

    this.applyTheme(theme);
    this.saveThemeToStorage(theme);
    this.updateToggleButtonIcon();
    this.updateActiveThemeOption();
    this.emitThemeChangeEvent(theme, previousTheme);
  }

  /**
   * Toggle between light and dark themes
   *
   * @since 1.0.0
   */
  public toggleTheme(): void {
    const newTheme = this.currentTheme === 'light' ? 'dark' : 'light';

    this.setTheme(newTheme);
  }

  /**
   * Destroy the component and cleanup resources
   *
   * @since 1.0.0
   */
  public destroy(): void {
    this.removeEventListeners();
    this.cleanupSystemThemeDetection();
    this.container?.remove();
    this.container = null;
    this.toggleButton = null;
    this.popover = null;
  }

  /**
   * Create the DOM elements for the theme switch
   *
   * @since 1.0.0
   */
  private createElements(): void {
    /** Create main container */
    this.container = document.createElement('div');
    this.container.className = 'theme-switch';
    this.container.setAttribute('role', 'region');
    this.container.setAttribute('aria-label', 'Theme switcher');

    /** Create toggle button */
    this.toggleButton = document.createElement('button');
    this.toggleButton.className = 'theme-switch__toggle';
    this.toggleButton.setAttribute('type', 'button');
    this.toggleButton.setAttribute('aria-label', 'Toggle theme');
    this.toggleButton.setAttribute('aria-expanded', 'false');
    this.toggleButton.setAttribute('aria-haspopup', 'true');
    this.toggleButton.setAttribute('tabindex', '0');

    /** Create button content with icon */
    const buttonContent = document.createElement('span');
    buttonContent.className = 'theme-switch__icon';
    buttonContent.innerHTML = this.getSunIcon();
    this.toggleButton.appendChild(buttonContent);

    /** Create and append popover */
    this.popover = this.createPopoverContent();

    /** Append elements */
    this.container.appendChild(this.toggleButton);
    this.container.appendChild(this.popover);

    /** Add styles */
    this.addStyles();
  }

  /**
   * Check if the HTML popover API is supported
   *
   * @returns {boolean} True if popover API is supported
   * @since 1.0.0
   */
  private isPopoverSupported(): boolean {
    return (
      'popover' in HTMLElement.prototype &&
      'showPopover' in HTMLElement.prototype
    );
  }

  /**
   * Create the popover content with theme options
   *
   * @returns {HTMLDivElement} The popover content element
   * @since 1.0.0
   */
  private createPopoverContent(): HTMLDivElement {
    const popover = document.createElement('div');
    popover.className = 'theme-switch__popover';
    popover.setAttribute('role', 'menu');
    popover.setAttribute('aria-label', 'Theme options');

    /** Set up popover attributes */
    if (this.isPopoverSupported()) {
      popover.setAttribute('popover', 'auto');
      popover.id = `theme-popover-${Date.now()}`;
      this.toggleButton?.setAttribute('popovertarget', popover.id);
    }

    /** Create popover header */
    const header = document.createElement('div');
    header.className = 'theme-switch__popover-header';
    header.textContent = 'Choose theme';
    popover.appendChild(header);

    /** Create theme options container */
    const optionsContainer = document.createElement('div');
    optionsContainer.className = 'theme-switch__options';
    optionsContainer.setAttribute('role', 'group');
    optionsContainer.setAttribute('aria-label', 'Theme options');

    /** Create theme options */
    const themes: Array<{ value: ThemeType; label: string; icon: string }> = [
      { value: 'light', label: 'Light', icon: this.getSunIcon() },
      { value: 'dark', label: 'Dark', icon: this.getMoonIcon() },
      { value: 'system', label: 'System', icon: this.getSystemIcon() }
    ];

    themes.forEach(theme => {
      const option = this.createThemeOption(
        theme.value,
        theme.label,
        theme.icon
      );
      optionsContainer.appendChild(option);
    });

    popover.appendChild(optionsContainer);
    return popover;
  }

  /**
   * Create a theme option button
   *
   * @param {ThemeType} theme - The theme value
   * @param {string} label - The display label
   * @param {string} icon - The SVG icon
   * @returns {HTMLButtonElement} The theme option button
   * @since 1.0.0
   */
  private createThemeOption(
    theme: ThemeType,
    label: string,
    icon: string
  ): HTMLButtonElement {
    const button = document.createElement('button');

    button.className = 'theme-switch__option';
    button.setAttribute('type', 'button');
    button.setAttribute('role', 'menuitem');
    button.setAttribute('data-theme', theme);
    button.setAttribute('aria-label', `Set ${label.toLowerCase()} theme`);
    button.setAttribute('tabindex', '-1'); // Managed by keyboard navigation

    /** Create button content */
    const iconContainer = document.createElement('span');

    iconContainer.className = 'theme-switch__option-icon';
    iconContainer.innerHTML = icon;

    const labelElement = document.createElement('span');

    labelElement.className = 'theme-switch__option-label';
    labelElement.textContent = label;

    const checkmark = document.createElement('span');
    checkmark.className = 'theme-switch__option-checkmark';
    checkmark.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20 6L9 17l-5-5"/>
    </svg>`;

    button.appendChild(iconContainer);
    button.appendChild(labelElement);
    button.appendChild(checkmark);

    /** Set active state if this is the current theme */
    theme === this.currentTheme
      ? (button.classList.add('active'),
        button.setAttribute('aria-checked', 'true'))
      : button.setAttribute('aria-checked', 'false');

    /** Add event listener */
    button.addEventListener('click', event => this.handleOptionClick(event));

    return button;
  }

  /**
   * Setup event listeners for the component
   *
   * @since 1.0.0
   */
  private setupEventListeners(): void {
    if (!this.toggleButton || !this.popover) return;

    this.toggleButton.addEventListener('click', this.handleToggleClick);

    /** Add popover event listeners if not using native popover API */
    if (!this.isPopoverSupported()) {
      document.addEventListener('click', this.handleClickOutside);
      window.addEventListener('resize', this.handleWindowResize);
    }

    /** Add keyboard navigation */
    this.popover.addEventListener('keydown', this.handleKeydown);
  }

  /**
   * Remove event listeners
   *
   * @since 1.0.0
   */
  private removeEventListeners(): void {
    if (!this.toggleButton) return;

    this.toggleButton.removeEventListener('click', this.handleToggleClick);

    /** Remove popover event listeners */
    if (!this.isPopoverSupported()) {
      document.removeEventListener('click', this.handleClickOutside);
      window.removeEventListener('resize', this.handleWindowResize);
    }

    if (this.popover) {
      this.popover.removeEventListener('keydown', this.handleKeydown);
    }
  }

  /**
   * Reposition popover on window resize when visible
   */
  private readonly handleWindowResize = (): void => {
    if (this.isPopoverVisible()) {
      this.positionPopover();
    }
  };

  /**
   * Position the popover relative to the toggle button.
   * Places it above the button when there isn't enough space below.
   */
  private positionPopover(): void {
    if (!this.popover || !this.toggleButton || this.isPopoverSupported())
      return;

    const buttonRect = this.toggleButton.getBoundingClientRect();
    const popoverRect = this.popover.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const spaceBelow = viewportHeight - buttonRect.bottom;
    const spaceAbove = buttonRect.top;

    /** Position horizontally (align right edge of popover with right edge of button) */
    const rightOffset = Math.max(8, window.innerWidth - buttonRect.right);
    this.popover.style.right = `${rightOffset}px`;
    this.popover.style.left = 'auto';

    /** Position vertically */
    if (spaceBelow >= popoverRect.height + 8 || spaceBelow >= spaceAbove) {
      /** Position below */
      this.popover.style.top = `${buttonRect.bottom + 8}px`;
      this.popover.style.bottom = 'auto';
      this.popover.classList.remove('theme-switch__popover--above');
    } else {
      /** Position above */
      this.popover.style.bottom = `${viewportHeight - buttonRect.top + 8}px`;
      this.popover.style.top = 'auto';
      this.popover.classList.add('theme-switch__popover--above');
    }
  }

  /**
   * Handle toggle button click
   *
   * @param {Event} event - The click event
   * @since 1.0.0
   */
  private handleToggleClick = (event: Event): void => {
    event.preventDefault();
    event.stopPropagation();

    if (!this.popover) return;

    if (this.isPopoverSupported()) {
      /** Use native popover API */
      this.popover.matches(':popover-open')
        ? this.popover.hidePopover()
        : this.popover.showPopover();
    } else {
      /** Manual popover implementation */
      const isVisible = this.isPopoverVisible();

      isVisible ? this.hidePopover() : this.showPopover();
    }
  };

  /**
   * Handle option click in the popover
   *
   * @param {Event} event - The click event
   * @since 1.0.0
   */
  private handleOptionClick(event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    const target = event.currentTarget as HTMLButtonElement;
    const theme = target.getAttribute('data-theme') as ThemeType;

    if (theme && theme !== this.currentTheme) {
      this.setTheme(theme);
    }

    /** Close popover after selection */
    this.isPopoverSupported()
      ? this.popover?.hidePopover()
      : this.hidePopover();
  }

  /**
   * Handle keyboard navigation in the popover
   *
   * @param {KeyboardEvent} event - The keydown event
   * @since 1.0.0
   */
  private handleKeydown = (event: KeyboardEvent): void => {
    if (!this.popover || !this.isPopoverVisible()) return;

    const options = Array.from(
      this.popover.querySelectorAll('.theme-switch__option')
    ) as HTMLButtonElement[];
    const currentFocus = document.activeElement as HTMLButtonElement;
    const currentIndex = options.indexOf(currentFocus);

    switch (event.key) {
      case 'Escape':
        event.preventDefault();

        this.hidePopover();
        this.toggleButton?.focus();

        break;

      case 'ArrowDown':
        event.preventDefault();

        const nextIndex =
          currentIndex < options.length - 1 ? currentIndex + 1 : 0;
        options[nextIndex]?.focus();

        break;

      case 'ArrowUp':
        event.preventDefault();

        const previousIndex =
          currentIndex > 0 ? currentIndex - 1 : options.length - 1;

        options[previousIndex]?.focus();
        break;

      case 'Home':
        event.preventDefault();

        options[0]?.focus();
        break;

      case 'End':
        event.preventDefault();

        options[options.length - 1]?.focus();
        break;

      case 'Enter':
      case ' ':
        event.preventDefault();

        if (currentFocus && options.includes(currentFocus)) {
          currentFocus.click();
        }
        break;

      case 'Tab':
        /** Allow normal tab behavior but close popover */
        this.hidePopover();
        break;
    }
  };

  /**
   * Handle click outside to close popover
   *
   * @param {Event} event - The click event
   * @since 1.0.0
   */
  private handleClickOutside = (event: Event): void => {
    if (!this.popover || !this.container || this.isPopoverSupported()) return;

    const target = event.target as Element;

    /** Don't close if clicking inside the component */
    if (this.container.contains(target)) return;

    /** Close popover if it's visible */
    if (this.isPopoverVisible()) {
      this.hidePopover();
    }
  };

  /**
   * Show the popover (for manual implementation)
   *
   * @since 1.0.0
   */
  private showPopover(): void {
    if (!this.popover || this.isPopoverSupported()) return;

    this.popover.style.display = 'block';
    this.positionPopover();

    /** Update button state */
    if (this.toggleButton) {
      this.toggleButton.setAttribute('aria-expanded', 'true');
    }

    /** Focus first option */
    const firstOption = this.popover.querySelector(
      '.theme-switch__option'
    ) as HTMLButtonElement;

    if (firstOption) {
      firstOption.focus();
    }
  }

  /**
   * Hide the popover (for manual implementation)
   *
   * @since 1.0.0
   */
  private hidePopover(): void {
    if (!this.popover || this.isPopoverSupported()) return;

    this.popover.style.display = 'none';

    /** Update button state */
    if (this.toggleButton) {
      this.toggleButton.setAttribute('aria-expanded', 'false');
    }
  }

  /**
   * Check if the popover is currently visible
   *
   * @returns {boolean} True if popover is visible
   * @since 1.0.0
   */
  private isPopoverVisible(): boolean {
    if (!this.popover) return false;

    if (this.isPopoverSupported()) {
      return this.popover.matches(':popover-open');
    }

    return this.popover.style.display === 'block';
  }

  /**
   * Initialize system theme detection
   *
   * @since 1.0.0
   */
  private initializeSystemThemeDetection(): void {
    this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    this.mediaQuery.addEventListener(
      'change',
      this.handleSystemThemeChange.bind(this)
    );
  }

  /**
   * Cleanup system theme detection
   *
   * @since 1.0.0
   */
  private cleanupSystemThemeDetection(): void {
    if (this.mediaQuery) {
      this.mediaQuery.removeEventListener(
        'change',
        this.handleSystemThemeChange.bind(this)
      );

      /** Cleanup media query */
      this.mediaQuery = null;
    }
  }

  /**
   * Handle system theme change
   *
   * @param {MediaQueryListEvent} event - The media query change event
   * @since 1.0.0
   */
  private handleSystemThemeChange(event: MediaQueryListEvent): void {
    if (this.currentTheme === 'system') {
      this.applyTheme('system');
    }
  }

  /**
   * Apply the theme to the document
   *
   * @param {ThemeType} theme - The theme to apply
   * @since 1.0.0
   */
  private applyTheme(theme: ThemeType): void {
    const body = document.body;
    const isDark = this.shouldUseDarkTheme(theme);

    /** Add transition class for smooth theme switching */
    body.classList.add('theme-transitioning');

    /** Remove existing theme classes */
    body.classList.remove('theme-light', 'theme-dark');

    /** Add new theme class */
    body.classList.add(isDark ? 'theme-dark' : 'theme-light');

    /** Set data attribute for CSS targeting */
    body.setAttribute('data-theme', theme);

    /** Remove transition class after animation */
    setTimeout(() => {
      body.classList.remove('theme-transitioning');
    }, 300);
  }

  /**
   * Determine if dark theme should be used
   *
   * @param {ThemeType} theme - The theme to check
   * @returns {boolean} True if dark theme should be used
   * @since 1.0.0
   */
  private shouldUseDarkTheme(theme: ThemeType): boolean {
    if (theme === 'dark') return true;
    if (theme === 'light') return false;

    if (theme === 'system') {
      return this.mediaQuery?.matches ?? false;
    }

    return false;
  }

  /**
   * Update the toggle button icon based on current theme
   *
   * @since 1.0.0
   */
  private updateToggleButtonIcon(): void {
    if (!this.toggleButton) return;

    const iconContainer = this.toggleButton.querySelector(
      '.theme-switch__icon'
    );

    if (!iconContainer) return;

    const isDark = this.shouldUseDarkTheme(this.currentTheme);

    iconContainer.innerHTML = isDark ? this.getMoonIcon() : this.getSunIcon();
  }

  /**
   * Update the active state of theme options
   *
   * @since 1.0.0
   */
  private updateActiveThemeOption(): void {
    if (!this.popover) return;

    const options = this.popover.querySelectorAll('.theme-switch__option');
    options.forEach(option => {
      option.classList.remove('active');

      if (option.getAttribute('data-theme') === this.currentTheme) {
        option.classList.add('active');
      }
    });
  }

  /**
   * Load theme from local storage
   *
   * @since 1.0.0
   */
  private loadThemeFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);

      if (stored && ['light', 'dark', 'system'].includes(stored)) {
        this.currentTheme = stored as ThemeType;
      }
    } catch (error) {
      console.warn('Failed to load theme from storage:', error);
    }
  }

  /**
   * Save theme to local storage
   *
   * @param {ThemeType} theme - The theme to save
   * @since 1.0.0
   */
  private saveThemeToStorage(theme: ThemeType): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, theme);
    } catch (error) {
      console.warn('Failed to save theme to storage:', error);
    }
  }

  /**
   * Emit theme change event
   *
   * @param {ThemeType} theme - The new theme
   * @param {ThemeType} previousTheme - The previous theme
   * @since 1.0.0
   */
  private emitThemeChangeEvent(
    theme: ThemeType,
    previousTheme: ThemeType
  ): void {
    const event: ThemeChangeEvent = {
      type: 'theme-change',
      theme,
      previousTheme,
      timestamp: new Date()
    };

    this.eventEmitter.emit(event);
  }

  /**
   * Get the sun icon SVG
   *
   * @returns {string} The sun icon SVG
   * @since 1.0.0
   */
  private getSunIcon(): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="4"/>
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
    </svg>`;
  }

  /**
   * Get the moon icon SVG
   *
   * @returns {string} The moon icon SVG
   * @since 1.0.0
   */
  private getMoonIcon(): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true" viewBox="0 0 24 24">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>
    </svg>`;
  }

  /**
   * Get the system icon SVG
   *
   * @returns {string} The system icon SVG
   * @since 1.0.0
   */
  private getSystemIcon(): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true" viewBox="0 0 24 24">
      <rect width="20" height="14" x="2" y="3" rx="2" ry="2"/>
      <path d="M8 21h8M12 17v4"/>
    </svg>`;
  }

  /**
   * Add CSS styles for the theme switch component
   *
   * @since 1.0.0
   */
  private addStyles(): void {
    const styleId = 'theme-switch-styles';

    if (document.getElementById(styleId)) return;

    const style = document.createElement('style');

    style.id = styleId;
    style.textContent = `
      .theme-switch { position: relative; display: inline-block; }

      .theme-switch__toggle {
        display: inline-flex; align-items: center; justify-content: center;
        width: 40px; height: 40px; border: 2px solid oklch(37.29% 0.0306 259.7); border-radius: 8px;
        background: var(--theme-switch-bg, oklch(100.00% 0.0000 0)); color: var(--theme-switch-color, oklch(37.29% 0.0306 259.7));
        cursor: pointer; transition: background-color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease; outline: none;
      }
      .theme-switch__toggle:hover { background: var(--theme-switch-hover-bg, oklch(92.76% 0.0058 264.5)); border-color: var(--theme-switch-hover-border, oklch(87.17% 0.0093 258.3)); }
      .theme-switch__toggle:focus-visible { border-color: var(--theme-switch-focus-border, oklch(62.31% 0.1880 259.8)); box-shadow: 0 0 0 3px var(--theme-switch-focus-shadow, oklch(0.701 0.196 259.72 / 0.15)); }
      .theme-switch__icon { display: inline-flex; align-items: center; justify-content: center; }

      .theme-switch__popover {
        position: fixed; z-index: 1000; display: none;
        background: var(--theme-popover-bg, oklch(100.00% 0.0000 0)); border: 1px solid var(--theme-popover-border, oklch(87.17% 0.0093 258.3));
        border-radius: 8px; box-shadow: 0 10px 25px oklch(0 0 0 / 0.1), 0 4px 6px oklch(0 0 0 / 0.05);
        min-width: 180px; padding: 8px; backdrop-filter: blur(8px);
        animation: theme-popover-in 0.15s ease-out;
      }

      .theme-switch__popover[popover] { display: block; }
      .theme-switch__popover:popover-open { animation: theme-popover-in 0.15s ease-out; }

      .theme-switch__popover--above::before {
        content: ''; position: absolute; top: 100%; left: 50%; transform: translateX(-50%);
        border: 6px solid transparent; border-top-color: var(--theme-popover-border, oklch(87.17% 0.0093 258.3));
      }
      .theme-switch__popover--above::after {
        content: ''; position: absolute; top: 100%; left: 50%; transform: translateX(-50%);
        border: 5px solid transparent; border-top-color: var(--theme-popover-bg, oklch(100.00% 0.0000 0));
      }

      .theme-switch__popover-header {
        font-size: 12px; font-weight: 600; color: var(--theme-popover-title-color, oklch(17.65% 0.0088 259.7));
        text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px; padding: 0 8px;
      }

      .theme-switch__options { display: flex; flex-direction: column; gap: 2px; }

      .theme-switch__option {
        display: flex; align-items: center; gap: 12px; padding: 8px 12px;
        background: transparent; border: none; border-radius: 4px;
        color: var(--theme-popover-option-color, oklch(37.29% 0.0306 259.7)); cursor: pointer;
        transition: background-color 0.15s ease; outline: none; text-align: left;
      }
      .theme-switch__option:hover { background: var(--theme-popover-option-hover-bg, oklch(92.76% 0.0058 264.5)); }
      .theme-switch__option:focus-visible { background: var(--theme-popover-option-hover-bg, oklch(92.76% 0.0058 264.5)); box-shadow: 0 0 0 2px var(--theme-switch-focus-border, oklch(62.31% 0.1880 259.8)); }
      .theme-switch__option.active { background: var(--theme-switch-focus-border, oklch(62.31% 0.1880 259.8)); color: oklch(100.00% 0.0000 0); }
      .theme-switch__option.active:hover { background: var(--theme-switch-focus-border, oklch(62.31% 0.1880 259.8)); }

      .theme-switch__option-icon { display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; }
      .theme-switch__option-label { flex: 1; font-size: 14px; font-weight: 500; }
      .theme-switch__option-checkmark { display: none; width: 16px; height: 16px; }
      .theme-switch__option.active .theme-switch__option-checkmark { display: block; }

      @keyframes theme-popover-in {
        from { opacity: 0; transform: scale(0.95) translateY(-8px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }

      .theme-dark .theme-switch__toggle { background: var(--theme-switch-bg-dark, oklch(37.29% 0.0306 259.7)); color: var(--theme-switch-color-dark, oklch(100.00% 0.0000 0)); }
      .theme-dark .theme-switch__popover { background: var(--theme-popover-bg-dark, oklch(25.00% 0.0000 259.7)); border-color: var(--theme-popover-border-dark, oklch(37.29% 0.0306 259.7)); }
      .theme-dark .theme-switch__popover-header { color: var(--theme-popover-title-color-dark, oklch(100.00% 0.0000 0)); }
      .theme-dark .theme-switch__option { color: var(--theme-popover-option-color-dark, oklch(87.17% 0.0093 258.3)); }
      .theme-dark .theme-switch__option:hover { background: var(--theme-popover-option-hover-bg-dark, oklch(37.29% 0.0306 259.7)); }
      .theme-dark .theme-switch__option:focus-visible { background: var(--theme-popover-option-hover-bg-dark, oklch(37.29% 0.0306 259.7)); }
    `;

    document.head.appendChild(style);
  }

  /**
   * Get the container element
   *
   * @returns {HTMLElement | null} The container element
   * @since 1.0.0
   */
  public getContainer(): HTMLElement | null {
    return this.container;
  }
}
