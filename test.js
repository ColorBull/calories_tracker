// Logic self-check: `node test.js`
const assert = require('assert');
const L = require('./app.js');

assert.strictEqual(L.calcCalories(10, 20, 5), 165);

const t = L.sanitizeTargets(null);
assert.deepStrictEqual([t.calories, t.protein, t.fat, t.carbs], [2900, 150, 75, 405]);
assert.strictEqual(L.sanitizeTargets({ calories: 'x', protein: 160 }).protein, 160);
assert.strictEqual(L.sanitizeTargets({ calories: 0 }).calories, 2900);

assert.deepStrictEqual(L.sanitizeMeals('garbage'), []);
assert.strictEqual(L.sanitizeMeals([{ date: 'bad', time: '10:00' }, { date: '2026-01-02', time: '10:00', protein: -5 }])[0].protein, 0);

const meals = L.sanitizeMeals([
  { id: 'a', date: '2026-11-28', time: '08:00', name: 'x', protein: 100, carbs: 300, fat: 50, calories: 2000 },
  { id: 'b', date: '2026-11-28', time: '13:00', name: 'y', protein: 50, carbs: 100, fat: 20, calories: 800 },
  { id: 'c', date: '2026-11-27', time: '13:00', name: 'z', protein: 10, carbs: 10, fat: 10, calories: 500 },
]);
const tot = L.totalsFor(meals, '2026-11-28');
assert.deepStrictEqual([tot.calories, tot.protein, tot.count], [2800, 150, 2]);
assert.strictEqual(L.dayStatus(meals, '2026-11-28', t), 'green'); // 2800 within ±10% of 2900, protein 150
assert.strictEqual(L.dayStatus(meals, '2026-11-27', t), 'red');
assert.strictEqual(L.dayStatus(meals, '2026-11-26', t), 'none');
assert.strictEqual(L.dayStatus(meals, '2026-11-28', { ...t, protein: 160 }), 'red'); // protein short
assert.strictEqual(L.dayStatus(meals, '2026-11-28', { ...t, protein: 160, requireProtein: false }), 'green');
assert.strictEqual(L.isGoalMet({ calories: 3300, protein: 200 }, t), false); // too far over

const backup = L.parseBackup(JSON.stringify({ targets: { protein: 160 }, meals: [{ date: '2026-01-02', time: '10:00', name: 'a', calories: 100 }] }));
assert.strictEqual(backup.targets.protein, 160);
assert.strictEqual(backup.meals.length, 1);
assert.throws(() => L.parseBackup('{bad'));
assert.throws(() => L.parseBackup('{"foo":1}'));

console.log('all tests passed');
