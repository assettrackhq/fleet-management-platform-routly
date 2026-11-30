// Vehicle data for Acme Logistics (minimal)
export const ACME_VEHICLES = [
  {
    name: 'Ford F-150 #001',
    plate: 'ACME001',
    brand: 'Ford',
    model: 'F-150',
    color: 'White',
    tank: 98,
  },
  {
    name: 'Chevrolet Express #002',
    plate: 'ACME002',
    brand: 'Chevrolet',
    model: 'Express',
    color: 'Blue',
    tank: 117,
  },
];

// Driver data for Demo Fleet. Addresses are on example.com (RFC 2606) and
// numbers in the 555-0100..0199 block NANP reserves for fiction, so nothing
// seeded here can reach a real person.
export const DEMO_FLEET_DRIVERS = [
  { name: 'Ivan Ivanov', phone: '+1-202-555-0101', email: 'ivanov@example.com' },
  { name: 'Petr Petrov', phone: '+1-202-555-0102', email: 'petrov@example.com' },
  { name: 'Sidor Sidorov', phone: '+1-202-555-0103', email: 'sidorov@example.com' },
  { name: 'Andrey Kozlov', phone: '+1-202-555-0104', email: 'kozlov@example.com' },
  { name: 'Alexey Smirnov', phone: '+1-202-555-0105', email: 'smirnov@example.com' },
  { name: 'Dmitry Kuznetsov', phone: '+1-202-555-0106', email: 'kuznetsov@example.com' },
  { name: 'Mikhail Popov', phone: '+1-202-555-0107', email: 'popov@example.com' },
  { name: 'Nikolay Vasiliev', phone: '+1-202-555-0108', email: 'vasiliev@example.com' },
  { name: 'Artem Sokolov', phone: '+1-202-555-0109', email: 'sokolov@example.com' },
  { name: 'Maxim Novikov', phone: '+1-202-555-0110', email: 'novikov@example.com' },
  { name: 'Vladimir Morozov', phone: '+1-202-555-0111', email: 'morozov@example.com' },
  { name: 'Sergey Volkov', phone: '+1-202-555-0112', email: 'volkov@example.com' },
];

// Driver data for Acme Logistics (minimal)
export const ACME_DRIVERS = [
  { name: 'John Smith', phone: '+1-303-555-0101', email: 'jsmith@example.com' },
];

// Group definitions for Demo Fleet
export const DEMO_FLEET_GROUPS = [
  { name: 'Long Haul', description: 'Intercity transportation' },
  { name: 'City Delivery', description: 'Urban delivery fleet' },
  { name: 'Corporate', description: 'Corporate vehicles' },
];
