const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../performance-avion01.js'), 'utf8');
const { aircraftPerformance: calculate, pressureAltitude, runwayWind } = runInNewContext(source + '\nPerformanceAvion01');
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

test('les bornes ISA restent accessibles à chaque cran d’altitude de l’atelier', () => {
  for (let altitude = 0; altitude <= 8000; altitude += 100) {
    const isa = 15 - 0.002 * altitude;
    for (const offset of [-20, 20]) {
      assert.equal(calculate({ ...input, altitude, temperature: isa + offset }).valid, true);
    }
    for (const offset of [-20.01, 20.01]) {
      assert.equal(calculate({ ...input, altitude, temperature: isa + offset }).valid, false);
    }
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
