import { describe, expect, it } from 'vitest';
import {
  DECK_SIZE,
  EFFECTS,
  HERO_ACE_SPADES_INDEX,
  HERO_JOKER_INDEX,
  HERO_QUEEN_INDEX,
  HERO_SPADE6_INDEX,
  TOTAL_SHOWREEL_DURATION,
  type CardPose,
  type FrameState,
} from '../types/poker';
import { evaluateAct } from './acts';
import {
  blendFrameStates,
  evaluateShowreel,
  getActSoundCues,
  getActTimeRange,
  getShowreelSoundCues,
} from './timeline';
import { CardAudioEngine } from '../audio/cardAudio';

function assertFinitePose(pose: CardPose): void {
  for (const v of pose.pos) expect(Number.isFinite(v)).toBe(true);
  for (const v of pose.rot) expect(Number.isFinite(v)).toBe(true);
  expect(Number.isFinite(pose.scale)).toBe(true);
  expect(pose.scale).toBeGreaterThan(0);
  expect(Number.isFinite(pose.bendX)).toBe(true);
  expect(Number.isFinite(pose.bendY)).toBe(true);
  expect(Number.isFinite(pose.curl)).toBe(true);
  expect(pose.curl).toBeGreaterThanOrEqual(0);
  expect(pose.curl).toBeLessThanOrEqual(1);
  expect(Number.isFinite(pose.curlAngle)).toBe(true);
  expect(Number.isFinite(pose.curlRadius)).toBe(true);
}

function assertValidFrame(frame: FrameState): void {
  expect(frame.poses).toHaveLength(DECK_SIZE);
  for (const pose of frame.poses) {
    assertFinitePose(pose);
  }
  for (const v of frame.camera.pos) expect(Number.isFinite(v)).toBe(true);
  for (const v of frame.camera.target) expect(Number.isFinite(v)).toBe(true);
  expect(Number.isFinite(frame.camera.fov)).toBe(true);
  expect(frame.camera.fov).toBeGreaterThan(10);
  expect(frame.camera.dofStrength).toBeGreaterThanOrEqual(0);
  expect(frame.camera.dofStrength).toBeLessThanOrEqual(1);
}

describe('poker choreography acts', () => {
  it('evaluates all 8 acts cleanly across sampled timestamps with 54 finite poses', () => {
    for (const effect of EFFECTS) {
      const steps = 16;
      for (let s = 0; s <= steps; s++) {
        const t = (s / steps) * effect.duration;
        const frame = evaluateAct(effect.id, t);
        assertValidFrame(frame);
      }
      // Clamps out-of-bounds times safely
      assertValidFrame(evaluateAct(effect.id, -1));
      assertValidFrame(evaluateAct(effect.id, effect.duration + 5));
    }
  });

  it('three-row-gather collapses 3 arched rows into one centered face-down deck', () => {
    const start = evaluateAct('three-row-gather', 0.2);
    const xs = start.poses.map((p) => p.pos[0]);
    const zs = start.poses.map((p) => p.pos[2]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(7.5);
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(3.0);

    const end = evaluateAct('three-row-gather', 4.0);
    for (const p of end.poses) {
      expect(Math.abs(p.pos[0])).toBeLessThan(0.04);
      expect(Math.abs(p.pos[2])).toBeLessThan(0.04);
      expect(Math.abs(p.rot[2] - Math.PI)).toBeLessThan(0.01);
    }
  });

  it('ribbon-wave flips cards from face-down to face-up at midpoint and back face-down at end', () => {
    const spreadDown = evaluateAct('ribbon-wave', 2.0);
    for (const p of spreadDown.poses) {
      expect(Math.abs(p.rot[2] - Math.PI)).toBeLessThan(0.15);
    }
    expect(Math.max(...spreadDown.poses.map((p) => p.pos[0]))).toBeGreaterThan(4.0);

    const midWave = evaluateAct('ribbon-wave', 4.0);
    const maxLift = Math.max(...midWave.poses.map((p) => p.pos[1]));
    expect(maxLift).toBeGreaterThan(0.4);

    const faceUpPause = evaluateAct('ribbon-wave', 5.8);
    for (const p of faceUpPause.poses) {
      expect(Math.abs(p.rot[2])).toBeLessThan(0.15);
    }

    const end = evaluateAct('ribbon-wave', 10.5);
    for (const p of end.poses) {
      expect(Math.abs(p.rot[2] - Math.PI)).toBeLessThan(0.01);
      expect(Math.abs(p.pos[0])).toBeLessThan(0.04);
    }
  });

  it('riffle-bridge splits left/right, bends during riffle and convex bridge, and ends squared', () => {
    const split = evaluateAct('riffle-bridge', 1.2);
    const leftCards = split.poses.filter((p) => p.pos[0] < -0.5);
    const rightCards = split.poses.filter((p) => p.pos[0] > 0.5);
    expect(leftCards.length).toBe(DECK_SIZE / 2);
    expect(rightCards.length).toBe(DECK_SIZE / 2);

    const riffleCock = evaluateAct('riffle-bridge', 1.55);
    const maxRiffleBend = Math.max(...riffleCock.poses.map((p) => Math.abs(p.bendY)));
    expect(maxRiffleBend).toBeGreaterThan(0.05);
    expect(riffleCock.poses[0].bendY).toBeLessThan(-0.05);

    const bridgePeak = evaluateAct('riffle-bridge', 5.15);
    const maxBridgeBend = Math.max(...bridgePeak.poses.map((p) => Math.abs(p.bendY)));
    expect(maxBridgeBend).toBeGreaterThan(0.5);
    expect(bridgePeak.poses[0].bendY).toBeGreaterThan(0.5);

    const end = evaluateAct('riffle-bridge', 7.0);
    for (const p of end.poses) {
      expect(Math.abs(p.pos[0])).toBeLessThan(0.04);
      expect(Math.abs(p.bendY)).toBeLessThan(0.01);
    }
  });

  it('corner-peel curls hero card > 0.4, flips from Math.PI to 0, and activates bokeh DOF', () => {
    const prePeel = evaluateAct('corner-peel', 2.0);
    expect(prePeel.poses[HERO_QUEEN_INDEX].rot[2]).toBeCloseTo(Math.PI, 2);
    expect(prePeel.camera.dofStrength).toBeGreaterThan(0.5);
    expect(prePeel.camera.heroIndex).toBe(HERO_QUEEN_INDEX);

    const peeling = evaluateAct('corner-peel', 4.65);
    expect(peeling.poses[HERO_QUEEN_INDEX].curl).toBeGreaterThan(0.4);
    expect(peeling.camera.dofStrength).toBeGreaterThan(0.5);

    const revealed = evaluateAct('corner-peel', 6.5);
    expect(Math.abs(revealed.poses[HERO_QUEEN_INDEX].rot[2])).toBeLessThan(0.05);
    expect(revealed.poses[HERO_QUEEN_INDEX].curl).toBeCloseTo(0, 2);
    expect(revealed.camera.dofStrength).toBeGreaterThan(0.5);
    expect(revealed.camera.heroIndex).toBe(HERO_QUEEN_INDEX);

    // Interactive manual curl and custom hero selection
    const manual = evaluateAct('corner-peel', 3.2, {
      selectedCardIndex: 12,
      manualCurl: 0.77,
    });
    expect(manual.camera.heroIndex).toBe(12);
    expect(manual.poses[12].curl).toBeCloseTo(0.77, 3);
  });

  it('thumb-fan fans cards across > 2.5 rad face-up with 6♠ on top and closes cleanly', () => {
    const fanned = evaluateAct('thumb-fan', 3.0);
    const yaws = fanned.poses.map((p) => p.rot[1]);
    const span = Math.max(...yaws) - Math.min(...yaws);
    expect(span).toBeGreaterThan(2.5);
    for (const p of fanned.poses) {
      expect(Math.abs(p.rot[2])).toBeLessThan(0.01);
    }
    const maxY = Math.max(...fanned.poses.map((p) => p.pos[1]));
    expect(fanned.poses[HERO_SPADE6_INDEX].pos[1]).toBeCloseTo(maxY, 4);

    const end = evaluateAct('thumb-fan', 6.5);
    for (const p of end.poses) {
      expect(Math.abs(p.rot[2] - Math.PI)).toBeLessThan(0.01);
      expect(Math.abs(p.pos[0])).toBeLessThan(0.04);
    }
  });

  it('card-spring arcs cards through the air flipping face-up onto left stack', () => {
    const midFlight = evaluateAct('card-spring', 2.4);
    const airborne = midFlight.poses.filter((p) => p.pos[1] > 1.2);
    expect(airborne.length).toBeGreaterThan(3);

    const landedLeft = evaluateAct('card-spring', 4.8);
    for (const p of landedLeft.poses) {
      expect(p.pos[0]).toBeLessThan(-1.9);
      expect(Math.abs(p.rot[2])).toBeLessThan(0.01);
    }

    const end = evaluateAct('card-spring', 6.5);
    for (const p of end.poses) {
      expect(Math.abs(p.pos[0])).toBeLessThan(0.04);
      expect(Math.abs(p.rot[2] - Math.PI)).toBeLessThan(0.01);
    }
  });

  it('four-seat-deal deals cards to all 4 seats, flips them face-up at midpoint, and sweeps back', () => {
    const reveal = evaluateAct('four-seat-deal', 4.9);
    const south = reveal.poses.filter((p) => p.pos[2] > 1.8);
    const north = reveal.poses.filter((p) => p.pos[2] < -1.5);
    const west = reveal.poses.filter((p) => p.pos[0] < -2.5);
    const east = reveal.poses.filter((p) => p.pos[0] > 2.5);

    expect(south.length).toBe(6);
    expect(north.length).toBe(6);
    expect(west.length).toBe(6);
    expect(east.length).toBe(6);

    for (const p of [...south, ...north, ...west, ...east]) {
      expect(Math.abs(p.rot[2])).toBeLessThan(0.01);
    }

    // Center 30-card stock remains face-down
    const stock = reveal.poses.filter(
      (p) => Math.abs(p.pos[0]) < 0.2 && Math.abs(p.pos[2]) < 0.2,
    );
    expect(stock.length).toBe(30);
    for (const p of stock) {
      expect(Math.abs(p.rot[2] - Math.PI)).toBeLessThan(0.01);
    }

    const end = evaluateAct('four-seat-deal', 8.5);
    for (const p of end.poses) {
      expect(Math.abs(p.pos[0])).toBeLessThan(0.04);
      expect(Math.abs(p.pos[2])).toBeLessThan(0.04);
      expect(Math.abs(p.rot[2] - Math.PI)).toBeLessThan(0.01);
    }
  });

  it('grand-finale activates bokeh DOF on HERO_JOKER_INDEX and flips it face-up', () => {
    const finale = evaluateAct('grand-finale', 4.5);
    expect(finale.camera.dofStrength).toBeGreaterThan(0.5);
    expect(finale.camera.heroIndex).toBe(HERO_JOKER_INDEX);
    expect(Math.abs(finale.poses[HERO_JOKER_INDEX].rot[2])).toBeLessThan(0.05);
    expect(finale.poses[HERO_JOKER_INDEX].pos[1]).toBeGreaterThan(1.5);
  });

  it('produces realistic tiered randomness: tight decks stay crisp while dealt felt hands scatter naturally', () => {
    const squared = evaluateAct('three-row-gather', 4.0, { seed: 42 });
    const maxSquaredOffset = Math.max(...squared.poses.map((p) => Math.hypot(p.pos[0], p.pos[2])));
    expect(maxSquaredOffset).toBeLessThan(0.012);

    const dealA = evaluateAct('four-seat-deal', 4.9, { seed: 101 });
    const dealB = evaluateAct('four-seat-deal', 4.9, { seed: 909 });
    assertValidFrame(dealA);
    assertValidFrame(dealB);
    let dealDiff = 0;
    for (let i = 30; i < DECK_SIZE; i++) {
      dealDiff += Math.abs(dealA.poses[i].pos[0] - dealB.poses[i].pos[0]);
    }
    expect(dealDiff).toBeGreaterThan(0.3);
  });

  it('charlier-sybil executes coherent packet cuts and 4-packet Sybil display then squares', () => {
    const charlierMid = evaluateAct('charlier-sybil', 1.1);
    const rightHalf = charlierMid.poses.filter((p) => p.pos[0] > 0.3);
    const leftHalf = charlierMid.poses.filter((p) => p.pos[0] < -0.2);
    expect(rightHalf.length).toBe(27);
    expect(leftHalf.length).toBe(27);

    const sybilHold = evaluateAct('charlier-sybil', 4.5);
    const highPacket = sybilHold.poses.filter((p) => p.pos[1] > 1.5);
    expect(highPacket.length).toBe(14);

    const end = evaluateAct('charlier-sybil', 7.2);
    for (const p of end.poses) {
      expect(Math.abs(p.pos[0])).toBeLessThan(0.015);
      expect(Math.abs(p.rot[2] - Math.PI)).toBeLessThan(0.01);
    }
  });

  it('spin-snap-change top-shots A♠ then instantaneously morphs to Q♥ in DOF', () => {
    const beforeSnap = evaluateAct('spin-snap-change', 2.0);
    expect(beforeSnap.camera.heroIndex).toBe(HERO_ACE_SPADES_INDEX);
    expect(beforeSnap.camera.dofStrength).toBeGreaterThan(0.5);
    expect(beforeSnap.poses[HERO_ACE_SPADES_INDEX].pos[1]).toBeGreaterThan(1.8);

    const afterSnap = evaluateAct('spin-snap-change', 4.8);
    expect(afterSnap.camera.heroIndex).toBe(HERO_QUEEN_INDEX);
    expect(afterSnap.camera.dofStrength).toBeGreaterThan(0.5);
    expect(afterSnap.poses[HERO_QUEEN_INDEX].pos[1]).toBeGreaterThan(1.8);
    expect(afterSnap.poses[HERO_ACE_SPADES_INDEX].pos[1]).toBeLessThan(0.7);
  });

  it('texas-holdem deals hole cards, burns 3 cards, flips 5 community cards, and scoops back', () => {
    const showdown = evaluateAct('texas-holdem', 7.2);
    const board = [48, 47, 46, 44, 42].map((idx) => showdown.poses[idx]);
    for (const c of board) {
      expect(Math.abs(c.rot[2])).toBeLessThan(0.01);
      expect(Math.abs(c.pos[2] - -0.22)).toBeLessThan(0.05);
    }
    const burns = [49, 45, 43].map((idx) => showdown.poses[idx]);
    for (const b of burns) {
      expect(Math.abs(b.rot[2] - Math.PI)).toBeLessThan(0.01);
      expect(b.pos[0]).toBeLessThan(-1.2);
    }
    const holes = [53, 52, 51, 50].map((idx) => showdown.poses[idx]);
    for (const h of holes) {
      expect(Math.abs(h.rot[2])).toBeLessThan(0.01);
    }
  });

  it('table-spiral spreads all 54 cards into a 360° ring, flips face-up, and gathers', () => {
    const openRing = evaluateAct('table-spiral', 4.5);
    for (const p of openRing.poses) {
      const r = Math.hypot(p.pos[0], p.pos[2]);
      expect(r).toBeGreaterThan(1.9);
      expect(r).toBeLessThan(2.4);
      expect(Math.abs(p.rot[2])).toBeLessThan(0.12);
    }
    const end = evaluateAct('table-spiral', 8.0);
    for (const p of end.poses) {
      expect(Math.abs(p.pos[0])).toBeLessThan(0.015);
      expect(Math.abs(p.rot[2] - Math.PI)).toBeLessThan(0.01);
    }
  });

  it('keeps every card corner strictly above the tabletop (no floor clipping) across all 12 acts', () => {
    for (const effect of EFFECTS) {
      const steps = 20;
      for (let s = 0; s <= steps; s++) {
        const t = (s / steps) * effect.duration;
        const frame = evaluateAct(effect.id, t);
        for (const p of frame.poses) {
          const halfSpanY =
            0.5 * Math.abs(Math.sin(p.rot[2])) * Math.abs(Math.cos(p.rot[0])) +
            0.7 * Math.abs(Math.sin(p.rot[0]));
          expect(p.pos[1] - halfSpanY).toBeGreaterThan(-0.04);
        }
      }
    }
  });

  it('enforces physical domino wave propagation and flip-direction invariants', () => {
    // Ribbon Wave: forward Left->Right (card 0 flips before card 26 before card 53)
    const ribbonFwd = evaluateAct('ribbon-wave', 4.15);
    expect(ribbonFwd.poses[0].rot[2]).toBeLessThan(ribbonFwd.poses[26].rot[2]);
    expect(ribbonFwd.poses[26].rot[2]).toBeLessThan(ribbonFwd.poses[53].rot[2]);
    // Ribbon Wave: reverse Right->Left (card 53 flips face-down before card 26 before card 0)
    const ribbonRev = evaluateAct('ribbon-wave', 7.45);
    expect(ribbonRev.poses[53].rot[2]).toBeGreaterThan(ribbonRev.poses[26].rot[2]);
    expect(ribbonRev.poses[26].rot[2]).toBeGreaterThan(ribbonRev.poses[0].rot[2]);

    // Table Spiral: forward Clockwise (0 -> 26 -> 53), reverse Counter-Clockwise (53 -> 26 -> 0)
    const spiralFwd = evaluateAct('table-spiral', 3.1);
    expect(spiralFwd.poses[0].rot[2]).toBeLessThan(spiralFwd.poses[26].rot[2]);
    expect(spiralFwd.poses[26].rot[2]).toBeLessThan(spiralFwd.poses[53].rot[2]);
    const spiralRev = evaluateAct('table-spiral', 5.7);
    expect(spiralRev.poses[53].rot[2]).toBeGreaterThan(spiralRev.poses[26].rot[2]);
    expect(spiralRev.poses[26].rot[2]).toBeGreaterThan(spiralRev.poses[0].rot[2]);

    // Thumb Fan: top card (i=0) fans to negative yaw so all 53 underneath cards expose top-left corner indices
    const fan = evaluateAct('thumb-fan', 3.0);
    expect(fan.poses[0].rot[1]).toBeLessThan(fan.poses[26].rot[1]);
    expect(fan.poses[26].rot[1]).toBeLessThan(fan.poses[53].rot[1]);

    // Card Spring return flip: moving Left -> Right rolls clockwise (rz < 0 mid-flip)
    const springReturnMid = evaluateAct('card-spring', 5.9);
    expect(springReturnMid.poses[0].rot[2]).toBeLessThan(-0.5);
  });

  it('scales spread & flip randomness responsively via live OrganicParams sliders', () => {
    const neat = evaluateAct('table-spiral', 3.1, {
      seed: 137,
      organic: { positionJitter: 0, angleJitter: 0, flipTimingJitter: 0, flipArcJitter: 0 },
    });
    const loose = evaluateAct('table-spiral', 3.1, {
      seed: 137,
      organic: { positionJitter: 2.0, angleJitter: 2.0, flipTimingJitter: 2.0, flipArcJitter: 2.0 },
    });
    assertValidFrame(neat);
    assertValidFrame(loose);

    let radiusSpreadNeat = 0;
    let radiusSpreadLoose = 0;
    let flipDiff = 0;
    for (let i = 0; i < DECK_SIZE; i++) {
      radiusSpreadNeat += Math.abs(Math.hypot(neat.poses[i].pos[0], neat.poses[i].pos[2]) - 2.18);
      radiusSpreadLoose += Math.abs(Math.hypot(loose.poses[i].pos[0], loose.poses[i].pos[2]) - 2.18);
      flipDiff += Math.abs(neat.poses[i].rot[2] - loose.poses[i].rot[2]);
    }
    expect(radiusSpreadNeat).toBeLessThan(0.001);
    expect(radiusSpreadLoose).toBeGreaterThan(1.0);
    expect(flipDiff).toBeGreaterThan(0.5);
  });
});

describe('timeline, showreel, blending, and sound cues', () => {
  it('evaluateShowreel covers all 8 acts across TOTAL_SHOWREEL_DURATION and wraps cleanly', () => {
    const seen = new Set<string>();
    for (const effect of EFFECTS) {
      const range = getActTimeRange(effect.id);
      const mid = evaluateShowreel(range.start + range.duration * 0.5);
      expect(mid.actId).toBe(effect.id);
      expect(mid.progress).toBeCloseTo(0.5, 4);
      assertValidFrame(mid.frame);
      seen.add(mid.actId);
    }
    expect(seen.size).toBe(EFFECTS.length);

    // Wraps smoothly beyond TOTAL_SHOWREEL_DURATION and for negative inputs
    const base = evaluateShowreel(3.25);
    const wrapped = evaluateShowreel(TOTAL_SHOWREEL_DURATION + 3.25);
    expect(wrapped.actId).toBe(base.actId);
    expect(wrapped.localTime).toBeCloseTo(base.localTime, 6);

    const negWrapped = evaluateShowreel(-1.5);
    const posWrapped = evaluateShowreel(TOTAL_SHOWREEL_DURATION - 1.5);
    expect(negWrapped.actId).toBe(posWrapped.actId);
    expect(negWrapped.localTime).toBeCloseTo(posWrapped.localTime, 6);
  });

  it('maintains card-pose continuity across sequential showreel act boundaries', () => {
    for (let i = 0; i < EFFECTS.length - 1; i++) {
      const curr = EFFECTS[i];
      const next = EFFECTS[i + 1];
      const endFrame = evaluateAct(curr.id, curr.duration);
      const startFrame = evaluateAct(next.id, 0);
      // Sort by Y height so physically shuffled decks (like riffle-bridge -> ribbon-wave)
      // still prove identical 54-slot physical deck occupancy with zero visual jump!
      const endSorted = [...endFrame.poses].sort((a, b) => a.pos[1] - b.pos[1]);
      const startSorted = [...startFrame.poses].sort((a, b) => a.pos[1] - b.pos[1]);
      for (let c = 0; c < DECK_SIZE; c++) {
        for (let axis = 0; axis < 3; axis++) {
          expect(endSorted[c].pos[axis]).toBeCloseTo(startSorted[c].pos[axis], 2);
          expect(endSorted[c].rot[axis]).toBeCloseTo(startSorted[c].rot[axis], 2);
        }
      }
    }
  });

  it('blendFrameStates interpolates poses and camera smoothly', () => {
    const a = evaluateAct('three-row-gather', 0);
    const b = evaluateAct('three-row-gather', 4.0);
    const mid = blendFrameStates(a, b, 0.5);
    assertValidFrame(mid);
    expect(mid.poses[0].pos[0]).toBeCloseTo((a.poses[0].pos[0] + b.poses[0].pos[0]) * 0.5, 5);
    expect(mid.camera.pos[1]).toBeCloseTo((a.camera.pos[1] + b.camera.pos[1]) * 0.5, 5);
  });

  it('generates sorted, in-bounds sound cues for every act and the full showreel', () => {
    for (const effect of EFFECTS) {
      const cues = getActSoundCues(effect.id);
      expect(cues.length).toBeGreaterThan(0);
      for (let i = 0; i < cues.length; i++) {
        expect(cues[i].time).toBeGreaterThanOrEqual(0);
        expect(cues[i].time).toBeLessThanOrEqual(effect.duration);
        if (i > 0) {
          expect(cues[i].time).toBeGreaterThanOrEqual(cues[i - 1].time);
        }
      }
    }

    const peelCues = getActSoundCues('corner-peel');
    expect(peelCues.filter((c) => c.type === 'flick')).toHaveLength(3);
    expect(peelCues.some((c) => c.type === 'peel')).toBe(true);
    expect(peelCues.some((c) => c.type === 'flip')).toBe(true);

    const dealCues = getActSoundCues('four-seat-deal');
    expect(dealCues.filter((c) => c.type === 'deal')).toHaveLength(24);

    const allCues = getShowreelSoundCues();
    expect(allCues.length).toBeGreaterThan(100);
    for (let i = 1; i < allCues.length; i++) {
      expect(allCues[i].time).toBeGreaterThanOrEqual(allCues[i - 1].time);
    }
  });

  it('CardAudioEngine handles non-browser runtimes safely without throwing', () => {
    const engine = new CardAudioEngine();
    expect(engine.unlock()).toBe(false);
    expect(engine.isUnlocked()).toBe(false);
    engine.setVolume(0.5);
    expect(engine.getVolume()).toBe(0.5);
    engine.setMuted(true);
    expect(engine.isMuted()).toBe(true);
    expect(() => engine.playCue('flip', { volume: 0.8, pitch: 1.1 })).not.toThrow();
    expect(() => engine.dispose()).not.toThrow();
  });
});
