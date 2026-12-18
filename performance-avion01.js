"use strict";

// Tables et calcul DR400/120 partagés par le dossier et l’atelier PPL.
const PerformanceAvion01 = (() => {
  const CONFIGURATION_AVION01 = Object.freeze({
    propeller: "Sensenich 72CKS6-0-56"
  });
  const TABLES_AVION01 = {
    departure: {
      configuration: "Volets 1er cran, plein gaz",
      total: { 700: [[285, 315, 345], [375, 415, 460], [500, 560, 620]], 900: [[480, 535, 590], [645, 720, 800], [890, 1e3, 1125]] },
      roll: { 700: [[130, 145, 165], [175, 195, 220], [235, 265, 300]], 900: [[225, 235, 285], [305, 345, 390], [425, 475, 535]] },
      wind: [1, 0.85, 0.65, 0.55]
    },
    landing: {
      configuration: "Volets 2e cran, gaz réduits",
      total: { 700: [[365, 385, 400], [395, 420, 440], [430, 460, 485]], 900: [[435, 460, 485], [475, 505, 535], [525, 555, 590]] },
      roll: { 700: [[145, 155, 165], [160, 175, 185], [180, 195, 210]], 900: [[185, 200, 210], [205, 225, 240], [235, 250, 270]] },
      wind: [1, 0.78, 0.63, 0.52]
    }
  };
  const lerp = (a, b, k) => a + (b - a) * k;
  const isaTemperature = (altitude) => 15 - 2e-3 * altitude;
  const temperatureBounds = (altitude) => {
    const isa = isaTemperature(altitude);
    return { min: isa - 20, max: isa + 20 };
  };
  function bracket(value, grid) {
    const i = Math.min(grid.length - 2, Math.max(0, grid.findIndex((x) => x >= value) - 1));
    return { i, k: (value - grid[i]) / (grid[i + 1] - grid[i]), bounds: [grid[i], grid[i + 1]] };
  }

  function pressureAltitude(elevation, qnh) {
    return Number.isFinite(elevation) && Number.isFinite(qnh) && qnh > 0
      ? elevation + (1013 - qnh) * 30
      : null;
  }

  function runwayWind(runwayHeading, windFrom, speed) {
    const validHeading = (heading) => Number.isFinite(heading) && heading >= 0 && heading <= 360;
    if (!validHeading(runwayHeading) || !validHeading(windFrom) || !Number.isFinite(speed) || speed < 0) return null;

    const angle = ((windFrom - runwayHeading + 540) % 360 - 180) * Math.PI / 180;
    // Keep exact wind correction thresholds stable despite trigonometric roundoff.
    const component = (ratio) => Math.abs(ratio) < Number.EPSILON ? 0 : speed * Number(ratio.toPrecision(15));
    return { headwind: component(Math.cos(angle)), crosswind: component(Math.sin(angle)) };
  }
  function aircraftPerformance({ aircraft, role, mass, altitude, temperature, headwind, surface, applicable, level }) {
    const errors = [];
    if (aircraft !== "AVION-01") errors.push("Ces tables sont réservées à AVION-01.");
    if (!["departure", "destination", "diversion"].includes(role)) errors.push("Phase inconnue.");
    if (applicable !== true) errors.push("Confirmer l’hélice -56 et la configuration du manuel.");
    if (level !== true) errors.push("Confirmer une piste plane ; aucune correction de pente disponible.");
    if (!Number.isFinite(mass)) errors.push("Masse non disponible : compléter Essence et relier le bilan au centrage ; si le lien est déjà actif, vérifier les phases carburant et les saisies de chargement.");
    else if (mass < 700 || mass > 900) errors.push(`Masse hors tableau : ${mass.toFixed(1)} kg ; plage 700 à 900 kg, sans extrapolation.`);
    if (!Number.isFinite(altitude) || altitude < 0 || altitude > 8e3) errors.push("Altitude-pression hors tableau : 0 à 8000 ft.");
    const isa = Number.isFinite(altitude) ? isaTemperature(altitude) : null;
    const rawDelta = Number.isFinite(temperature) && isa !== null ? temperature - isa : null;
    // Keep exact table boundaries reachable despite subtraction roundoff.
    const epsilon = 1e-12;
    if (rawDelta === null || rawDelta < -20 - epsilon || rawDelta > 20 + epsilon) errors.push("Température hors tableau : ISA−20 à ISA+20 °C.");
    if (!Number.isFinite(headwind) || headwind < -10 || headwind > 30) errors.push("Composante longitudinale requise : −10 à +30 kt (domaine logiciel, pas une limite avion).");
    if (!["dry-hard", "dry-grass"].includes(surface)) errors.push("Surface non couverte : uniquement dur sec ou herbe sèche.");
    if (errors.length) return { valid: false, errors };
    const delta = Math.max(-20, Math.min(20, rawDelta));
    const table = TABLES_AVION01[role === "departure" ? "departure" : "landing"];
    const a = bracket(altitude, [0, 4e3, 8e3]), t = bracket(delta, [-20, 0, 20]), m = (mass - 700) / 200;
    const interpolate = (grid) => {
      const atMass = (weight) => lerp(lerp(grid[weight][a.i][t.i], grid[weight][a.i][t.i + 1], t.k), lerp(grid[weight][a.i + 1][t.i], grid[weight][a.i + 1][t.i + 1], t.k), a.k);
      return lerp(atMass(700), atMass(900), m);
    };
    const windFactor = headwind >= 0 ? table.wind[Math.floor(headwind / 10)] : 1 + 0.1 * Math.ceil(-headwind / 2);
    const surfaceFactor = surface === "dry-grass" ? 1.15 : 1;
    const base = interpolate(table.total), roll = interpolate(table.roll);
    const distance = Math.ceil(base * windFactor * surfaceFactor);
    const reference = `DR400/120 · ${CONFIGURATION_AVION01.propeller}`;
    const trace = `Masse ${mass.toFixed(2)} kg ; Zp ${altitude.toFixed(1)} ft ; OAT ${temperature} °C ; ISA ${isa.toFixed(1)} °C ; écart ${delta.toFixed(1)} °C. Interpolation linéaire masse / altitude / écart ISA (hypothèse de l’outil à valider). Distance totale sans vent ${base.toFixed(2)} m × vent ${windFactor.toFixed(2)} × surface ${surfaceFactor.toFixed(2)} = ${distance} m (arrondi supérieur). Vent face : palier inférieur 0/10/20/30 kt ; arrière : +10 % additifs par tranche de 2 kt arrondie au-dessus. Piste plane, sèche. Coefficient de sécurité NON inclus.`;
    return {
      valid: true,
      errors: [],
      distance,
      groundRoll: Math.ceil(roll * windFactor * surfaceFactor),
      base,
      baseRoll: roll,
      windFactor,
      surfaceFactor,
      isa,
      delta,
      altitudeBounds: a.bounds,
      deltaBounds: t.bounds,
      reference,
      trace,
      configuration: table.configuration
    };
  }

  return { CONFIGURATION_AVION01, TABLES_AVION01, aircraftPerformance, pressureAltitude, runwayWind, temperatureBounds };
})();
