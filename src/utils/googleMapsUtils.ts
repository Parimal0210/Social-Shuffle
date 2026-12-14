/**
 * Social Shuffle Pune — Google Maps Platform URLs API Helpers
 * Implements Google Maps Search, Directions, and Place Navigation conforming to
 * Google Maps URLs Developer Guidelines (https://developers.google.com/maps/documentation/urls/get-started).
 */

/**
 * Returns a standardized Google Maps Search URL for any venue or address.
 */
export function getGoogleMapsSearchUrl(venue: string, address?: string, city: string = 'Pune'): string {
  const parts = [venue.trim()];
  if (address && address.trim()) {
    parts.push(address.trim());
  }
  if (city && city.trim() && !address?.toLowerCase().includes('pune')) {
    parts.push(city.trim());
  }
  const query = parts.filter(Boolean).join(', ');
  const params = new URLSearchParams({
    api: '1',
    query: query
  });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

/**
 * Analyzes Pune area + Venue name combined to auto-populate an accurate Google Maps link.
 * Normalizes compound area labels (e.g. "FC Road / Shivajinagar") and avoids duplicate city/area tokens.
 */
export function buildAutoGoogleMapsUrl(venue: string, area?: string, city: string = 'Pune'): string {
  const cleanVenue = (venue || '').trim();
  const cleanArea = (area || '')
    .split('/')
    .map(part => part.trim())
    .filter(Boolean)
    .join(', ');

  if (!cleanVenue && !cleanArea) {
    return '';
  }

  const parts: string[] = [];
  if (cleanVenue) parts.push(cleanVenue);

  if (cleanArea) {
    const venueLower = cleanVenue.toLowerCase();
    const areaTokens = cleanArea.split(',').map(s => s.trim()).filter(Boolean);
    for (const token of areaTokens) {
      if (!venueLower.includes(token.toLowerCase())) {
        parts.push(token);
      }
    }
  }

  const combinedLower = parts.join(', ').toLowerCase();
  if (city && city.trim() && !combinedLower.includes(city.trim().toLowerCase())) {
    parts.push(city.trim());
  }

  const query = parts.join(', ');
  const params = new URLSearchParams({
    api: '1',
    query
  });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

/**
 * Validates that a custom map URL uses http:// or https://.
 */
export function isValidMapUrl(url?: string): boolean {
  if (!url || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Resolves the best Google Maps URL for an event: prefers stored mapLocation if valid,
 * otherwise builds one from venue + area/address.
 */
export function getEventGoogleMapsUrl(event: {
  venue: string;
  address?: string;
  area?: string;
  mapLocation?: string;
}): string {
  if (event.mapLocation && isValidMapUrl(event.mapLocation)) {
    return event.mapLocation.trim();
  }
  if (event.address && event.address.trim()) {
    return getGoogleMapsSearchUrl(event.venue, event.address);
  }
  return buildAutoGoogleMapsUrl(event.venue, event.area);
}

/**
 * Returns a standardized Google Maps Directions URL from user's current location to the venue.
 */
export function getGoogleMapsDirectionsUrl(destinationVenue: string, destinationAddress?: string, city: string = 'Pune'): string {
  const destination = [destinationVenue.trim(), destinationAddress?.trim(), city.trim()]
    .filter(Boolean)
    .join(', ');
  const params = new URLSearchParams({
    api: '1',
    destination: destination,
    travelmode: 'driving'
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Opens Google Maps Navigation in a new tab.
 */
export function openGoogleMaps(venue: string, address?: string, city: string = 'Pune'): void {
  const url = getGoogleMapsSearchUrl(venue, address, city);
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

/**
 * Opens an event's stored Google Maps location (or auto-generated Venue + Area link) in a new tab.
 */
export function openEventGoogleMaps(event: {
  venue: string;
  address?: string;
  area?: string;
  mapLocation?: string;
}): void {
  const url = getEventGoogleMapsUrl(event);
  if (url && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
