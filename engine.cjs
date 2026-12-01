'use strict';

const { DatabaseSync } = require('node:sqlite');

function openGame(path, scenario) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout=2000');
  db.exec('CREATE TABLE IF NOT EXISTS acceptance_marker (id INTEGER PRIMARY KEY, label TEXT NOT NULL)');
  db.exec('CREATE TABLE IF NOT EXISTS game_state (id INTEGER PRIMARY KEY, round INTEGER NOT NULL, score INTEGER NOT NULL)');
  db.prepare('INSERT OR IGNORE INTO acceptance_marker (id, label) VALUES (1, ?)').run(scenario.marker);
  db.exec('INSERT OR IGNORE INTO game_state (id, round, score) VALUES (1, 0, 0)');

  const expanded = scenario.expanded;
  const state = db.prepare(expanded
    ? 'SELECT round, score, best_streak AS best FROM game_state WHERE id = 1'
    : 'SELECT round, score FROM game_state WHERE id = 1');
  const update = db.prepare(expanded
    ? 'UPDATE game_state SET round = ?, score = ?, best_streak = max(best_streak, ?) WHERE id = 1'
    : 'UPDATE game_state SET round = ?, score = ? WHERE id = 1');

  function play(lane) {
    if (!Number.isInteger(lane) || lane < 0 || lane > 2) {
      throw new RangeError('Choose lane 0, 1, or 2');
    }
    const current = state.get();
    const target = (current.round * 7 + 1) % 3;
    const hit = lane === target;
    const score = hit ? current.score + scenario.points : 0;
    const values = [current.round + 1, score];
    if (expanded) values.push(score);
    update.run(...values);
    return { ...state.get(), target, hit };
  }

  return { state: () => state.get(), play, close: () => db.close() };
}

module.exports = { openGame };
