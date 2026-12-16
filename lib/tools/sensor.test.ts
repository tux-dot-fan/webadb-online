// The sensor simulator's parsing.
//
// The mock location is the part that has to be exactly right: the
// latitude comes first, the sign of the longitude matters, and the
// commands have to run in an order where each one can work.
//
// Run: npx tsx lib/tools/sensor.test.ts

import {
  dataInjectionCommands,
  formatLocationArgument,
  isMissingProvidersCommand,
  isValidLatitude,
  isValidLongitude,
  mockLocationCleanupCommands,
  mockLocationCommands,
  parseLastLocation,
  parseMockLocationUid,
  parseSensorList,
  parseSensorMode,
  routePointAt,
  type RoutePoint,
} from "./sensor";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

console.log("the sensor list");

{
  const output = [
    "Sensor List:",
    "0x00000001) Accelerometer | AOSP | 1.0 | 3 | 400.00Hz | min delay 2000us | 3-axis | 19.62 m/s^2 | 0.0098 (resolution) | 0.0976 (power)",
    "0x00000002) Gyroscope | AOSP | 1.0 | 4 | 400.00Hz | min delay 2000us | 3-axis | 34.91 rad/s | 0.00073 (resolution) | 0.0976 (power)",
    "0x00000003) Light sensor | AOSP | 1.0 | 15 | 5.00Hz | min delay 0us | 1-axis | 1.0 lux | 1.0 (resolution) | 0.01 (power)",
    "Current operation mode: NORMAL",
  ].join("\n");

  const sensors = parseSensorList(output);
  ok(sensors.length === 3, "every sensor is read", String(sensors.length));
  ok(sensors[0].handle === "0x00000001", "the handle is read");
  ok(sensors[0].name === "Accelerometer", "the name is read", sensors[0].name);
  ok(sensors[0].vendor === "AOSP", "the vendor is read");
  ok(sensors[0].version === "1.0", "the version is read");
  ok(sensors[0].type === "3", "the type is read");
  ok(sensors[0].maxRate === "400.00Hz", "the maximum rate is read");
  ok(sensors[0].minDelay === "min delay 2000us", "the minimum delay is read");
  ok(sensors[0].axes === "3-axis", "the axes are read");
  ok(sensors[0].maxRange === "19.62 m/s^2", "the range is read");
  ok(sensors[0].resolution.includes("resolution"), "the resolution is read");
  ok(sensors[0].power.includes("power"), "the power is read");

  // A build that does not report the power cost has one field less.
  const short = parseSensorList(
    "0x00000004) Proximity | AOSP | 1.0 | 8 | 1.00Hz | min delay 0us | 1-axis | 5.0 cm",
  );
  ok(short.length === 1, "a sensor with fewer fields is still read");
  ok(short[0].power === "", "the missing power field is empty");

  ok(parseSensorList("no sensors here").length === 0, "junk is ignored");
}

console.log("the operation mode");

{
  ok(
    parseSensorMode("Current operation mode: NORMAL") === "NORMAL",
    "the normal mode is read",
  );
  ok(
    parseSensorMode("Current operation mode: DATA_INJECTION") === "DATA_INJECTION",
    "the injection mode is read",
  );
  ok(
    parseSensorMode("Current operation mode: RESTRICTED") === "RESTRICTED",
    "the restricted mode is read",
  );
  ok(
    parseSensorMode("something else entirely") === "NORMAL",
    "a build that does not say is in the normal mode",
  );
}

console.log("the location argument");

{
  const point: RoutePoint = {
    latitude: 37.4215,
    longitude: -122.0843,
    accuracy: 5,
  };
  ok(
    formatLocationArgument(point) === "37.4215,-122.0843",
    "the latitude comes first and the longitude keeps its sign",
    formatLocationArgument(point),
  );
  ok(
    formatLocationArgument({ latitude: -33.8688, longitude: 151.2093, accuracy: 5 }) ===
      "-33.8688,151.2093",
    "a negative latitude keeps its sign",
  );
}

console.log("the mock location commands");

{
  const point: RoutePoint = { latitude: 12.9716, longitude: 77.5946, accuracy: 5 };
  const commands = mockLocationCommands("gps", point);

  ok(commands.length === 4, "there are four commands", String(commands.length));
  ok(
    commands[0].join(" ") ===
      "appops set com.android.shell android:mock_location allow",
    "the app op comes first — without it the provider cannot be added",
    commands[0].join(" "),
  );
  ok(
    commands[1].join(" ") === "cmd location providers add-test-provider gps",
    "the provider is added",
    commands[1].join(" "),
  );
  ok(
    commands[2].join(" ") ===
      "cmd location providers set-test-provider-enabled gps true",
    "the provider is enabled",
    commands[2].join(" "),
  );
  ok(
    commands[3].join(" ") ===
      "cmd location providers set-test-provider-location gps --location 12.9716,77.5946 --accuracy 5",
    "the position is set",
    commands[3].join(" "),
  );

  const cleanup = mockLocationCleanupCommands("gps");
  ok(cleanup.length === 3, "the cleanup has three commands");
  ok(
    cleanup[0].join(" ").includes("set-test-provider-enabled gps false"),
    "the provider is disabled first",
  );
  ok(
    cleanup[1].join(" ").includes("remove-test-provider gps"),
    "the provider is removed",
  );
  ok(
    cleanup[2].join(" ").includes("android:mock_location deny"),
    "the app op is taken away again",
  );
}

console.log("the app op error");

{
  const error =
    "java.lang.SecurityException: android from 10123 not allowed to perform MOCK_LOCATION";
  ok(parseMockLocationUid(error) === 10123, "the uid is taken from the error");
  ok(
    parseMockLocationUid("some other failure") === null,
    "an unrelated error has no uid",
  );
  ok(
    isMissingProvidersCommand("Unknown command: providers"),
    "an old Android without the subcommand is detected",
  );
  ok(
    !isMissingProvidersCommand("permission denied"),
    "a permission failure is not a missing command",
  );
}

console.log("reading the position back");

{
  const output =
    "    last location=Location[37.421500, -122.084300 accuracy 5.0 ...]";
  const position = parseLastLocation(output);
  ok(position !== null, "the last position is read");
  ok(
    position?.latitude === 37.4215 && position?.longitude === -122.0843,
    "the coordinates are the ones the provider set",
    JSON.stringify(position),
  );
  ok(parseLastLocation("nothing here") === null, "no position is null");
}

console.log("the injection mode");

{
  const commands = dataInjectionCommands("com.example.test");
  ok(
    commands[0].join(" ") === "dumpsys sensorservice data_injection com.example.test",
    "the mode names the package that may inject",
    commands[0].join(" "),
  );
  ok(
    commands[1].join(" ") === "dumpsys sensorservice enable",
    "the service goes back to normal",
  );
}

console.log("the coordinates");

{
  ok(isValidLatitude(37.4215), "a latitude is valid");
  ok(isValidLatitude(90), "the pole is valid");
  ok(!isValidLatitude(91), "a latitude past the pole is not");
  ok(!isValidLatitude(Number.NaN), "a broken latitude is not");
  ok(isValidLongitude(-122.0843), "a longitude is valid");
  ok(isValidLongitude(180), "the antimeridian is valid");
  ok(!isValidLongitude(-180.5), "a longitude past the antimeridian is not");
}

console.log("the route");

{
  const points: RoutePoint[] = [
    { latitude: 1, longitude: 1, accuracy: 5 },
    { latitude: 2, longitude: 2, accuracy: 5 },
    { latitude: 3, longitude: 3, accuracy: 5 },
  ];
  ok(routePointAt(points, 0)?.latitude === 1, "the first point");
  ok(routePointAt(points, 2)?.latitude === 3, "the third point");
  ok(routePointAt(points, 3)?.latitude === 1, "the route wraps around");
  ok(routePointAt(points, -1)?.latitude === 3, "a negative index wraps backwards");
  ok(routePointAt([], 0) === null, "an empty route has no point");
}

if (failures > 0) {
  console.error(`\n${failures} sensor check(s) failed`);
  process.exit(1);
}
console.log("\nAll sensor checks passed.");
