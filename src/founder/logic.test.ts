import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAPABILITIES,
  CAPABILITY_AUTO_ADVANCE_MS,
  PIPELINE_STAGES,
  POLYHEDRON_TITLES,
  RopeNode,
  THEME_STORAGE_KEY,
  calculateScrollDepthPercent,
  computeAdaptiveParticleCount,
  computeAutoAdvanceRemainingMs,
  computeCameraFlight,
  computeCordPullState,
  computeLenisWarpFactor,
  computeNextAutoAdvanceIndex,
  computePolyhedronPulse,
  computeSpotlightTilt,
  matchCapabilityCustomImage,
  parseThemePreference,
  resolveFounderRoute,
  saveThemePreference,
  stepVerletRope,
  wrapCapabilityIndex,
} from './logic';

test('parseThemePreference returns stored theme or defaults safely when storage throws', () => {
  const goodLight = {
    getItem: (key: string) => (key === THEME_STORAGE_KEY ? 'light' : null),
  };
  assert.equal(parseThemePreference(goodLight), 'light');

  const invalidVal = {
    getItem: () => 'neon-purple',
  };
  assert.equal(parseThemePreference(invalidVal), 'dark');

  const throwingStorage = {
    getItem: () => {
      throw new Error('SecurityError');
    },
  };
  assert.equal(parseThemePreference(throwingStorage), 'dark');
  assert.equal(parseThemePreference(null, 'light'), 'light');
});

test('saveThemePreference persists safely inside try/catch', () => {
  const saved: Record<string, string> = {};
  const storage = {
    setItem: (k: string, v: string) => {
      saved[k] = v;
    },
  };
  assert.equal(saveThemePreference('light', storage), true);
  assert.equal(saved[THEME_STORAGE_KEY], 'light');

  const throwingStorage = {
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  assert.equal(saveThemePreference('dark', throwingStorage), false);
});

test('resolveFounderRoute recognizes #founder and founder sub-anchors', () => {
  assert.equal(resolveFounderRoute('#founder'), true);
  assert.equal(resolveFounderRoute('#FOUNDER'), true);
  assert.equal(resolveFounderRoute('#founder-capabilities'), true);
  assert.equal(resolveFounderRoute('#founder-contact'), true);
  assert.equal(resolveFounderRoute('#about'), false);
  assert.equal(resolveFounderRoute(''), false);
});

test('calculateScrollDepthPercent clamps accurately between 0 and 100', () => {
  assert.equal(calculateScrollDepthPercent(0, 2000, 1000), 0);
  assert.equal(calculateScrollDepthPercent(500, 2000, 1000), 50);
  assert.equal(calculateScrollDepthPercent(1000, 2000, 1000), 100);
  assert.equal(calculateScrollDepthPercent(1400, 2000, 1000), 100);
  assert.equal(calculateScrollDepthPercent(-50, 2000, 1000), 0);
  assert.equal(calculateScrollDepthPercent(100, 800, 900), 0);
});

test('wrapCapabilityIndex wraps forward and backward safely around 10 capabilities', () => {
  assert.equal(wrapCapabilityIndex(0, 10), 0);
  assert.equal(wrapCapabilityIndex(9, 10), 9);
  assert.equal(wrapCapabilityIndex(10, 10), 0);
  assert.equal(wrapCapabilityIndex(-1, 10), 9);
  assert.equal(wrapCapabilityIndex(-12, 10), 8);
});

test('computeCordPullState clamps pull distance and detects threshold activation', () => {
  assert.deepEqual(computeCordPullState(-10), { clampedPull: 0, triggered: false });
  assert.deepEqual(computeCordPullState(20), { clampedPull: 20, triggered: false });
  assert.deepEqual(computeCordPullState(34), { clampedPull: 34, triggered: true });
  assert.deepEqual(computeCordPullState(120), { clampedPull: 62, triggered: true });
});

test('computeCameraFlight zooms progressively deeper along Z and narrows FOV on scroll', () => {
  const start = computeCameraFlight(0);
  const mid = computeCameraFlight(0.5);
  const end = computeCameraFlight(1);
  assert.ok(start.z > mid.z && mid.z > end.z);
  assert.ok(start.fov > mid.fov && mid.fov > end.fov);
  assert.equal(computeCameraFlight(-1).z, start.z);
  assert.equal(computeCameraFlight(2).z, end.z);
});

test('stepVerletRope anchors top node and enforces finite node coordinates', () => {
  const nodes: RopeNode[] = Array.from({ length: 6 }, (_, i) => ({
    x: 32,
    y: 4 + i * 10,
    oldX: 32,
    oldY: 4 + i * 10,
  }));
  stepVerletRope(nodes, 32, 4, 10, 0.016, {
    endPinned: { x: 42, y: 80 },
    windX: 120,
  });
  assert.equal(nodes[0].x, 32);
  assert.equal(nodes[0].y, 4);
  assert.equal(nodes[nodes.length - 1].x, 42);
  assert.equal(nodes[nodes.length - 1].y, 80);
  nodes.forEach((n) => {
    assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y));
  });
});

test('computeAdaptiveParticleCount reduces particle count below 30 FPS and respects floor', () => {
  assert.equal(computeAdaptiveParticleCount(8000, 60), 8000);
  assert.equal(computeAdaptiveParticleCount(8000, 24), 4400);
  assert.equal(computeAdaptiveParticleCount(4400, 18), 2420);
  assert.equal(computeAdaptiveParticleCount(700, 12, 500), 500);
});

test('computeSpotlightTilt clamps tilt angles and maps spotlight percentages', () => {
  assert.deepEqual(computeSpotlightTilt(0, 0, 8), { rx: 0, ry: 0, gx: 50, gy: 50 });
  assert.deepEqual(computeSpotlightTilt(0.5, -0.5, 8), { rx: 8, ry: 8, gx: 100, gy: 0 });
  assert.deepEqual(computeSpotlightTilt(-2, 2, 8), { rx: -8, ry: -8, gx: 0, gy: 100 });
});

test('CAPABILITIES contains all 10 capabilities with complete copy and visual asset metadata', () => {
  assert.equal(CAPABILITIES.length, 10);
  CAPABILITIES.forEach((cap, idx) => {
    assert.equal(cap.index, String(idx + 1).padStart(2, '0'));
    assert.ok(cap.title.length > 0);
    assert.ok(cap.architecture.length > 0);
    assert.ok(cap.workflow.length > 0);
    if (idx < 6) {
      assert.ok(cap.imageSrc && cap.imageSrc.startsWith('./src/assets/images/example_'));
    } else {
      assert.ok(Boolean(cap.schematicKey));
    }
    assert.ok(cap.imageAlt.length > 0);
  });
});

test('computeLenisWarpFactor maps scroll velocity monotonically up to maxBoost', () => {
  assert.equal(computeLenisWarpFactor(0), 0);
  assert.equal(computeLenisWarpFactor(Number.NaN), 0);
  const slow = computeLenisWarpFactor(4);
  const fast = computeLenisWarpFactor(40);
  const extreme = computeLenisWarpFactor(-400, 1.8);
  assert.ok(slow > 0 && slow < fast);
  assert.ok(extreme <= 1.8 && extreme > fast);
});

test('computePolyhedronPulse decays cleanly to 0 across duration', () => {
  assert.equal(computePolyhedronPulse(-0.1), 0);
  assert.equal(computePolyhedronPulse(0), 1);
  const mid = computePolyhedronPulse(0.45, 1.1);
  assert.ok(mid > 0 && mid < 1);
  assert.equal(computePolyhedronPulse(1.1, 1.1), 0);
});

test('computeNextAutoAdvanceIndex respects 4s cadence and wraps 01..10 cleanly', () => {
  assert.equal(CAPABILITY_AUTO_ADVANCE_MS, 4000);
  assert.equal(computeNextAutoAdvanceIndex(0, 10, false, false), 1);
  assert.equal(computeNextAutoAdvanceIndex(9, 10, false, false), 0);
  assert.equal(computeNextAutoAdvanceIndex(4, 10, true, false), 4);
  assert.equal(computeNextAutoAdvanceIndex(4, 10, false, true), 4);
});

test('computeAutoAdvanceRemainingMs preserves partial elapsed time across hover pauses', () => {
  assert.equal(computeAutoAdvanceRemainingMs(-100, 4000), 4000);
  assert.equal(computeAutoAdvanceRemainingMs(1350, 4000), 2650);
  assert.equal(computeAutoAdvanceRemainingMs(4000, 4000), 0);
  assert.equal(computeAutoAdvanceRemainingMs(6500, 4000), 0);
});

test('PIPELINE_STAGES and POLYHEDRON_TITLES provide complete metadata for Founder console and 10 polyhedra', () => {
  assert.equal(PIPELINE_STAGES.length, 4);
  assert.equal(POLYHEDRON_TITLES.length, 10);
  PIPELINE_STAGES.forEach((stage, idx) => {
    assert.equal(stage.step, String(idx + 1).padStart(2, '0'));
    assert.ok(stage.title.length > 0 && stage.summary.length > 0 && stage.control.length > 0);
  });
  POLYHEDRON_TITLES.forEach((label) => {
    assert.ok(label.length > 0);
  });
});

test('matchCapabilityCustomImage resolves 01..10 custom images cleanly without 1/10 collision', () => {
  const files = {
    '../../examples/01.jpg': '/assets/01.jpg',
    '../../examples/2.png': '/assets/2.png',
    '../../examples/07_api_bridge.webp': '/assets/07_api_bridge.webp',
    '../../examples/10.png': '/assets/10.png',
  };
  assert.equal(matchCapabilityCustomImage(1, files), '/assets/01.jpg');
  assert.equal(matchCapabilityCustomImage(2, files), '/assets/2.png');
  assert.equal(matchCapabilityCustomImage(3, files), null);
  assert.equal(matchCapabilityCustomImage(7, files), '/assets/07_api_bridge.webp');
  assert.equal(matchCapabilityCustomImage(10, files), '/assets/10.png');
  assert.equal(matchCapabilityCustomImage(1, { '../../examples/10.png': '/assets/10.png' }), null);
});
