// How travellers can find guides and cars: groups of nearby OpenStreetMap places, plus well-known booking services.
// Sources and checks: docs/research/travel-apps.md (sections "Services" and "Recommended for Ghumo"). Ghumo is not
// paid by any of them. Self-drive firms are deliberately left out: most need an Indian licence (see the cars note).
import type { ServicePoint } from '../data/types';

export interface ServiceGroup {
  id: 'guides' | 'cars' | 'info';
  title: string;
  kinds: ServicePoint['kind'][];
  note?: string;
}

export const SERVICE_GROUPS: ServiceGroup[] = [
  { id: 'guides', title: 'Local guides and tours', kinds: ['guide', 'travel_agent'],
    note: 'Book a guide online with reviews and a clear cancellation policy, or ask at a tourist office. Agree the fee, the length and what is included first.' },
  { id: 'cars', title: 'Car with driver and taxis', kinds: ['car_rental', 'taxi'],
    note: 'Most visitors hire a car with a driver. Get an all-included price in writing (tolls, state taxes, driver allowance) and photograph the driver’s ID and number plate. '
      + 'Driving yourself needs an International Driving Permit (1949 convention) with your own licence, and many self-drive firms only accept Indian licences.' },
  { id: 'info', title: 'Tourist information offices', kinds: ['info'] },
];

export interface Platform {
  group: ServiceGroup['id'];
  name: string;
  url: string;
  what: string;
}

export const PLATFORMS: Platform[] = [
  { group: 'guides', name: 'ToursByLocals', url: 'https://www.toursbylocals.com/', what: 'private tours with local guides; message the guide before you book' },
  { group: 'guides', name: 'GetYourGuide', url: 'https://www.getyourguide.com/', what: 'tours and tickets; many can be cancelled free up to 24 hours before' },
  { group: 'guides', name: 'Viator', url: 'https://www.viator.com/', what: 'tours and tickets with reviews; many can be cancelled free up to 24 hours before' },
  { group: 'guides', name: 'Incredible India', url: 'https://www.incredibleindia.gov.in/en/plan-your-trip/travel-partners', what: 'the Ministry of Tourism’s list of travel partners' },
  { group: 'cars', name: 'Savaari', url: 'https://www.savaari.com/', what: 'car with driver between cities or by the hour' },
  { group: 'cars', name: 'Gozo Cabs', url: 'https://www.gozocabs.com/', what: 'outstation trips and day hire with a driver' },
  { group: 'cars', name: 'Uber India', url: 'https://www.uber.com/in/en/ride/', what: 'city rides, and intercity trips from some cities' },
];
