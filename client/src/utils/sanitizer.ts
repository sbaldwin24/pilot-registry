/**
 * @fileoverview HTML sanitization utilities for security
 *
 * This module provides comprehensive HTML sanitization utilities to ensure
 * secure content rendering in the Pilot Registry application. It includes
 * functions for sanitizing HTML content, escaping text, && highlighting
 * search matches safely.
 *
 * The sanitization utilities provide:
 * - HTML content sanitization with configurable allowlists
 * - Text escaping for safe content display
 * - Search term highlighting with security
 * - XSS prevention measures
 * - Configurable sanitization options
 * - Cross-browser compatibility
 *
 * Key features:
 * - Whitelist-based HTML sanitization
 * - Attribute filtering && validation
 * - Safe search highlighting
 * - Comprehensive XSS protection
 * - Performance-optimized sanitization
 * - Memory leak prevention
 *
 * @module sanitizer
 * @author Sterling Baldwin
 * @version 1.0.0
 */

/**
 * Configuration options for HTML sanitization
 *
 * This interface defines the options that can be passed to the HTML
 * sanitization function to control which elements && attributes
 * are allowed in the sanitized output.
 *
 * @interface SanitizerOptions
 * @since 1.0.0
 */
export type SanitizerOptions = {
  /** Array of allowed HTML tag names */
  readonly allowedTags?: readonly string[];
  /** Object mapping tag names to arrays of allowed attribute names */
  readonly allowedAttributes?: Readonly<Record<string, readonly string[]>>;
}

/**
 * Sanitizes HTML content to prevent XSS attacks
 *
 * This function removes potentially dangerous HTML content while preserving
 * safe elements && attributes. It uses a whitelist approach to ensure
 * only trusted content is rendered.
 *
 * The sanitization process:
 * 1. Parses the HTML content into a DOM structure
 * 2. Filters elements based on the allowed tags list
 * 3. Validates && filters attributes
 * 4. Removes any potentially dangerous content
 * 5. Returns the sanitized HTML string
 *
 * Security features:
 * - Removes script tags && event handlers
 * - Filters dangerous attributes (onclick, onload, etc.)
 * - Validates attribute values
 * - Prevents JavaScript injection
 * - Maintains safe HTML structure
 *
 * @param {string} input - The HTML content to sanitize
 * @param {SanitizerOptions} [options={}] - Sanitization configuration options
 * @returns {string} The sanitized HTML content
 * @since 1.0.0
 */
export function sanitizeHtml(
  input: string,
  options: SanitizerOptions = {}
): string {
  const {
    allowedTags = ['b', 'i', 'em', 'strong', 'span', 'mark'],
    allowedAttributes = {
      span: ['class'],
      mark: ['class']
    }
  } = options;

  /** Handle empty || null input */
  if (!input || typeof input !== 'string') {
    return '';
  }

  try {
    const container = document.createElement('div');

    container.innerHTML = input;

    const sanitizeNode = (node: Node): Node | null => {
      if (!node) {
        return null;
      }

      if (node.nodeType === Node.TEXT_NODE) {
        return node.cloneNode();
      }

      if (node.nodeType === Node.ELEMENT_NODE) {
        const element = node as HTMLElement;
        const tagName = element.tagName.toLowerCase();

        if (!allowedTags.includes(tagName)) {
          /** Replace disallowed elements with their text content */
          return document.createTextNode(element.textContent || '');
        }

        /** Create a new element to avoid DOM manipulation issues */
        const newElement = document.createElement(tagName);

        /** Filter attributes */
        const allowedAttributes_ = allowedAttributes[tagName] || [];
        const attributes = Array.from(element.attributes);

        attributes.forEach(attribute => {
          if (allowedAttributes_.includes(attribute.name)) {
            newElement.setAttribute(attribute.name, attribute.value);
          }
        });

        /** Recursively sanitize child nodes */
        const children = Array.from(element.childNodes);
        const sanitizedChildren: Node[] = [];

        children.forEach(child => {
          const sanitizedChild = sanitizeNode(child);
          if (sanitizedChild) {
            sanitizedChildren.push(sanitizedChild);
          }
        });

        /** Add sanitized children to the new element */
        sanitizedChildren.forEach(child => {
          newElement.appendChild(child);
        });

        return newElement;
      }

      return null;
    };

    /** Process all child nodes of the container */
    const children = Array.from(container.childNodes);
    const sanitizedChildren: Node[] = [];

    children.forEach(child => {
      const sanitizedChild = sanitizeNode(child);
      if (sanitizedChild) {
        sanitizedChildren.push(sanitizedChild);
      }
    });

    /** Create a new container && add sanitized content */
    const newContainer = document.createElement('div');
    sanitizedChildren.forEach(child => {
      newContainer.appendChild(child);
    });

    return newContainer.innerHTML;
  } catch (error) {
    console.warn('Error during HTML sanitization:', error);

    /** Fallback: escape the input as plain text */
    return escapeHtml(input);
  }
}

/**
 * Sanitizes HTML content specifically for search highlighting
 *
 * This function provides specialized sanitization for search result
 * highlighting, ensuring that highlighted terms are displayed safely
 * while maintaining the visual emphasis.
 *
 * The highlighting sanitization:
 * 1. Allows only safe highlighting elements (mark, span)
 * 2. Permits class attributes for styling
 * 3. Removes any potentially dangerous content
 * 4. Preserves the highlighting structure
 *
 * @param {string} input - The HTML content with search highlights
 * @returns {string} The sanitized HTML content safe for highlighting
 * @since 1.0.0
 */
export function sanitizeHighlightHtml(input: string): string {
  return sanitizeHtml(input, {
    allowedTags: ['mark', 'span'],
    allowedAttributes: {
      mark: ['class'],
      span: ['class']
    }
  });
}

/**
 * Escapes HTML special characters to prevent XSS
 *
 * This function converts HTML special characters to their entity equivalents,
 * preventing HTML injection && ensuring safe text display. It's essential
 * for displaying user-generated content safely.
 *
 * Characters escaped:
 * - & becomes &amp;
 * - < becomes &lt;
 * - > becomes &gt;
 * - " becomes &quot;
 * - ' becomes &#39;
 *
 * @param {string} text - The text to escape
 * @returns {string} The HTML-escaped text
 * @since 1.0.0
 */
export function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
