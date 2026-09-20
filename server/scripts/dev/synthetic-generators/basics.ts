import { fakerEN_IN as faker } from '@faker-js/faker';

/**
 * Basic entity generators using the en_IN (Indian) locale for CrimeNet.
 */

export function generateIndianName() {
  return faker.person.fullName();
}

export function generateIndianAddress() {
  return `${faker.location.streetAddress()}, ${faker.location.city()}, ${faker.location.state()} - ${faker.location.zipCode()}`;
}

export function generateIndianPhone() {
  // Common Indian mobile prefix + 10 digits
  return '+91' + faker.string.numeric({ length: 10, allowLeadingZeros: false });
}

/**
 * Generates an Indian format vehicle plate (e.g. MH-12-AB-1234)
 */
export function generateVehiclePlate() {
  const state = faker.helpers.arrayElement(['MH', 'DL', 'KA', 'TN', 'UP', 'GJ', 'TS', 'WB']);
  const district = faker.string.numeric({ length: 2, allowLeadingZeros: true });
  const letters = faker.string.alpha({ length: 2, casing: 'upper' });
  const numbers = faker.string.numeric({ length: 4, allowLeadingZeros: true });
  
  return `${state}-${district}-${letters}-${numbers}`;
}

/**
 * Synthetic lat/lng crime-location clusters with deliberately uneven density for H3 banding.
 */
export function generateClusteredLocation(centerLat = 19.0760, centerLng = 72.8777, radiusDeg = 0.05) {
  // Use a gaussian-like spread to create dense clusters (e.g., around Mumbai coordinates)
  const u = Math.random() + Math.random() + Math.random() - 1.5;
  const v = Math.random() + Math.random() + Math.random() - 1.5;
  
  return {
    latitude: centerLat + (u * radiusDeg),
    longitude: centerLng + (v * radiusDeg)
  };
}

export function generateBankAccount() {
  // Indian format bank account
  const ifsc = faker.helpers.arrayElement(['HDFC0001234', 'SBIN0005678', 'ICIC0009101']);
  const accountNo = faker.string.numeric({ length: 11, allowLeadingZeros: false });
  return { ifsc, accountNo };
}
