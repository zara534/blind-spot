import test from 'node:test';
import assert from 'node:assert/strict';
import './relic-logic.js';

const {
  pickRelicSpot,
  nextRelicMoveDelay,
  isRelicVisibleToTeam,
  shouldRevealRelicEvent,
} = globalThis.RelicLogic;

test('pickRelicSpot varies locations across full arena and avoids repeating recent spots', () => {
  const bases = [
    { x: 180, y: 600 },
    { x: 180, y: 40 },
  ];
  const history = [];
  let prev = null;
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 8; i++) {
    const spot = pickRelicSpot({
      width: 360,
      height: 640,
      bases,
      prevSpot: prev,
      history,
      randFn: rng,
    });
    assert.ok(spot.x >= 24 && spot.x <= 336);
    assert.ok(spot.y >= 76 && spot.y <= 564);
    if (prev) {
      assert.ok(Math.hypot(spot.x - prev.x, spot.y - prev.y) >= 85, `Spot ${i} too close to previous`);
    }
    assert.ok(Math.hypot(spot.x - bases[0].x, spot.y - bases[0].y) >= 105);
    assert.ok(Math.hypot(spot.x - bases[1].x, spot.y - bases[1].y) >= 105);
    history.push(spot);
    prev = spot;
  }

  // Should cover broader Y range than old WH/2 +- 80 (240..400) band
  const ys = history.map((p) => p.y);
  assert.ok(Math.min(...ys) < 240 || Math.max(...ys) > 400, 'Expected crown spots outside narrow center strip');
  // Should not just bounce between 2 identical spots
  const uniqueRegions = new Set(history.map((p) => `${Math.floor(p.x / 90)},${Math.floor(p.y / 110)}`));
  assert.ok(uniqueRegions.size >= 4, `Expected >= 4 distinct regions, got ${uniqueRegions.size}`);
});

test('isRelicVisibleToTeam keeps loose and enemy-carried crown hidden outside vision and flares', () => {
  const ally = { team: 0, x: 180, y: 550 };
  const enemy = { team: 1, x: 180, y: 120 };

  // Loose crown unseen by team 0 -> hidden
  assert.equal(
    isRelicVisibleToTeam({
      relic: { x: 120, y: 200, c: null },
      team: 0,
      allies: [ally],
      flares: [],
      seesPtFn: () => false,
    }),
    false
  );

  // Loose crown seen by ally -> visible
  assert.equal(
    isRelicVisibleToTeam({
      relic: { x: 120, y: 200, c: null },
      team: 0,
      allies: [ally],
      flares: [],
      seesPtFn: (a, x, y) => a === ally && x === 120 && y === 200,
    }),
    true
  );

  // Loose crown lit by friendly flare -> visible
  assert.equal(
    isRelicVisibleToTeam({
      relic: { x: 120, y: 200, c: null },
      team: 0,
      allies: [ally],
      flares: [{ team: 0, x: 130, y: 205, r: 60 }],
      seesPtFn: () => false,
    }),
    true
  );

  // Enemy carrier unseen -> hidden; seen -> visible
  assert.equal(
    isRelicVisibleToTeam({
      relic: { x: enemy.x, y: enemy.y, c: enemy },
      team: 0,
      allies: [ally],
      visSet: new Set(),
      seesUnitFn: () => false,
    }),
    false
  );
  assert.equal(
    isRelicVisibleToTeam({
      relic: { x: enemy.x, y: enemy.y, c: enemy },
      team: 0,
      allies: [ally],
      visSet: new Set([enemy]),
    }),
    true
  );

  // Own teammate carrier -> always visible
  assert.equal(
    isRelicVisibleToTeam({
      relic: { x: ally.x, y: ally.y, c: ally },
      team: 0,
      allies: [ally],
    }),
    true
  );
});

test('shouldRevealRelicEvent never leaks relocation coordinates and hides unseen enemy events', () => {
  assert.equal(shouldRevealRelicEvent({ type: 'move', visibleToViewer: true }), false);
  assert.equal(shouldRevealRelicEvent({ type: 'pickup', actorTeam: 1, viewerTeam: 0, visibleToViewer: false }), false);
  assert.equal(shouldRevealRelicEvent({ type: 'pickup', actorTeam: 1, viewerTeam: 0, visibleToViewer: true }), true);
  assert.equal(shouldRevealRelicEvent({ type: 'pickup', actorTeam: 0, viewerTeam: 0, visibleToViewer: false }), true);
});

test('nextRelicMoveDelay returns dynamic bounded intervals', () => {
  const initD = nextRelicMoveDelay('init', () => 0.5);
  const moveD = nextRelicMoveDelay('move', () => 0.5);
  const dropD = nextRelicMoveDelay('drop', () => 0.5);
  assert.ok(initD >= 8 && initD <= 12);
  assert.ok(moveD >= 7 && moveD <= 11.5);
  assert.ok(dropD >= 6.5 && dropD <= 10);
});
