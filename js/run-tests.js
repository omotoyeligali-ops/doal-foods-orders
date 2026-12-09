// Command-line runner:  node js/run-tests.js
const { runAll } = require('./tests.js');
let failed = 0;
for (const tc of runAll()) {
  console.log((tc.pass ? 'PASS ' : 'FAIL ') + tc.id + ' — ' + tc.title);
  for (const c of tc.checks) { console.log('   ' + (c.pass ? '✓' : '✗') + ' ' + c.label); if (!c.pass) failed++; }
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
