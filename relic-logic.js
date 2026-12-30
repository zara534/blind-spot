(function (root) {
  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function pickRelicSpot(opts) {
    const o = opts || {};
    const width = o.width || 360;
    const height = o.height || 640;
    const bases = Array.isArray(o.bases) ? o.bases : [
      { x: width / 2, y: height - 40 },
      { x: width / 2, y: 40 },
    ];
    const prevSpot = o.prevSpot || null;
    const history = Array.isArray(o.history) ? o.history.slice() : [];
    if (prevSpot && !history.some((h) => dist(h.x, h.y, prevSpot.x, prevSpot.y) < 4)) {
      history.push(prevSpot);
    }
    const snapFn = typeof o.snapFn === 'function' ? o.snapFn : (x, y) => ({ x, y });
    const hasWallNear = typeof o.hasWallNear === 'function' ? o.hasWallNear : () => false;
    const randFn = typeof o.randFn === 'function' ? o.randFn : Math.random;
    const samples = o.samples || 96;

    const minX = 34;
    const maxX = Math.max(minX + 10, width - 34);
    const minY = Math.min(108, height * 0.2);
    const maxY = Math.max(minY + 20, height - minY);

    let bestStrict = null;
    let bestStrictScore = -Infinity;
    let bestFallback = null;
    let bestFallbackScore = -Infinity;

    for (let n = 0; n < samples; n++) {
      const rx = minX + randFn() * (maxX - minX);
      const ry = minY + randFn() * (maxY - minY);
      const p = snapFn(rx, ry);
      if (!p) continue;

      // Avoid samples that had to jump deeply out of thick solid geometry
      if (dist(p.x, p.y, rx, ry) > 16) continue;
      if (p.x < 24 || p.x > width - 24 || p.y < 76 || p.y > height - 76) continue;

      const d0 = bases[0] ? dist(p.x, p.y, bases[0].x, bases[0].y) : 200;
      const d1 = bases[1] ? dist(p.x, p.y, bases[1].x, bases[1].y) : 200;
      const minBaseDist = Math.min(d0, d1);
      const baseImbalance = Math.abs(d0 - d1);

      let minHistDist = Infinity;
      for (let i = 0; i < history.length; i++) {
        const hd = dist(p.x, p.y, history[i].x, history[i].y);
        if (hd < minHistDist) minHistDist = hd;
      }

      let sc = randFn() * 95;
      if (hasWallNear(p.x, p.y)) sc += 16;

      // Prefer spots away from recent placements without deterministically locking to corners
      if (minHistDist < Infinity) {
        sc += Math.min(115, minHistDist * 0.65);
        if (minHistDist < 80) sc -= 280;
        else if (minHistDist < 110) sc -= 90;
      }
      if (prevSpot && dist(p.x, p.y, prevSpot.x, prevSpot.y) < 105) {
        sc -= 180;
      }

      // Keep clear of spawn zones and overly one-sided spots
      if (minBaseDist < 105) sc -= 320;
      if (baseImbalance > 240) sc -= 120;

      if (sc > bestFallbackScore) {
        bestFallbackScore = sc;
        bestFallback = p;
      }

      const okBase = minBaseDist >= 105 && baseImbalance <= 250;
      const okHist = !prevSpot || dist(p.x, p.y, prevSpot.x, prevSpot.y) >= 85;
      if (okBase && okHist && sc > bestStrictScore) {
        bestStrictScore = sc;
        bestStrict = p;
      }
    }

    if (bestStrict) return bestStrict;
    if (bestFallback) return bestFallback;
    return snapFn(width / 2, height / 2) || { x: width / 2, y: height / 2 };
  }

  function nextRelicMoveDelay(kind, randFn) {
    const r = typeof randFn === 'function' ? randFn : Math.random;
    if (kind === 'init') return 8 + r() * 3.5;
    if (kind === 'drop') return 6.5 + r() * 3;
    return 7 + r() * 4;
  }

  function isRelicVisibleToTeam(opts) {
    const o = opts || {};
    const relic = o.relic;
    if (!relic) return false;
    const team = o.team | 0;
    const allies = Array.isArray(o.allies) ? o.allies : [];
    const flares = Array.isArray(o.flares) ? o.flares : [];
    const seesPtFn = typeof o.seesPtFn === 'function' ? o.seesPtFn : () => false;
    const seesUnitFn = typeof o.seesUnitFn === 'function' ? o.seesUnitFn : () => false;
    const visSet = o.visSet || null;

    if (relic.c) {
      if (relic.c.team === team) return true;
      if (visSet && typeof visSet.has === 'function' && visSet.has(relic.c)) return true;
      return allies.some((a) => seesUnitFn(a, relic.c));
    }

    if (allies.some((a) => seesPtFn(a, relic.x, relic.y))) return true;
    for (let i = 0; i < flares.length; i++) {
      const f = flares[i];
      if (f && f.team === team && dist(relic.x, relic.y, f.x, f.y) < f.r) return true;
    }
    return false;
  }

  function shouldRevealRelicEvent(opts) {
    const o = opts || {};
    const type = o.type;
    if (type === 'move') return false;
    if (o.actorTeam !== undefined && o.actorTeam === o.viewerTeam) return true;
    return Boolean(o.visibleToViewer);
  }

  const api = {
    pickRelicSpot,
    nextRelicMoveDelay,
    isRelicVisibleToTeam,
    shouldRevealRelicEvent,
  };

  root.RelicLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
