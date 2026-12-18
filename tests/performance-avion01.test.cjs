const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../performance-avion01.js'), 'utf8');
const calculate = runInNewContext(source + '\nPerformanceAvion01.aircraftPerformance');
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
