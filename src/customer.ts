import { randomUUID } from 'node:crypto';

export interface Customer {
  firstName: string;
  lastName: string;
  country: string;
  address: string;
  city: string;
  postcode: string;
  phone: string;
  email: string;
}

/** Invented data only. example.com is reserved, so the address can never belong to anyone. */
export function newCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    firstName: 'Test',
    lastName: 'Customer',
    country: 'DE',
    address: '1 Example Street',
    city: 'Berlin',
    postcode: '10115',
    phone: '+49301234567',
    email: `test-${randomUUID()}@example.com`,
    ...overrides,
  };
}
