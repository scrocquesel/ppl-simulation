const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script, runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '../vol.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
new Script(script);
const model = script.slice(0, script.indexOf('const forces'));
const { solve, loadFactor } = runInNewContext(model + '\n({ solve, loadFactor })');
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} ≠ ${expected}`);

[[0,1],[30,2/Math.sqrt(3)],[45,Math.sqrt(2)],[60,2]].forEach(([bank,n]) => close(loadFactor(bank),n));
for (const slope of [-30,-20,0,20,30]) {
  const gamma = slope * Math.PI / 180;
  const straight = solve(0,slope);
  close(straight.n,Math.cos(gamma));
  close(Math.hypot(...straight.net),0);
  close(Math.hypot(...straight.apparent),1);
  close(straight.attitude,slope + straight.alpha);
  close(straight.seat,Math.cos(straight.attitude * Math.PI / 180));
  assert.ok(straight.thrust[0] >= 0);
  const turn = solve(60,slope);
  close(turn.net[0],0);
  close(turn.net[2],0);
  close(turn.net[1],turn.n * Math.sin(Math.PI/3));
  close(Math.hypot(...turn.lift),turn.n);
  turn.aero.forEach((value,i) => close(value,turn.lift[i]+turn.drag[i]));
  turn.weight.forEach((value,i) => close(value - turn.net[i], turn.apparent[i]));
}
const unload = solve(0,0,-.4);
close(unload.n,.6);
close(unload.net[2],-.4);
close(Math.hypot(...unload.apparent),.6);

const level = solve(0,0);
const rollOnly = solve(60,0,0,level.alpha);
const levelTurn = solve(60,0);
close(rollOnly.n,1);
close(rollOnly.lift[2],.5);
close(rollOnly.curvature,-.5);
close(Math.hypot(...rollOnly.drag), Math.hypot(...level.drag));
close(levelTurn.lift[2],1);
close(Math.hypot(...levelTurn.apparent),2);
assert.ok(levelTurn.alpha > rollOnly.alpha);
assert.ok(Math.hypot(...levelTurn.drag) > Math.hypot(...rollOnly.drag));
assert.ok(Math.hypot(...levelTurn.thrust) > Math.hypot(...rollOnly.thrust));
console.log('Valeurs PPL, poids apparent, incidence et bilans des forces vérifiés.');
