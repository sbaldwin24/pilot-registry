/**
 * @fileoverview Modern Observable pattern implementation
 *
 * This module provides a reactive programming implementation using the
 * Observer pattern with modern TypeScript features and RxJS-like operators.
 *
 * @module observable
 * @author Sterling Baldwin
 * @version 1.1.0
 */

/** Observer interface for reactive subscriptions */
export type Observer<T> = {
  next: (value: T) => void;
  error?: (error: Error) => void | undefined;
  complete?: () => void | undefined;
};

/** Subscription interface for managing subscriptions */
export type Subscription = {
  unsubscribe(): void;
  readonly closed: boolean;
};

/** Helper function to create a properly typed Observer */
function createObserver<T>(
  next: (value: T) => void,
  error?: (error: Error) => void,
  complete?: () => void
): Observer<T> {
  const observer: Observer<T> = { next };
  if (error !== undefined) {
    observer.error = error;
  }

  if (complete !== undefined) {
    observer.complete = complete;
  }

  return observer;
}

/** Subscription implementation */
class SubscriptionImpl implements Subscription {
  private _closed = false;

  constructor(private readonly unsubscribeCallback: () => void) {}

  public unsubscribe(): void {
    if (!this._closed) {
      this._closed = true;
      this.unsubscribeCallback();
    }
  }

  public get closed(): boolean {
    return this._closed;
  }
}

/**
 * Modern Observable implementation with operator support
 *
 * This Observable provides a reactive programming interface similar to RxJS
 * but lightweight and tailored for the application's needs.
 *
 * Features:
 * - Type-safe reactive programming
 * - Operator chaining (map, filter, debounce, etc.)
 * - Memory leak prevention
 * - Error handling and completion
 * - Hot and cold observables
 * - Subscription management
 *
 * @class Observable
 * @template T - The type of values emitted by the observable
 * @since 1.1.0
 */
export class Observable<T> {
  constructor(
    private readonly subscribeFunction: (
      observer: Observer<T>
    ) => (() => void) | void
  ) {}

  /**
   * Subscribes to the observable
   *
   * @param observerOrNext - The observer or next function
   * @param error - The error function
   * @param complete - The complete function
   *
   * @returns A subscription
   */
  public subscribe(
    observerOrNext: Observer<T> | ((value: T) => void),
    error?: (error: Error) => void,
    complete?: () => void
  ): Subscription {
    const observer: Observer<T> =
      typeof observerOrNext === 'function'
        ? createObserver(observerOrNext, error, complete)
        : observerOrNext;

    const unsubscribe = this.subscribeFunction(observer);
    return new SubscriptionImpl(unsubscribe || (() => {}));
  }

  /**
   * Maps values using a transform function
   *
   * @param transform - The function to transform values
   *
   * @returns An observable that emits the transformed values
   */
  public map<U>(transform: (value: T) => U): Observable<U> {
    return new Observable<U>(observer => {
      return this.subscribe(
        createObserver(
          value => {
            try {
              observer.next(transform(value));
            } catch (error) {
              observer.error?.(
                error instanceof Error ? error : new Error(String(error))
              );
            }
          },
          observer.error,
          observer.complete
        )
      ).unsubscribe;
    });
  }

  /**
   * Filters values using a predicate function
   *
   * @param predicate - The function to filter values
   *
   * @returns An observable that emits the filtered values
   */
  public filter(predicate: (value: T) => boolean): Observable<T> {
    return new Observable<T>(observer => {
      return this.subscribe(
        createObserver(
          value => {
            try {
              if (predicate(value)) {
                observer.next(value);
              }
            } catch (error) {
              observer.error?.(
                error instanceof Error ? error : new Error(String(error))
              );
            }
          },
          observer.error,
          observer.complete
        )
      ).unsubscribe;
    });
  }

  /**
   * Debounces values by the specified time
   *
   * @param timeMs - The time in milliseconds to debounce
   *
   * @returns An observable that emits the debounced values
   */
  public debounce(timeMs: number): Observable<T> {
    return new Observable<T>(observer => {
      let timeoutId: number | null = null;
      let lastValue: T;

      const subscription = this.subscribe(
        createObserver(
          value => {
            lastValue = value;
            if (timeoutId !== null) {
              clearTimeout(timeoutId);
            }
            timeoutId = window.setTimeout(() => {
              observer.next(lastValue);
              timeoutId = null;
            }, timeMs);
          },
          observer.error,
          () => {
            if (timeoutId !== null) {
              clearTimeout(timeoutId);
            }
            observer.complete?.();
          }
        )
      );

      return () => {
        if (timeoutId !== null) {
          clearTimeout(timeoutId);
        }
        subscription.unsubscribe();
      };
    });
  }

  /**
   * Takes only the first n values
   *
   * @param count - The number of values to take
   *
   * @returns An observable that emits the taken values
   */
  public take(count: number): Observable<T> {
    return new Observable<T>(observer => {
      let taken = 0;

      const subscription = this.subscribe(
        createObserver(
          value => {
            if (taken < count) {
              taken++;
              observer.next(value);
              if (taken === count) {
                observer.complete?.();
                subscription.unsubscribe();
              }
            }
          },
          observer.error,
          observer.complete
        )
      );

      return () => subscription.unsubscribe();
    });
  }

  /**
   * Skips the first n values
   *
   * @param count - The number of values to skip
   *
   * @returns An observable that emits the remaining values
   */
  public skip(count: number): Observable<T> {
    return new Observable<T>(observer => {
      let skipped = 0;

      return this.subscribe(
        createObserver(
          value => {
            if (skipped < count) {
              skipped++;
            } else {
              observer.next(value);
            }
          },
          observer.error,
          observer.complete
        )
      ).unsubscribe;
    });
  }

  /**
   * Returns distinct values only
   *
   * @param keySelector - The function to select the key to compare
   *
   * @returns An observable that emits distinct values
   */
  public distinct(keySelector?: (value: T) => unknown): Observable<T> {
    return new Observable<T>(observer => {
      const seen = new Set<unknown>();

      return this.subscribe(
        createObserver(
          value => {
            const key = keySelector ? keySelector(value) : value;

            if (!seen.has(key)) {
              seen.add(key);
              observer.next(value);
            }
          },
          observer.error,
          observer.complete
        )
      ).unsubscribe;
    });
  }

  /**
   * Catches errors and continues with a fallback observable
   *
   * @param fallback - The function to handle errors
   *
   * @returns An observable that emits the values or the fallback values
   */
  public catch(fallback: (error: Error) => Observable<T>): Observable<T> {
    return new Observable<T>(observer => {
      let fallbackSubscription: Subscription | null = null;

      const subscription = this.subscribe(
        createObserver(
          observer.next,
          error => {
            try {
              fallbackSubscription = fallback(error).subscribe(observer);
            } catch (e) {
              observer.error?.(e instanceof Error ? e : new Error(String(e)));
            }
          },
          observer.complete
        )
      );

      return () => {
        subscription.unsubscribe();
        fallbackSubscription?.unsubscribe();
      };
    });
  }

  /**
   * Converts the observable to a Promise (takes first value)
   *
   * @returns A promise that resolves to the first value
   */
  public toPromise(): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const subscription = this.take(1).subscribe({
        next: resolve,
        error: reject,
        complete: () =>
          reject(new Error('Observable completed without emitting any values'))
      });

      /** Handle cleanup if promise is cancelled (though not standard) */
      (resolve as any).cancel = () => subscription.unsubscribe();
    });
  }

  /**
   * Creates an observable from a single value
   *
   * @param values - The values to emit
   *
   * @returns An observable that emits the values
   */
  public static of<T>(...values: T[]): Observable<T> {
    return new Observable<T>(observer => {
      for (const value of values) {
        observer.next(value);
      }
      observer.complete?.();
    });
  }

  /**
   * Creates an observable from a Promise
   *
   * @param promise - The promise to convert to an observable
   *
   * @returns An observable that emits the values of the promise
   */
  public static fromPromise<T>(promise: Promise<T>): Observable<T> {
    return new Observable<T>(observer => {
      let cancelled = false;

      promise
        .then(value => {
          if (!cancelled) {
            observer.next(value);
            observer.complete?.();
          }
        })
        .catch(error => {
          if (!cancelled) {
            observer.error?.(error);
          }
        });

      return () => {
        cancelled = true;
      };
    });
  }

  /**
   * Creates an observable from an array
   *
   * @param array - The array to convert to an observable
   *
   * @returns An observable that emits the values of the array
   */
  public static fromArray<T>(array: readonly T[]): Observable<T> {
    return new Observable<T>(observer => {
      for (const item of array) {
        observer.next(item);
      }
      observer.complete?.();
    });
  }

  /** Creates an observable that emits at intervals */
  public static interval(intervalMs: number): Observable<number> {
    return new Observable<number>(observer => {
      let count = 0;
      const intervalId = setInterval(() => {
        observer.next(count++);
      }, intervalMs);

      return () => clearInterval(intervalId);
    });
  }

  /**
   * Merges multiple observables into one
   *
   * @param observables - The observables to merge
   *
   * @returns An observable that emits the values of the merged observables
   */
  public static merge<T>(...observables: Array<Observable<T>>): Observable<T> {
    return new Observable<T>(observer => {
      const subscriptions = observables.map(obs =>
        obs.subscribe(
          createObserver(observer.next, observer.error, () => {
            /** Complete only when all observables complete */
            if (subscriptions.every(sub => sub.closed)) {
              observer.complete?.();
            }
          })
        )
      );

      return () => {
        subscriptions.forEach(sub => sub.unsubscribe());
      };
    });
  }
}

/**
 * Subject - an observable that can be manually controlled
 *
 * A Subject is both an Observer and an Observable, allowing you to
 * manually emit values and subscribe to them.
 *
 * @class Subject
 * @template T - The type of values emitted
 * @since 1.1.0
 */
export class Subject<T> extends Observable<T> {
  private readonly observers: Array<Observer<T>> = [];
  private _closed = false;

  constructor() {
    super(observer => {
      if (this._closed) {
        observer.complete?.();
        return;
      }

      this.observers.push(observer);

      return () => {
        const index = this.observers.indexOf(observer);
        if (index >= 0) {
          this.observers.splice(index, 1);
        }
      };
    });
  }

  /**
   * Emits a value to all subscribers
   *
   * @param value - The value to emit
   */
  public next(value: T): void {
    if (this._closed) return;

    for (const observer of [...this.observers]) {
      try {
        observer.next(value);
      } catch (error) {
        observer.error?.(
          error instanceof Error ? error : new Error(String(error))
        );
      }
    }
  }

  /**
   * Emits an error to all subscribers
   *
   * @param error - The error to emit
   */
  public error(error: Error): void {
    if (this._closed) return;

    for (const observer of [...this.observers]) {
      observer.error?.(error);
    }
    this._closed = true;
  }

  /** Completes the subject */
  public complete(): void {
    if (this._closed) return;

    for (const observer of [...this.observers]) {
      observer.complete?.();
    }

    this._closed = true;
  }

  /**
   * Gets whether the subject is closed
   *
   * @returns True if the subject is closed, false otherwise
   */
  public get closed(): boolean {
    return this._closed;
  }

  /**
   * Gets the number of observers
   *
   * @returns The number of observers
   */
  public get observerCount(): number {
    return this.observers.length;
  }
}

/**
 * BehaviorSubject - a subject that remembers its last value
 *
 * A BehaviorSubject is like a Subject but it remembers the last emitted
 * value and immediately emits it to new subscribers.
 *
 * @class BehaviorSubject
 * @template T - The type of values emitted
 * @since 1.0.0
 */
export class BehaviorSubject<T> extends Subject<T> {
  constructor(private _value: T) {
    super();
  }

  /** Gets the current value */
  public get value(): T {
    return this._value;
  }

  /**
   * Emits a value and stores it as the current value
   *
   * @param value - The value to emit
   */
  public override next(value: T): void {
    this._value = value;
    super.next(value);
  }

  /**
   * Subscribe with immediate emission of current value
   *
   * @param observerOrNext - The observer or next function
   * @param error - The error function
   * @param complete - The complete function
   *
   * @returns A subscription
   */
  public override subscribe(
    observerOrNext: Observer<T> | ((value: T) => void),
    error?: (error: Error) => void,
    complete?: () => void
  ): Subscription {
    const subscription = super.subscribe(observerOrNext, error, complete);

    /** Immediately emit current value to new subscriber */
    const observer: Observer<T> =
      typeof observerOrNext === 'function'
        ? createObserver(observerOrNext, error, complete)
        : observerOrNext;

    if (!this.closed) {
      try {
        observer.next(this._value);
      } catch (error_) {
        observer.error?.(
          error_ instanceof Error ? error_ : new Error(String(error_))
        );
      }
    }

    return subscription;
  }
}
