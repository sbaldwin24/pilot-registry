/**
 * @fileoverview Jest test setup configuration
 *
 * This file configures the testing environment with necessary polyfills,
 * mocks, and global test utilities for consistent test execution.
 */

import '@testing-library/jest-dom';

/** Mock IntersectionObserver for virtual scrolling tests */
global.IntersectionObserver = class IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '';
  readonly thresholds = Object.freeze([]);

  constructor() {}
  observe() {}
  disconnect() {}
  unobserve() {}
  takeRecords() {
    return [];
  }
} as any;

/** Mock ResizeObserver for responsive component tests */
global.ResizeObserver = class ResizeObserver {
  constructor() {}
  observe() {}
  disconnect() {}
  unobserve() {}
};

/** Mock matchMedia for responsive design tests */
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn()
  }))
});

/** Mock performance API */
Object.defineProperty(window, 'performance', {
  writable: true,
  value: {
    now: jest.fn(() => Date.now()),
    mark: jest.fn(),
    measure: jest.fn(),
    getEntriesByType: jest.fn(() => []),
    getEntriesByName: jest.fn(() => []),
    clearMarks: jest.fn(),
    clearMeasures: jest.fn()
  }
});

/** Mock fetch for API tests */
global.fetch = jest.fn();

/** Mock localStorage */
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  length: 0,
  key: jest.fn()
};
Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

/** Mock sessionStorage */
Object.defineProperty(window, 'sessionStorage', {
  value: localStorageMock
});

/** Mock URL.createObjectURL for file download tests */
Object.defineProperty(URL, 'createObjectURL', {
  writable: true,
  value: jest.fn(() => 'mocked-url')
});

Object.defineProperty(URL, 'revokeObjectURL', {
  writable: true,
  value: jest.fn()
});

/** Mock console methods for cleaner test output */
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

beforeEach(() => {
  /** Reset all mocks before each test */
  jest.clearAllMocks();

  /** Suppress expected console errors/warnings in tests */
  console.error = jest.fn();
  console.warn = jest.fn();
});

afterEach(() => {
  /** Restore console methods */
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
});

/** Global test utilities */
declare global {
  namespace jest {
    interface Matchers<R> {
      toHaveBeenCalledWithError(error: Error): R;
    }
  }
}

/** Custom matchers */
expect.extend({
  toHaveBeenCalledWithError(received, expected) {
    const pass = received.mock.calls.some((call: unknown[]) => {
      const [error] = call;

      return error instanceof Error && error.message === expected.message;
    });

    return pass
      ? {
          message: () =>
            `expected function not to have been called with error "${expected.message}"`,
          pass: true
        }
      : {
          message: () =>
            `expected function to have been called with error "${expected.message}"`,
          pass: false
        };
  }
});

/** Test data factories */
export const createMockPilot = (overrides = {}) => ({
  first: 'Test' as any,
  last: 'Pilot' as any,
  serial: '1234567890' as any,
  callsign: 'TestPilot' as any,
  fullName: 'Test Pilot',
  searchableText: 'Test Pilot 1234567890 TestPilot',
  ...overrides
});

export const createMockSearchResult = (overrides = {}) => ({
  pilot: createMockPilot(),
  matchScore: 100,
  highlightedText: 'Test <mark>Pilot</mark>',
  matchType: 'exact' as const,
  ...overrides
});

export const createMockEvent = (type: string, overrides = {}) => ({
  type,
  timestamp: new Date(),
  ...overrides
});

/** Test helpers */
export const waitForNextTick = () =>
  new Promise(resolve => setTimeout(resolve, 0));

export const createMockElement = (tagName: string = 'div') => {
  const element = document.createElement(tagName);

  /** Mock common DOM methods */
  element.scrollIntoView = jest.fn();
  element.focus = jest.fn();
  element.blur = jest.fn();
  element.click = jest.fn();

  return element;
};

export const mockFetch = (
  data: unknown,
  ok: boolean = true,
  status: number = 200
) => {
  (global.fetch as jest.Mock).mockResolvedValueOnce({
    ok,
    status,
    json: async () => data,
    text: async () => JSON.stringify(data)
  });
};
