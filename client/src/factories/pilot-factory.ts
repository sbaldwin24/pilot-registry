/**
 * @fileoverview Factory for creating and validating pilot objects
 *
 * This module provides a factory pattern implementation for creating pilot
 * objects with proper validation, type safety, and error handling.
 *
 * @module pilot-factory
 * @author Sterling Baldwin
 *
 * @version 1.0.0
 */

import {
  failure,
  isCallsign,
  isPilotName,
  isSerialNumber,
  success
} from '../types';

import type {
  Callsign,
  Pilot,
  PilotName,
  PilotWithComputedProps,
  Result,
  SerialNumber,
  ValidationError
} from '../types';

/** Raw pilot data from external sources */
export type RawPilotData = {
  readonly first: string;
  readonly last: string;
  readonly serial: string;
  readonly callsign: string;
};

/** Validation errors for pilot creation */
export type PilotValidationError = {
  readonly field: keyof RawPilotData;
  readonly message: string;
  readonly value: string;
};

/**
 * Factory class for creating and validating pilot objects
 *
 * This factory implements the Factory pattern to provide a centralized
 * way to create pilot objects with proper validation and type safety.
 * It ensures all pilot data meets the required format and constraints.
 *
 * Features:
 * - Input validation with detailed error messages
 * - Type-safe pilot creation using branded types
 * - Computed properties generation
 * - Batch processing capabilities
 * - Result pattern for error handling
 *
 * @class PilotFactory
 * @since 1.0.0
 */
export class PilotFactory {
  /** Creates a pilot from raw data with validation
   *
   * @param rawData - Raw pilot data to validate and convert
   *
   * @returns Result containing either a valid pilot or validation errors
   */
  public static createPilot(
    rawData: RawPilotData
  ): Result<Pilot, ValidationError> {
    const validationErrors: PilotValidationError[] = [];

    /** Validate first name */
    if (!isPilotName(rawData.first)) {
      validationErrors.push({
        field: 'first',
        message:
          'First name must be 2-50 characters, letters, spaces, hyphens, and apostrophes only',
        value: rawData.first
      });
    }

    /** Validate last name */
    if (!isPilotName(rawData.last)) {
      validationErrors.push({
        field: 'last',
        message:
          'Last name must be 2-50 characters, letters, spaces, hyphens, and apostrophes only',
        value: rawData.last
      });
    }

    /** Validate serial number */
    if (!isSerialNumber(rawData.serial)) {
      validationErrors.push({
        field: 'serial',
        message: 'Serial number must be exactly 10 digits',
        value: rawData.serial
      });
    }

    /** Validate callsign */
    if (!isCallsign(rawData.callsign)) {
      validationErrors.push({
        field: 'callsign',
        message:
          'Callsign must be 3-12 characters, start with a letter, and contain only letters, numbers, and underscores',
        value: rawData.callsign
      });
    }

    if (validationErrors.length > 0) {
      return failure({
        type: 'validation' as const,
        message: `Pilot validation failed: ${validationErrors.map(e => e.message).join(', ')}`,
        details: validationErrors
      });
    }

    /** Create validated pilot object */
    const pilot: Pilot = {
      first: rawData.first as PilotName,
      last: rawData.last as PilotName,
      serial: rawData.serial as SerialNumber,
      callsign: rawData.callsign as Callsign
    };

    return success(pilot);
  }

  /**
   * Creates a pilot with computed properties
   *
   * @param rawData - Raw pilot data to validate and convert
   * @returns Result containing either a pilot with computed props or validation errors
   */
  public static createPilotWithComputedProps(
    rawData: RawPilotData
  ): Result<PilotWithComputedProps, ValidationError> {
    const pilotResult = this.createPilot(rawData);

    if (!pilotResult.success) {
      return pilotResult;
    }

    const pilot = pilotResult.data;
    const fullName = `${pilot.first} ${pilot.last}`;
    const searchableText =
      `${fullName} ${pilot.serial} ${pilot.callsign}`.toLowerCase();

    const pilotWithComputedProps: PilotWithComputedProps = {
      ...pilot,
      fullName,
      searchableText
    };

    return success(pilotWithComputedProps);
  }

  /**
   * Creates multiple pilots from an array of raw data
   *
   * @param rawDataArray - Array of raw pilot data
   *
   * @returns Result containing either an array of pilots or the first validation error
   */
  public static createPilots(
    rawDataArray: readonly RawPilotData[]
  ): Result<readonly Pilot[], ValidationError> {
    const pilots: Pilot[] = [];

    for (let index = 0; index < rawDataArray.length; index++) {
      const pilotResult = this.createPilot(rawDataArray[index]!);

      if (!pilotResult.success) {
        return failure({
          ...pilotResult.error,
          message: `Pilot validation failed at index ${index}: ${pilotResult.error.message}`
        });
      }

      pilots.push(pilotResult.data);
    }

    return success(pilots);
  }

  /**
   * Creates multiple pilots with computed properties
   *
   * @param rawDataArray - Array of raw pilot data
   *
   * @returns Result containing either an array of pilots with computed props or the first validation error
   */
  public static createPilotsWithComputedProps(
    rawDataArray: readonly RawPilotData[]
  ): Result<readonly PilotWithComputedProps[], ValidationError> {
    const pilots: PilotWithComputedProps[] = [];

    for (let index = 0; index < rawDataArray.length; index++) {
      const pilotResult = this.createPilotWithComputedProps(
        rawDataArray[index]!
      );

      if (!pilotResult.success) {
        return failure({
          ...pilotResult.error,
          message: `Pilot validation failed at index ${index}: ${pilotResult.error.message}`
        });
      }

      pilots.push(pilotResult.data);
    }

    return success(pilots);
  }

  /**
   * Validates raw pilot data without creating a pilot object
   *
   * @param rawData - Raw pilot data to validate
   *
   * @returns Array of validation errors (empty if valid)
   */
  public static validatePilotData(
    rawData: RawPilotData
  ): readonly PilotValidationError[] {
    const validationErrors: PilotValidationError[] = [];

    if (!isPilotName(rawData.first)) {
      validationErrors.push({
        field: 'first',
        message:
          'First name must be 2-50 characters, letters, spaces, hyphens, and apostrophes only',
        value: rawData.first
      });
    }

    if (!isPilotName(rawData.last)) {
      validationErrors.push({
        field: 'last',
        message:
          'Last name must be 2-50 characters, letters, spaces, hyphens, and apostrophes only',
        value: rawData.last
      });
    }

    if (!isSerialNumber(rawData.serial)) {
      validationErrors.push({
        field: 'serial',
        message: 'Serial number must be exactly 10 digits',
        value: rawData.serial
      });
    }

    if (!isCallsign(rawData.callsign)) {
      validationErrors.push({
        field: 'callsign',
        message:
          'Callsign must be 3-12 characters, start with a letter, and contain only letters, numbers, and underscores',
        value: rawData.callsign
      });
    }

    return validationErrors;
  }

  /**
   * Checks if raw pilot data is valid
   *
   * @param rawData - Raw pilot data to check
   *
   * @returns True if valid, false otherwise
   */
  public static isValidPilotData(rawData: RawPilotData): boolean {
    return this.validatePilotData(rawData).length === 0;
  }
}
