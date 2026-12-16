/**
 * Getting a position into the browser.
 *
 * Typing a latitude and a longitude is the worst way in. Every fake
 * GPS app on the store leads with a map instead, because the person
 * using it usually has a place in mind, not a pair of numbers: a
 * street address from a bug report, a city from a test plan, or a
 * location they want to copy out of a ticket.
 *
 * So there are four ways in here, and they cost different amounts:
 *
 * - **A map.** Click, get a pin. The map is OpenStreetMap's tiles.
 * - **A place name.** OpenStreetMap's geocoder.
 * - **A map link.** Paste the link from a map app; the coordinates
 *   are in it. This one needs no network and no third party at all.
 * - **Where the phone already is.** Read it from the phone and start
 *   from there, then nudge.
 *
 * The map and the search send something to somebody: the tile server
 * sees which tiles were fetched, and the geocoder sees the words that
 * were searched. Neither of them ever sees anything about the phone.
 * The page says so where it happens.
 */

/** A point, and where it came from. */
export interface GeoPoint {
  latitude: number;
  longitude: number;
}

/**
 * Pull the coordinates out of a map link.
 *
 * The links people paste come from every map app, and each puts the
 * coordinates somewhere different:
 *
 *     https://www.google.com/maps/@37.4215,-122.0843,17z
 *     https://www.google.com/maps?q=37.4215,-122.0843
 *     https://www.google.com/maps/place/.../!3d37.4215!4d-122.0843
 *     https://maps.apple.com/?ll=37.4215,-122.0843
 *     https://www.openstreetmap.org/?mlat=37.4215&mlon=-122.0843
 *
 * The latitude comes first in all of them, which is the same order
 * the platform's own command wants.
 */
export function parseMapUrl(url: string): GeoPoint | null {
  const text = url.trim();
  if (!text) return null;

  // A plain pair of numbers, with or without a scheme.
  const plain = text.match(
    /(-?\d{1,3}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/,
  );
  if (plain && !/[?&@]/.test(text)) {
    const latitude = Number(plain[1]);
    const longitude = Number(plain[2]);
    if (validLatitude(latitude) && validLongitude(longitude)) {
      return { latitude, longitude };
    }
    return null;
  }

  const patterns: RegExp[] = [
    // Google: @lat,lon,zoom
    /@(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
    // Google: !3dlat!4dlon
    /!3d(-?\d{1,3}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/,
    // Google and others: ?q=lat,lon or ?ll=lat,lon
    /[?&](?:q|ll|daddr|query|center|point)=(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
    // OpenStreetMap: ?mlat=..&mlon=..
    /[?&]mlat=(-?\d{1,3}(?:\.\d+)?)/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    if (pattern.source.includes("mlat")) {
      const longitude = text.match(/[?&]mlon=(-?\d{1,3}(?:\.\d+)?)/)?.[1];
      if (!longitude) continue;
      const latitude = Number(match[1]);
      const lon = Number(longitude);
      if (validLatitude(latitude) && validLongitude(lon)) {
        return { latitude, longitude: lon };
      }
      continue;
    }
    const latitude = Number(match[1]);
    const longitude = Number(match[2]);
    if (validLatitude(latitude) && validLongitude(longitude)) {
      return { latitude, longitude };
    }
  }
  return null;
}

/** Is this a latitude? */
export function validLatitude(value: number): boolean {
  return Number.isFinite(value) && value >= -90 && value <= 90;
}

/** Is this a longitude? */
export function validLongitude(value: number): boolean {
  return Number.isFinite(value) && value >= -180 && value <= 180;
}

/**
 * Read a coordinate out of what a person typed.
 *
 * Three shapes are accepted, because all three turn up in bug
 * reports and tickets:
 *
 *     37.4215
 *     37°25'17.4"N
 *     37 25 17.4 N
 */
export function parseCoordinate(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const plain = Number(trimmed);
  if (Number.isFinite(plain) && Math.abs(plain) <= 180) return plain;

  const dms = trimmed.match(
    /^(-?\d+(?:\.\d+)?)\s*[°:\s]\s*(\d+(?:\.\d+)?)?\s*['′:\s]?\s*(\d+(?:\.\d+)?)?\s*["″\s]?\s*([NSEWnsew])?$/,
  );
  if (!dms) return null;
  const degrees = Number(dms[1]);
  const minutes = dms[2] ? Number(dms[2]) : 0;
  const seconds = dms[3] ? Number(dms[3]) : 0;
  if (minutes >= 60 || seconds >= 60) return null;
  let value = Math.abs(degrees) + minutes / 60 + seconds / 3600;
  if (degrees < 0) value = -value;
  const hemisphere = dms[4]?.toUpperCase();
  if (hemisphere === "S" || hemisphere === "W") value = -value;
  if (!Number.isFinite(value) || Math.abs(value) > 180) return null;
  return value;
}

/** Print a coordinate the way a map does. */
export function formatCoordinate(value: number, axis: "lat" | "lon"): string {
  const hemisphere =
    axis === "lat" ? (value >= 0 ? "N" : "S") : value >= 0 ? "E" : "W";
  const absolute = Math.abs(value);
  const degrees = Math.floor(absolute);
  const minutesFull = (absolute - degrees) * 60;
  const minutes = Math.floor(minutesFull);
  const seconds = (minutesFull - minutes) * 60;
  return `${degrees}°${String(minutes).padStart(2, "0")}'${seconds
    .toFixed(1)
    .padStart(4, "0")}"${hemisphere}`;
}

/** How many metres one degree of latitude is. */
export const METRES_PER_DEGREE_LATITUDE = 111_320;

/** How many metres one degree of longitude is, at this latitude. */
export function metresPerDegreeLongitude(latitude: number): number {
  return (
    METRES_PER_DEGREE_LATITUDE *
    Math.cos((Math.min(89.9, Math.abs(latitude)) * Math.PI) / 180)
  );
}

/**
 * Move a point by a number of metres.
 *
 * The testers who mock a location are usually testing a radius — an
 * app's "you have arrived" trigger fires within fifty metres of the
 * shop — so being able to say "fifty metres north" is the point.
 */
export function nudge(
  point: GeoPoint,
  northMetres: number,
  eastMetres: number,
): GeoPoint {
  const latitude =
    point.latitude + northMetres / METRES_PER_DEGREE_LATITUDE;
  const longitude =
    point.longitude + eastMetres / metresPerDegreeLongitude(point.latitude);
  return { latitude, longitude };
}

/**
 * The tile a coordinate falls in, as a fraction.
 *
 * The fraction is what a marker needs: the whole part is the tile,
 * and the remainder is where in the tile it sits.
 */
export function latLngToTileFloat(
  point: GeoPoint,
  zoom: number,
): { x: number; y: number } {
  const scale = 2 ** zoom;
  const x = ((point.longitude + 180) / 360) * scale;
  const sinLatitude = Math.sin((point.latitude * Math.PI) / 180);
  const y =
    (0.5 - Math.log((1 + sinLatitude) / (1 - sinLatitude)) / (4 * Math.PI)) *
    scale;
  return { x, y };
}

/** The tile a coordinate falls in, on the web mercator projection. */
export function latLngToTile(
  point: GeoPoint,
  zoom: number,
): { x: number; y: number } {
  const float = latLngToTileFloat(point, zoom);
  return { x: Math.floor(float.x), y: Math.floor(float.y) };
}

/**
 * Where a point sits inside a map box.
 *
 * The box is `size` pixels across and centred on `centre`, and one
 * tile is 256 pixels at every zoom level.
 */
export function pointOffset(
  point: GeoPoint,
  centre: GeoPoint,
  zoom: number,
  size: number,
): { x: number; y: number } {
  const here = latLngToTileFloat(point, zoom);
  const middle = latLngToTileFloat(centre, zoom);
  return {
    x: (here.x - middle.x) * 256 + size / 2,
    y: (here.y - middle.y) * 256 + size / 2,
  };
}

/** The coordinate at the middle of a tile. */
export function tileToLatLng(
  x: number,
  y: number,
  zoom: number,
): GeoPoint {
  const scale = 2 ** zoom;
  const longitude = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const latitude = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { latitude, longitude };
}

/**
 * The addresses of a map tile, in the order they should be tried.
 *
 * OpenStreetMap's tile server is the first choice, but it is not
 * reachable from every network — and neither are its mirrors. The
 * browser takes the first one that answers, so the map works whether
 * the reader's network blocks one of them or the other.
 */
export function tileUrls(x: number, y: number, zoom: number): string[] {
  return [
    `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`,
    `https://tile.openstreetmap.de/${zoom}/${x}/${y}.png`,
    `https://a.tile.openstreetmap.fr/osmfr/${zoom}/${x}/${y}.png`,
    `https://basemaps.cartocdn.com/light_all/${zoom}/${x}/${y}.png`,
  ];
}

/** The first address of a map tile. */
export function tileUrl(x: number, y: number, zoom: number): string {
  return tileUrls(x, y, zoom)[0];
}

/**
 * The address of a place search.
 *
 * The geocoder is Photon, which runs on OpenStreetMap's data. It gets
 * the words and nothing else — no coordinate, no device, no
 * identifier.
 */
export function placeSearchUrl(query: string): string {
  const parameters = new URLSearchParams({
    limit: "8",
    lang: "en",
    q: query.trim(),
  });
  return `https://photon.komoot.io/api/?${parameters.toString()}`;
}

/** One place the geocoder found. */
export interface PlaceResult {
  name: string;
  latitude: number;
  longitude: number;
}

/** A place, while it is being read. */
type PlaceEntry = PlaceResult;

/**
 * The places the geocoder found.
 *
 * Two shapes are read, because the two geocoders that answer this
 * answer differently: a plain array of places, and a feature
 * collection.
 */
export function parsePlaceResults(payload: unknown): PlaceResult[] {
  const items = Array.isArray(payload)
    ? payload
    : (payload as { features?: unknown[] } | null)?.features;
  if (!Array.isArray(items)) return [];

  const results: PlaceEntry[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;

    // The feature collection puts the point in `geometry`.
    const geometry = record.geometry as
      | { coordinates?: unknown }
      | undefined;
    const coordinates = geometry?.coordinates;
    let latitude = Number(record.lat);
    let longitude = Number(record.lon);
    if (Array.isArray(coordinates) && coordinates.length >= 2) {
      longitude = Number(coordinates[0]);
      latitude = Number(coordinates[1]);
    }
    if (!validLatitude(latitude) || !validLongitude(longitude)) continue;

    const name = placeName(record);
    results.push({ name, latitude, longitude });
  }
  return results;
}

/** The name to show for a place. */
function placeName(record: Record<string, unknown>): string {
  if (typeof record.display_name === "string" && record.display_name.trim()) {
    return record.display_name.trim();
  }
  const properties = record.properties as
    | Record<string, unknown>
    | undefined;
  const source = properties ?? record;
  const parts = [
    source.name,
    [source.street, source.housenumber].filter(Boolean).join(" ") || undefined,
    source.district,
    source.city,
    source.state,
    source.country,
  ].filter((part): part is string => typeof part === "string" && part.trim() !== "");
  if (parts.length > 0) return parts.join(", ");
  const latitude = Number(record.lat);
  const longitude = Number(record.lon);
  return Number.isFinite(latitude) ? `${latitude}, ${longitude}` : "";
}
