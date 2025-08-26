/**
 * @fileoverview Pilot card component for displaying pilot information
 *
 * This module provides a component for displaying detailed pilot information
 * in a card format. It includes features for smooth animations, accessibility
 * support, && responsive design.
 *
 * The pilot card component provides:
 * - Detailed pilot information display
 * - Smooth entrance animations
 * - Accessibility features for screen readers
 * - Responsive design for different screen sizes
 * - HTML sanitization for security
 * - Squadron information display
 *
 * Key features:
 * - ARIA attributes for accessibility
 * - Staggered animation effects
 * - HTML content sanitization
 * - Responsive layout design
 * - Memory leak prevention
 *
 * @module PilotCard
 * @author Sterling Baldwin
 * @version 1.0.0
 */

import { escapeHtml } from '../utils/sanitizer';

import type { PilotWithComputedProps } from '../types';

/**
 * Pilot card component for displaying pilot information
 *
 * This class manages the display of pilot information in a card format.
 * It handles the creation, updating, && animation of pilot cards with
 * proper accessibility support && security measures.
 *
 * The component provides:
 * - Dynamic content updates based on pilot data
 * - Smooth entrance animations with staggered effects
 * - Comprehensive accessibility support
 * - HTML content sanitization for security
 * - Responsive design considerations
 *
 * @class PilotCard
 * @implements {IPilotCardComponent}
 * @since 1.0.0
 */
export class PilotCard {
  /** The main card element */
  private readonly element: HTMLDivElement;
  /** Container for the card content */
  private readonly contentElement: HTMLDivElement;
  /** Currently displayed pilot data */
  private currentPilot: PilotWithComputedProps | null = null;

  /**
   * Creates a new pilot card component
   *
   * This constructor initializes the pilot card component by finding the
   * required DOM elements && setting up the content container. It also
   * configures accessibility attributes for screen readers.
   *
   * The initialization process:
   * 1. Locates the pilot card element in the DOM
   * 2. Creates a content container for dynamic updates
   * 3. Sets up accessibility attributes
   * 4. Prepares the component for pilot data display
   *
   * @since 1.0.0
   */
  constructor() {
    this.element = document.querySelector('.pilot-card') as HTMLDivElement;

    /** Content container */
    this.contentElement = document.createElement('div');
    this.contentElement.className = 'pilot-card__content';
    this.element.appendChild(this.contentElement);

    /** A11Y */
    this.setupAccessibility();
  }

  /**
   * Sets up accessibility attributes for the pilot card
   *
   * This method configures ARIA attributes to ensure the pilot card is
   * properly accessible to screen readers && other assistive technologies.
   * It sets up semantic roles && relationships between elements.
   *
   * @since 1.0.0
   */
  private setupAccessibility(): void {
    this.element.setAttribute('aria-labelledby', 'card-pilot-name');
    this.element.setAttribute('aria-describedby', 'card-pilot-details');
    this.element.setAttribute('aria-live', 'polite');
  }

  /**
   * Shows pilot information with enhanced loading && error states
   *
   * This method displays pilot information with improved user experience
   * including loading states, error handling, && smooth animations.
   *
   * @param {PilotWithComputedProps} pilot - Pilot data to display
   * @since 1.0.0
   */
  public showPilot(pilot: PilotWithComputedProps): void {
    this.currentPilot = pilot;

    /** Show loading state first */
    this.showLoadingState();

    /** Simulate loading for better UX (remove in production if not needed) */
    requestAnimationFrame(() => {
      this.renderPilotInfo();
      this.showCard();
    });
  }

  /**
   * Shows a loading state while pilot data is being prepared
   *
   * This method displays a skeleton loading state to provide
   * immediate feedback to the user.
   *
   * @since 1.0.0
   */
  private showLoadingState(): void {
    this.contentElement.innerHTML = `
      <div class="pilot-card__loading" role="progressbar" aria-label="Loading pilot information">
        <div class="pilot-card__skeleton pilot-card__skeleton--name"></div>
        <div class="pilot-card__skeleton pilot-card__skeleton--callsign"></div>
        <div class="pilot-card__skeleton pilot-card__skeleton--serial"></div>
        <div class="pilot-card__skeleton pilot-card__skeleton--squadron"></div>
      </div>
    `;

    this.showCard();
  }

  /**
   * Shows an error state when pilot data cannot be displayed
   *
   * This method displays a user-friendly error message when
   * pilot information cannot be loaded || displayed.
   *
   * @param {string} [message='Unable to load pilot information'] - Error message
   * @since 1.0.0
   */
  public showError(message: string = 'Unable to load pilot information'): void {
    this.contentElement.innerHTML = `
      <div class="pilot-card__error">
        <div class="pilot-card__error-icon">⚠️</div>
        <div class="pilot-card__error-message">${escapeHtml(message)}</div>
        <button class="pilot-card__error-retry" type="button">
          Try Again
        </button>
      </div>
    `;

    this.showCard();

    /** Add retry functionality */
    const retryButton = this.contentElement.querySelector(
      '.pilot-card__error-retry'
    );
    if (retryButton) {
      retryButton.addEventListener('click', () => {
        if (this.currentPilot) {
          this.showPilot(this.currentPilot);
        }
      });
    }
  }

  /**
   * Hides the pilot card
   *
   * This method hides the pilot card && clears the current pilot data.
   * It updates accessibility attributes to indicate the card is hidden
   * && prevents screen readers from announcing the content.
   *
   * @since 1.0.0
   */
  public hideCard(): void {
    this.element.classList.remove('pilot-card--active');
    this.element.setAttribute('aria-hidden', 'true');
    this.currentPilot = null;
  }

  /**
   * Shows the pilot card with smooth animations
   *
   * This method displays the pilot card using requestAnimationFrame for
   * smooth animations. It ensures the card appears with proper timing
   * && updates accessibility attributes accordingly.
   *
   * @since 1.0.0
   */
  private showCard(): void {
    requestAnimationFrame(() => {
      this.element.classList.add('pilot-card--active');
      this.element.setAttribute('aria-hidden', 'false');
    });
  }

  /**
   * Renders the pilot information with animations
   *
   * This method creates the HTML content for displaying pilot information
   * && applies staggered entrance animations to different sections of
   * the card. It includes proper HTML sanitization for security.
   *
   * The rendering process:
   * 1. Extracts pilot data for display
   * 2. Creates HTML content with sanitization
   * 3. Applies staggered animations
   * 4. Updates accessibility relationships
   *
   * @since 1.0.0
   */
  private renderPilotInfo(): void {
    if (!this.currentPilot) return;

    const { first, last, serial, callsign, fullName } = this.currentPilot;

    this.contentElement.innerHTML = `
			<div class="pilot-card__header">
				<h2 id="card-pilot-name" class="pilot-card__name">${escapeHtml(fullName)}</h2>
				<div class="pilot-card__callsign">"${escapeHtml(callsign)}"</div>
			</div>
			<div id="card-pilot-details" class="pilot-card__details">
				<div class="pilot-card__detail-row">
					<span class="pilot-card__detail-label">First Name:</span>
					<span class="pilot-card__detail-value">${escapeHtml(first)}</span>
				</div>
				<div class="pilot-card__detail-row">
					<span class="pilot-card__detail-label">Last Name:</span>
					<span class="pilot-card__detail-value">${escapeHtml(last)}</span>
				</div>
				<div class="pilot-card__detail-row">
					<span class="pilot-card__detail-label">Serial Number:</span>
					<span class="pilot-card__detail-value">${escapeHtml(serial)}</span>
				</div>
				<div class="pilot-card__detail-row">
					<span class="pilot-card__detail-label">Call Sign:</span>
					<span class="pilot-card__detail-value">"${escapeHtml(callsign)}"</span>
				</div>
			</div>
			<div class="pilot-card__footer">
				<div class="pilot-card__squadron-info">
					<span class="pilot-card__squadron-name">11th Squadron</span>
					<span class="pilot-card__squadron-motto">Per Aspera Ad Astra</span>
				</div>
			</div>
		`;

    const elements = this.contentElement.querySelectorAll(
      '.pilot-card__header, .pilot-card__details, .pilot-card__footer'
    );

    elements.forEach((element, index) => {
      const htmlElement = element as HTMLElement;

      htmlElement.style.opacity = '0';
      htmlElement.style.transform = 'translateY(10px)';

      setTimeout(() => {
        htmlElement.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
        htmlElement.style.opacity = '1';
        htmlElement.style.transform = 'translateY(0)';
      }, index * 100);
    });
  }

  /**
   * Gets the currently displayed pilot
   *
   * This method returns the pilot data that is currently being displayed
   * in the card. It can be used to check what pilot information is
   * currently visible || to access the pilot data for other operations.
   *
   * @returns {PilotWithComputedProps | null} The current pilot || null if none
   * @since 1.0.0
   */
  public getCurrentPilot(): PilotWithComputedProps | null {
    return this.currentPilot;
  }

  /**
   * Checks if the pilot card is currently visible
   *
   * This method determines whether the pilot card is currently displayed
   * to the user. It checks the presence of the active CSS class which
   * indicates the card is visible.
   *
   * @returns {boolean} True if the card is visible, false otherwise
   * @since 1.0.0
   */
  public isVisible(): boolean {
    return this.element.classList.contains('pilot-card--active');
  }
}
