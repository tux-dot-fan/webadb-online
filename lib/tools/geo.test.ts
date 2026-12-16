// Getting a position into the browser.
//
// The map link is the one that matters most: a tester who has a
// location in a ticket pastes the link, and the coordinates come out.
//
// Run: npx tsx lib/tools/geo.test.ts

import {
  formatCoordinate,
  latLngToTile,
  METRES_PER_DEGREE_LATITUDE,
  metresPerDegreeLongitude,
  nudge,
  parseCoordinate,
  parseMapUrl,
  parsePlaceResults,
  placeSearchUrl,
  pointOffset,
  tileToLatLng,
  tileUrl,
  tileUrls,
} from "./geo";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

console.log("the map link");

{
  const cases: [string, number, number][] = [
    [
      "https://www.google.com/maps/@37.4215,-122.0843,17z",
      37.4215,
      -122.0843,
    ],
    [
      "https://www.google.com/maps?q=37.4215,-122.0843",
      37.4215,
      -122.0843,
    ],
    [
      "https://www.google.com/maps/place/Googleplex/@37.4215,-122.0843,15z/data=!3m1!4b1!4d-122.0843!3d37.4215",
      37.4215,
      -122.0843,
    ],
    ["https://maps.apple.com/?ll=37.4215,-122.0843", 37.4215, -122.0843],
    [
      "https://www.openstreetmap.org/?mlat=37.4215&mlon=-122.0843",
      37.4215,
      -122.0843,
    ],
  ];
  for (const [url, latitude, longitude] of cases) {
    const point = parseMapUrl(url);
    ok(
      point !== null &&
        Math.abs(point.latitude - latitude) < 1e-6 &&
        Math.abs(point.longitude - longitude) < 1e-6,
      `the link is read: ${url.slice(0, 48)}`,
      JSON.stringify(point),
    );
  }

  ok(
    parseMapUrl("37.4215, -122.0843") !== null,
    "a plain pair of numbers is read",
  );
  ok(parseMapUrl("https://example.com/nothing") === null, "junk is refused");
  ok(parseMapUrl("") === null, "nothing is refused");
}

console.log("the coordinate");

{
  ok(parseCoordinate("37.4215") === 37.4215, "a decimal is read");
  ok(parseCoordinate("-122.0843") === -122.0843, "a negative decimal is read");

  const dms = parseCoordinate('37°25\'17.4"N');
  ok(
    dms !== null && Math.abs(dms - 37.4215) < 0.001,
    "degrees, minutes and seconds are read",
    String(dms),
  );
  const south = parseCoordinate('33°52\'07.7"S');
  ok(south !== null && south < 0, "a southern hemisphere reading is negative");
  const west = parseCoordinate('122°05\'03.5"W');
  ok(west !== null && west < 0, "a western hemisphere reading is negative");
  const spaced = parseCoordinate("37 25 17.4 N");
  ok(
    spaced !== null && Math.abs(spaced - 37.4215) < 0.001,
    "spaces instead of symbols are read",
    String(spaced),
  );
  ok(parseCoordinate("") === null, "nothing is refused");
  ok(parseCoordinate("north") === null, "a word is refused");
}

console.log("printing a coordinate");

{
  ok(formatCoordinate(37.4215, "lat") === '37°25\'17.4"N', "a latitude");
  ok(formatCoordinate(-122.0843, "lon") === '122°05\'03.5"W', "a longitude");
}

console.log("the nudge");

{
  const point = { latitude: 37.4215, longitude: -122.0843 };
  const north = nudge(point, 100, 0);
  ok(
    Math.abs(north.latitude - point.latitude - 100 / METRES_PER_DEGREE_LATITUDE) <
      1e-9,
    "a hundred metres north is a hundred metres north",
  );
  ok(Math.abs(north.longitude - point.longitude) < 1e-9, "north does not move east");

  const east = nudge(point, 0, 100);
  const metres = (east.longitude - point.longitude) * metresPerDegreeLongitude(point.latitude);
  ok(Math.abs(metres - 100) < 0.5, "a hundred metres east is a hundred metres east", String(metres));

  // At the equator a degree of longitude is the same as a degree of
  // latitude; at the pole it is nothing.
  ok(
    Math.abs(metresPerDegreeLongitude(0) - METRES_PER_DEGREE_LATITUDE) < 1,
    "at the equator the two are the same",
  );
  ok(
    metresPerDegreeLongitude(89.9) < 250,
    "near the pole it is nearly nothing",
    String(metresPerDegreeLongitude(89.9)),
  );
}

console.log("the map");

{
  const point = { latitude: 37.4215, longitude: -122.0843 };
  const tile = latLngToTile(point, 12);
  ok(tile.x > 0 && tile.y > 0, "the tile is found");
  const centre = tileToLatLng(tile.x + 0.5, tile.y + 0.5, 12);
  ok(
    Math.abs(centre.latitude - point.latitude) < 1,
    "the tile's centre is near the point",
    String(centre.latitude),
  );
  ok(
    tileUrl(1, 2, 3) === "https://tile.openstreetmap.org/3/1/2.png",
    "the tile's address is right",
  );
  const urls = tileUrls(1, 2, 3);
  ok(urls.length > 1, "there is more than one tile server to try");
  ok(
    urls.every((url) => url.includes("/3/1/2.png")),
    "every address has the same tile in it",
  );
}

console.log("the marker");

{
  const centre = { latitude: 37.4215, longitude: -122.0843 };
  const offset = pointOffset(centre, centre, 12, 768);
  ok(
    Math.abs(offset.x - 384) < 0.001 && Math.abs(offset.y - 384) < 0.001,
    "a point at the centre is in the middle of the box",
    JSON.stringify(offset),
  );
  const east = pointOffset(
    { latitude: 37.4215, longitude: -122.0843 + 0.1 },
    centre,
    12,
    768,
  );
  ok(east.x > 384, "a point to the east is to the right");
  const north = pointOffset(
    { latitude: 37.4215 + 0.1, longitude: -122.0843 },
    centre,
    12,
    768,
  );
  ok(north.y < 384, "a point to the north is above");
}

console.log("the place search");

{
  const url = placeSearchUrl("Tokyo Station");
  ok(url.startsWith("https://photon.komoot.io/api/?"), "the geocoder is right");
  ok(url.includes("q=Tokyo+Station"), "the query is sent", url);

  // The plain array of places.
  const results = parsePlaceResults([
    { display_name: "Tokyo Station, Chiyoda, Tokyo, Japan", lat: "35.6812", lon: "139.7671" },
    { display_name: "Tokyo Station Bus Terminal", lat: "35.6813", lon: "139.7672" },
  ]);
  ok(results.length === 2, "both places are read", String(results.length));
  ok(
    results[0].latitude === 35.6812 && results[0].longitude === 139.7671,
    "the coordinates are read",
  );
  ok(results[0].name.startsWith("Tokyo Station"), "the name is read");

  // The feature collection, with the point in `geometry`.
  const features = parsePlaceResults({
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [139.7671, 35.6812] },
        properties: {
          name: "Tokyo Station",
          street: "1 Chiyoda",
          city: "Tokyo",
          country: "Japan",
        },
      },
    ],
  });
  ok(features.length === 1, "the feature collection is read");
  ok(
    features[0].latitude === 35.6812 && features[0].longitude === 139.7671,
    "the point is read out of the geometry",
    JSON.stringify(features[0]),
  );
  ok(
    features[0].name.startsWith("Tokyo Station") &&
      features[0].name.includes("Tokyo"),
    "the name is built out of the properties",
    features[0].name,
  );

  ok(parsePlaceResults([{ lat: "999", lon: "0" }]).length === 0, "a bad coordinate is dropped");
  ok(parsePlaceResults("not an array").length === 0, "rubbish is dropped");
}

if (failures > 0) {
  console.error(`\n${failures} geo check(s) failed`);
  process.exit(1);
}
console.log("\nAll geo checks passed.");
