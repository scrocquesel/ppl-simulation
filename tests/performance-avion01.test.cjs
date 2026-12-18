const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../performance-avion01.js'), 'utf8');
const { aircraftPerformance: calculate, pressureAltitude, runwayWind, temperatureBounds } = runInNewContext(source + '\nPerformanceAvion01');
const input = {
  aircraft: 'AVION-01', role: 'departure', applicable: true, level: true,
  mass: 800, altitude: 0, temperature: 15, headwind: 0, surface: 'dry-hard'
};

test('les distances de roulement et de passage des 15 m restent distinctes', () => {
  const departure = calculate(input);
  assert.equal(departure.groundRoll, 190);
  assert.equal(departure.distance, 425);

  const landing = calculate({ ...input, role: 'destination', mass: 850, headwind: -6 });
  assert.equal(landing.baseRoll, 188.75);
  assert.equal(landing.windFactor, 1.3);
  assert.equal(landing.distance, 574);
});

test('les bornes de température de l’atelier suivent l’altitude-pression et les tables', () => {
  assert.equal(temperatureBounds(0).min, -5);
  assert.equal(temperatureBounds(0).max, 35);
  assert.equal(temperatureBounds(8000).min, -21);
  assert.equal(temperatureBounds(8000).max, 19);
  for (let altitude = 0; altitude <= 8000; altitude += 10) {
    const { min, max } = temperatureBounds(altitude);
    assert.equal(calculate({ ...input, altitude, temperature: min }).valid, true);
    assert.equal(calculate({ ...input, altitude, temperature: max }).valid, true);
    assert.equal(calculate({ ...input, altitude, temperature: min - 0.01 }).valid, false);
    assert.equal(calculate({ ...input, altitude, temperature: max + 0.01 }).valid, false);
  }
});

test('le QNH corrige l’altitude terrain et les valeurs hors tableau restent visibles', () => {
  assert.equal(pressureAltitude(500, 1013), 500);
  assert.equal(pressureAltitude(500, 1000), 890);
  assert.equal(pressureAltitude(200, 1024), -130);
  assert.equal(pressureAltitude(500, 0), null);
});

test('les composantes du vent suivent le sens d’utilisation de la piste', () => {
  const right = runwayWind(270, 330, 20);
  assert.equal(right.headwind, 10);
  assert.ok(Math.abs(right.crosswind - 10 * Math.sqrt(3)) < 1e-10);
  assert.equal(calculate({ ...input, headwind: right.headwind }).windFactor, 0.85);

  const pureCross = runwayWind(270, 180, 15);
  assert.equal(pureCross.headwind, 0);
  assert.equal(pureCross.crosswind, -15);
  assert.equal(calculate({ ...input, headwind: pureCross.headwind }).windFactor, 1);

  const tailwind = runwayWind(90, 330, 12);
  assert.equal(tailwind.headwind, -6);
  assert.ok(tailwind.crosswind < 0);
  assert.equal(calculate({ ...input, headwind: tailwind.headwind }).windFactor, 1.3);

  assert.equal(runwayWind(360, 0, 25).headwind, 25);
  assert.equal(runwayWind(0, 360, 25).crosswind, 0);
  assert.equal(runwayWind(270, 361, 12), null);
  assert.equal(runwayWind(270, 0, -1), null);
});
