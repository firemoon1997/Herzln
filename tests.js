/**
 * ==========================================================================
 * HERZLN - UNIT TESTS (SCORING, UNDO, PROFILES, BACKUP & RECOVERY)
 * Run with: node tests.js
 * ==========================================================================
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

// Load storage.js and logic.js into a clean sandboxed global context
const sandbox = {
  console,
  Date,
  Math,
  Number,
  String,
  Array,
  Object,
  Map,
  Set,
  JSON,
  Error
};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;

vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('./storage.js', 'utf8'), sandbox, { filename: 'storage.js' });
vm.runInContext(fs.readFileSync('./logic.js', 'utf8'), sandbox, { filename: 'logic.js' });

const { storage, logic } = sandbox.Herzln;

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test('Corrupted state recovers safely to setup screen', () => {
  const s1 = storage.sanitizeState({ screen: 'game', players: 'broken', phaseIndex: 99 });
  assert.strictEqual(s1.screen, 'setup');
  assert.strictEqual(s1.phaseIndex, 4);

  const s2 = storage.sanitizeState(null);
  assert.strictEqual(s2.screen, 'setup');
  assert.strictEqual(s2.playerCount, 4);
});

test('Scoring and Undo across all 5 phases (4 players)', () => {
  const state = storage.createDefaultState();
  const profiles = [];
  state.setupNames = ['Anna', 'Ben', 'Clara', 'Dan'];
  logic.startGame(state, profiles);

  assert.strictEqual(logic.getPotTotal(state, 4), 32);

  // Phase 0: Stiche (8 total)
  state.inputCounts = [3, 2, 2, 1];
  assert.strictEqual(logic.submitPhasePoints(state).ok, true);
  assert.deepStrictEqual(state.players.map((p) => p.score), [-3, -2, -2, -1]);

  // Phase 1: Herz (8 total)
  state.inputCounts = [0, 4, 4, 0];
  assert.strictEqual(logic.submitPhasePoints(state).ok, true);

  // Phase 2: Ober (4 total, 2 pts each)
  state.inputCounts = [1, 1, 1, 1];
  assert.strictEqual(logic.submitPhasePoints(state).ok, true);

  // Phase 3: Herz Koenig (8 pts)
  state.selectedKingIndex = 0;
  assert.strictEqual(logic.submitPhasePoints(state).ok, true);

  // Phase 4: Unter ansetzen (+15, +10, +5, +2 = +32)
  state.unterOrder = [0, 1, 2, 3];
  const res = logic.submitPhasePoints(state);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.completedCycle, 1);

  // Sum of all player scores after a full cycle must be 0
  const totalSum = state.players.reduce((a, p) => a + p.score, 0);
  assert.strictEqual(totalSum, 0);

  // Undo last phase
  assert.strictEqual(logic.undoLastPhase(state), true);
  assert.strictEqual(state.phaseIndex, 4);
  assert.strictEqual(state.roundNumber, 1);
  assert.strictEqual(state.players.reduce((a, p) => a + p.score, 0), -32);
});

test('Double archiving is prevented at the same history length', () => {
  const state = storage.createDefaultState();
  const archive = [];
  const profiles = [];
  state.setupNames = ['Anna', 'Ben', 'Clara', 'Dan'];
  logic.startGame(state, profiles);

  const r1 = logic.archiveCurrentGame(state, archive, profiles, false);
  assert.strictEqual(r1.ok, true);
  assert.strictEqual(archive.length, 1);

  const r2 = logic.archiveCurrentGame(state, archive, profiles, false);
  assert.strictEqual(r2.ok, false);
  assert.strictEqual(r2.reason, 'already_archived');
  assert.strictEqual(archive.length, 1);
});

test('In-game rename re-links player to new profile ID', () => {
  const state = storage.createDefaultState();
  const archive = [];
  const profiles = [];
  state.setupNames = ['Anna', 'Clara', 'Dan', 'Eva'];
  logic.startGame(state, profiles);

  const annaId = state.players[0].id;
  logic.renameActivePlayer(state, profiles, 0, 'Ben');
  assert.strictEqual(state.players[0].name, 'Ben');
  assert.notStrictEqual(state.players[0].id, annaId);

  logic.archiveCurrentGame(state, archive, profiles, false);
  const lb = logic.computeLeaderboard(archive, profiles);
  assert.strictEqual(lb.some((e) => e.name === 'Ben'), true);
  assert.strictEqual(lb.some((e) => e.name === 'Anna'), false);
});

test('Duplicate player name "Max" does not create phantom profile on reload', () => {
  const state = storage.createDefaultState();
  const archive = [];
  const profiles = [];
  state.setupNames = ['Max', 'Max', 'Lisa', 'Tom'];
  logic.startGame(state, profiles);

  const countBefore = profiles.length;
  logic.archiveCurrentGame(state, archive, profiles, false);
  logic.migrateLegacyData(state, archive, profiles);
  assert.strictEqual(profiles.length, countBefore);
  assert.strictEqual(profiles.some((p) => p.id.startsWith('dup_')), false);
});

test('Backup export and import round-trip preserves state and archive', () => {
  const state = storage.createDefaultState();
  const archive = [];
  const profiles = [];
  state.setupNames = ['Anna', 'Ben', 'Clara', 'Dan'];
  logic.startGame(state, profiles);
  logic.archiveCurrentGame(state, archive, profiles, false);

  const json = JSON.stringify(storage.buildBackupPayload(state, archive, profiles, 'dark'));
  const restored = storage.parseBackupPayload(json);
  assert.strictEqual(restored.archive.length, 1);
  assert.strictEqual(restored.profiles.length, 4);
  assert.strictEqual(restored.theme, 'dark');
});

console.log(`\nAll ${passed} tests completed.`);
