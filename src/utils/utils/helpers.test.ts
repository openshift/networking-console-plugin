import { describe, expect, it, jest } from '@jest/globals';

import { isEmpty } from './helpers';

jest.mock('unique-names-generator', () => ({
  animals: [],
  colors: [],
  uniqueNamesGenerator: () => 'mock-name',
}));

jest.mock('@openshift-console/dynamic-plugin-sdk', () => ({
  Operator: { In: 'In' },
}));

describe('isEmpty', () => {
  it('treats a null-prototype object as empty when it has no keys', () => {
    expect(isEmpty(Object.create(null))).toBe(true);
  });
  it('treats a non-empty null-proto as non-empty', () => {
    const o = Object.create(null) as Record<string, unknown>;
    o.x = 1;
    expect(isEmpty(o)).toBe(false);
  });
  it('treats an empty array as empty via production export', () => {
    expect(isEmpty([])).toBe(true);
    expect(isEmpty([1])).toBe(false);
  });
});
