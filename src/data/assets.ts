/**
 * Local generated visual assets bundled with the application.
 * Zero external image URLs are used anywhere in the prototype.
 */

import frontRangeGroup from '../assets/images/hero_frontrange_group_1797872476619.jpg';
import santaFeCafe from '../assets/images/journal_santafe_cafe_1797872476978.jpg';
import gravelTrail from '../assets/images/gravel_colorado_trail_1797872477498.jpg';
import enduranceBike from '../assets/images/garage_endurance_bike_1797872477781.jpg';
import mountainRider from '../assets/images/mountain_path_rider_1797872477792.jpg';
import coverRoads from '../assets/images/profile_cover_roads_1797872478044.jpg';

export const MEDIA_ASSETS = {
  frontRangeGroup,
  santaFeCafe,
  gravelTrail,
  enduranceBike,
  mountainRider,
  coverRoads,
} as const;

/** Original demo filenames, including the pre-bundle `/src/assets/images/` paths. */
export const LEGACY_DEMO_PHOTO_FILES = {
  'hero_frontrange_group_1797872476619.jpg': MEDIA_ASSETS.frontRangeGroup,
  'journal_santafe_cafe_1797872476978.jpg': MEDIA_ASSETS.santaFeCafe,
  'gravel_colorado_trail_1797872477498.jpg': MEDIA_ASSETS.gravelTrail,
  'garage_endurance_bike_1797872477781.jpg': MEDIA_ASSETS.enduranceBike,
  'mountain_path_rider_1797872477792.jpg': MEDIA_ASSETS.mountainRider,
  'profile_cover_roads_1797872478044.jpg': MEDIA_ASSETS.coverRoads,
} as const;

export const DEMO_PHOTO_LIBRARY = [
  {
    id: 'photo-front-range',
    label: 'Front Range Morning Group',
    url: MEDIA_ASSETS.frontRangeGroup,
  },
  {
    id: 'photo-cafe',
    label: 'Sunny Café Stop',
    url: MEDIA_ASSETS.santaFeCafe,
  },
  {
    id: 'photo-gravel',
    label: 'Foothills Gravel Road',
    url: MEDIA_ASSETS.gravelTrail,
  },
  {
    id: 'photo-bike',
    label: 'Forest Green Road Bike',
    url: MEDIA_ASSETS.enduranceBike,
  },
  {
    id: 'photo-mtb',
    label: 'Golden Trail Overlook',
    url: MEDIA_ASSETS.mountainRider,
  },
  {
    id: 'photo-road',
    label: 'Sunrise Valley Road',
    url: MEDIA_ASSETS.coverRoads,
  },
] as const;

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
