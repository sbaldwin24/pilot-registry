/**
 * @fileoverview Modern dependency injection container
 *
 * This module provides a lightweight, type-safe dependency injection container
 * using modern TypeScript features and design patterns.
 *
 * @module dependency-container
 * @author Sterling Baldwin
 * @version 1.0.0
 */

/** Service identifier type */
export type ServiceIdentifier<T = unknown> =
  | string
  | symbol
  | (new (...arguments_: unknown[]) => T);

/** Service factory function type */
export type ServiceFactory<T> = (container: DependencyContainer) => T;

/** Service lifecycle types */
export type ServiceLifetime = 'singleton' | 'transient' | 'scoped';

/** Service registration options */
export type ServiceRegistration<T> = {
  factory: ServiceFactory<T>;
  lifetime: ServiceLifetime;
  instance?: T;
};

/** Scoped context for managing scoped services */
export class ServiceScope {
  private readonly instances = new Map<ServiceIdentifier, unknown>();

  /** Gets a scoped instance */
  public getInstance<T>(identifier: ServiceIdentifier<T>): T | undefined {
    return this.instances.get(identifier) as T | undefined;
  }

  /** Sets a scoped instance */
  public setInstance<T>(identifier: ServiceIdentifier<T>, instance: T): void {
    this.instances.set(identifier, instance);
  }

  /** Clears all scoped instances */
  public clear(): void {
    this.instances.clear();
  }

  /** Disposes all disposable instances in this scope */
  public dispose(): void {
    for (const instance of this.instances.values()) {
      if (instance && typeof instance === 'object' && 'dispose' in instance) {
        (instance as { dispose(): void }).dispose();
      }
    }
    this.clear();
  }
}

/**
 * Modern dependency injection container with TypeScript support
 *
 * This container provides a lightweight, type-safe dependency injection
 * system with support for different service lifetimes and scoped resolution.
 *
 * Features:
 * - Type-safe service registration and resolution
 * - Multiple service lifetimes (singleton, transient, scoped)
 * - Circular dependency detection
 * - Service disposal and cleanup
 * - Scoped service management
 * - Factory-based service creation
 *
 * @class DependencyContainer
 * @since 1.0.0
 */
export class DependencyContainer {
  private readonly services = new Map<
    ServiceIdentifier,
    ServiceRegistration<unknown>
  >();
  private readonly resolutionStack = new Set<ServiceIdentifier>();
  private currentScope: ServiceScope | null = null;

  /** Registers a service with the container */
  public register<T>(
    identifier: ServiceIdentifier<T>,
    factory: ServiceFactory<T>,
    lifetime: ServiceLifetime = 'transient'
  ): this {
    this.services.set(identifier, {
      factory,
      lifetime
    });

    return this;
  }

  /** Registers a singleton service */
  public registerSingleton<T>(
    identifier: ServiceIdentifier<T>,
    factory: ServiceFactory<T>
  ): this {
    return this.register(identifier, factory, 'singleton');
  }

  /** Registers a transient service */
  public registerTransient<T>(
    identifier: ServiceIdentifier<T>,
    factory: ServiceFactory<T>
  ): this {
    return this.register(identifier, factory, 'transient');
  }

  /** Registers a scoped service */
  public registerScoped<T>(
    identifier: ServiceIdentifier<T>,
    factory: ServiceFactory<T>
  ): this {
    return this.register(identifier, factory, 'scoped');
  }

  /** Registers an instance as a singleton */
  public registerInstance<T>(
    identifier: ServiceIdentifier<T>,
    instance: T
  ): this {
    this.services.set(identifier, {
      factory: () => instance,
      lifetime: 'singleton',
      instance
    });
    return this;
  }

  /** Resolves a service from the container */
  public resolve<T>(identifier: ServiceIdentifier<T>): T {
    /** Check for circular dependencies */
    if (this.resolutionStack.has(identifier)) {
      const stack = Array.from(this.resolutionStack)
        .map(id => String(id))
        .join(' -> ');
      throw new Error(
        `Circular dependency detected: ${stack} -> ${String(identifier)}`
      );
    }

    const registration = this.services.get(
      identifier
    ) as ServiceRegistration<T>;

    if (!registration) {
      throw new Error(`Service not registered: ${String(identifier)}`);
    }

    /** Handle different lifetimes */
    switch (registration.lifetime) {
      case 'singleton':
        return this.resolveSingleton(identifier, registration);
      case 'scoped':
        return this.resolveScoped(identifier, registration);
      case 'transient':
      default:
        return this.resolveTransient(identifier, registration);
    }
  }

  /** Resolves a singleton service */
  private resolveSingleton<T>(
    identifier: ServiceIdentifier<T>,
    registration: ServiceRegistration<T>
  ): T {
    if (registration.instance) {
      return registration.instance;
    }

    this.resolutionStack.add(identifier);

    try {
      const instance = registration.factory(this);
      registration.instance = instance;
      return instance;
    } finally {
      this.resolutionStack.delete(identifier);
    }
  }

  /** Resolves a scoped service */
  private resolveScoped<T>(
    identifier: ServiceIdentifier<T>,
    registration: ServiceRegistration<T>
  ): T {
    if (!this.currentScope) {
      throw new Error('No active scope for scoped service resolution');
    }

    const existing = this.currentScope.getInstance(identifier);
    if (existing) {
      return existing;
    }

    this.resolutionStack.add(identifier);
    try {
      const instance = registration.factory(this);
      this.currentScope.setInstance(identifier, instance);
      return instance;
    } finally {
      this.resolutionStack.delete(identifier);
    }
  }

  /** Resolves a transient service */
  private resolveTransient<T>(
    identifier: ServiceIdentifier<T>,
    registration: ServiceRegistration<T>
  ): T {
    this.resolutionStack.add(identifier);
    try {
      return registration.factory(this);
    } finally {
      this.resolutionStack.delete(identifier);
    }
  }

  /** Tries to resolve a service, returning undefined if not registered */
  public tryResolve<T>(identifier: ServiceIdentifier<T>): T | undefined {
    try {
      return this.resolve(identifier);
    } catch {
      return undefined;
    }
  }

  /** Checks if a service is registered */
  public isRegistered<T>(identifier: ServiceIdentifier<T>): boolean {
    return this.services.has(identifier);
  }

  /** Creates a new service scope */
  public createScope(): ServiceScope {
    return new ServiceScope();
  }

  /** Executes a function within a service scope */
  public withScope<T>(scope: ServiceScope, function_: () => T): T {
    const previousScope = this.currentScope;
    this.currentScope = scope;
    try {
      return function_();
    } finally {
      this.currentScope = previousScope;
    }
  }

  /** Gets all registered service identifiers */
  public getRegisteredServices(): ServiceIdentifier[] {
    return Array.from(this.services.keys());
  }

  /** Clears all registrations */
  public clear(): void {
    /** Dispose singleton instances */
    for (const registration of this.services.values()) {
      if (
        registration.instance &&
        typeof registration.instance === 'object' &&
        'dispose' in registration.instance
      ) {
        (registration.instance as { dispose(): void }).dispose();
      }
    }

    this.services.clear();
    this.resolutionStack.clear();
  }

  /** Creates a child container that inherits from this container */
  public createChild(): DependencyContainer {
    const child = new DependencyContainer();

    /** Copy parent registrations */
    for (const [identifier, registration] of this.services) {
      child.services.set(identifier, { ...registration });
    }

    return child;
  }
}

/** Service identifier symbols for type-safe registration */
export const ServiceIdentifiers = {
  ApiService: Symbol('ApiService'),
  EventEmitter: Symbol('EventEmitter'),
  ErrorHandler: Symbol('ErrorHandler'),
  PerformanceTracker: Symbol('PerformanceTracker'),
  SecurityManager: Symbol('SecurityManager'),
  Logger: Symbol('Logger'),
  SearchService: Symbol('SearchService'),
  ConfigService: Symbol('ConfigService')
} as const;

/** Global container instance */
let globalContainer: DependencyContainer | null = null;

/** Gets the global container instance */
export function getContainer(): DependencyContainer {
  if (!globalContainer) {
    globalContainer = new DependencyContainer();
  }
  return globalContainer;
}

/** Sets the global container instance */
export function setContainer(container: DependencyContainer): void {
  globalContainer = container;
}

/** Clears the global container */
export function clearContainer(): void {
  if (globalContainer) {
    globalContainer.clear();
    globalContainer = null;
  }
}
