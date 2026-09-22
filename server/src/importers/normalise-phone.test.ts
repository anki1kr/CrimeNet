import { expect, test, describe } from 'bun:test';
import { normalisePhone, isValidImei, isValidImsi } from './normalise-phone.js';

describe('normalise-phone', () => {
  test('trunk 0 handled', () => {
    expect(normalisePhone('09876543210')).toBe('+919876543210');
  });

  test('91 handled', () => {
    expect(normalisePhone('919876543210')).toBe('+919876543210');
  });

  test('alphanumeric SMS sender handled', () => {
    expect(normalisePhone('HDFCBK')).toBe('SENDER:HDFCBK');
    expect(normalisePhone('AXISBK')).toBe('SENDER:AXISBK');
  });

  test('isValidImei', () => {
    expect(isValidImei('359999000000001')).toBe(false); // bad luhn
    expect(isValidImei('359999000000000')).toBe(true); // example valid
  });

  test('isValidImsi', () => {
    expect(isValidImsi('404990000000000')).toBe(true);
    expect(isValidImsi('310150123456789')).toBe(false); // non-Indian
  });
});
