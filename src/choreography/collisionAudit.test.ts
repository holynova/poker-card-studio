import { describe, expect, it } from 'vitest';
import { EFFECTS } from '../types/poker';
import { auditActCollisions } from './collisionAudit';

describe('3D SAT card-to-card and deformed tabletop collision audit', () => {
  it('has zero tabletop clipping and zero inter-card 3D OBB clipping across all 12 acts at 25fps across multiple seeds', () => {
    const failures: string[] = [];
    const seeds = [137, 4242, 909];

    for (const seed of seeds) {
      for (const effect of EFFECTS) {
        const res = auditActCollisions(effect.id, {
          samplesPerSecond: 25,
          seed,
          minPenetration: 0.0014,
        });

        if (res.floorHits > 0) {
          failures.push(
            `[seed=${seed}] ${effect.id}: floor clip minY=${res.worstMinY.toFixed(4)} at t=${res.worstFloor?.time.toFixed(2)}s card=${res.worstFloor?.cardIndex}`,
          );
        }
        if (res.obbHitPairs > 0) {
          failures.push(
            `[seed=${seed}] ${effect.id}: ${res.obbHitPairs} OBB overlaps in ${res.obbHitFrames} frames (max=${res.maxPenetration.toFixed(4)} at t=${res.worstHit?.time.toFixed(2)}s cards ${res.worstHit?.cardA}/${res.worstHit?.cardB})`,
          );
        }
      }
    }

    expect(failures, failures.join('\n')).toEqual([]);
  });
});
