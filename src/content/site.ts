// Facts about the shop. Every page reads them from here.

export const site = {
  /**
   * true  = proposal: keeps the site out of Google.
   * false = the real, public website. Switch it only after the owner has approved everything.
   */
  demo: true,

  name: 'Cinnamon Dream Bakery',
  street: 'Poštová 2',
  city: '040 01 Košice',
  phone: '+421948187671',
  phoneShown: '0948 187 671',
  geo: { lat: 48.7230281, lng: 21.2557378 },
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Cinnamon%20Dream%20Bakery%20Ko%C5%A1ice&query_place_id=ChIJPQRK3hDhPkcRzxUN7VmY1Lo',
  instagram: 'https://www.instagram.com/cinnamondreambakery/',
  facebook: 'https://www.facebook.com/cinnamondreambakery/',
  wolt: 'https://wolt.com/sk/svk/kosice/restaurant/cinnamon-dream-bakery',
  bistro: 'https://www.bistro.sk/menu/cinnamon-dream-bakery',

  /** 0 = Sunday. Hours from Google and Instagram, December 2026. */
  hours: {
    1: ['12:00', '18:30'], 2: ['12:00', '18:30'], 3: ['12:00', '18:30'], 4: ['12:00', '18:30'], 5: ['12:00', '18:30'],
    6: ['11:00', '18:00'], 0: ['11:00', '18:00'],
  } as Record<number, [string, string] | null>,

  /** Days when the shop is shut, first and last day included. */
  closed: [{ from: '2026-12-24', to: '2026-12-30' }] as { from: string; to: string }[],

  /** Ratings as they were on 24 December 2026. Update them now and then. */
  ratings: { wolt: '9,8', bistro: '5', bistroCount: 150, google: '4,4', googleCount: 136 },
};

export const SIZES = [4, 6, 9] as const;
