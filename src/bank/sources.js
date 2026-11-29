// Every citation the bank can point at. Keys are used in the bank files.
export const SOURCES = {
  CONDITIONS: {
    label: 'Kirklees driver conditions (Appendix B)',
    url: 'https://www.kirklees.gov.uk/beta/licensing/pdf/taxi-driver-conditions.pdf',
  },
  POLICY: {
    label: 'Kirklees hackney carriage and private hire policy',
    url: 'https://www.kirklees.gov.uk/beta/licensing/pdf/taxi-policy.pdf',
  },
  CODE: {
    label: 'Code of conduct for working with vulnerable people',
    url: 'https://democracy.kirklees.gov.uk/documents/s46815/Appendix%202%20-%20Draft%20policy.pdf',
  },
  WY: {
    label: 'West Yorkshire and York driver training policy',
    url: 'https://www.kirklees.gov.uk/beta/licensing/pdf/west-yorkshire-driver-training-policy.pdf',
  },
  EQUALITY: {
    label: 'Equality Act 2010, Part 12, Chapter 1',
    url: 'https://www.legislation.gov.uk/ukpga/2010/15/part/12/chapter/1',
  },
  ACCESS: {
    label: 'GOV.UK: access to taxis for disabled users',
    url: 'https://www.gov.uk/government/publications/access-to-taxis-and-private-hire-vehicles-for-disabled-users',
  },
  STANDARDS: {
    label: 'Statutory taxi and private hire vehicle standards',
    url: 'https://www.gov.uk/government/publications/statutory-taxi-and-private-hire-vehicle-standards',
  },
  HIGHWAY: {
    label: 'The Highway Code',
    url: 'https://www.gov.uk/guidance/the-highway-code',
  },
  HC_GUIDE: {
    label: 'Kirklees Highway Code revision guide',
    url: 'https://www.kirklees.gov.uk/beta/transport-roads-and-parking/pdf/Highway-Code-Revision-guide.pdf',
  },
};

export const MODULES = {
  regulatory: {
    name: 'Regulatory framework',
    short: 'Law',
    blurb: 'The Acts, the conditions, and the line between hackney and private hire.',
  },
  professional: {
    name: 'Professional standards',
    short: 'Standards',
    blurb: 'Fares, service, the vehicle, and driving safely.',
  },
  safeguarding: {
    name: 'Safeguarding',
    short: 'Safeguarding',
    blurb: 'Children, adults and vulnerable passengers, and what Kirklees expects you to do.',
  },
  equalities: {
    name: 'Equalities and disability',
    short: 'Equalities',
    blurb: 'Assistance dogs, wheelchairs, and disabilities you cannot see.',
  },
};
