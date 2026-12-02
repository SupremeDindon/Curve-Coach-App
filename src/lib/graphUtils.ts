import type { GraphDescription, GraphState } from '../types.ts';

export const SVG_WIDTH = 500;
export const SVG_HEIGHT = 440;

export const PLOT_LEFT = 72;
export const PLOT_RIGHT = 456;
export const PLOT_TOP = 36;
export const PLOT_BOTTOM = 382;

export const PLOT_WIDTH = PLOT_RIGHT - PLOT_LEFT;
export const PLOT_HEIGHT = PLOT_BOTTOM - PLOT_TOP;

export const SHIFT_THRESHOLD = 3.5;
export const MAX_SHIFT = 26;

export const INITIAL_GRAPH_STATE: GraphState = {
  shiftD: 0,
  shiftS: 0,
  e1: { q: 50, p: 50 },
  e1Moved: false,
};

export function qToX(q: number): number {
  return PLOT_LEFT + (q / 100) * PLOT_WIDTH;
}

export function pToY(p: number): number {
  return PLOT_BOTTOM - (p / 100) * PLOT_HEIGHT;
}

export function xToQ(x: number): number {
  return ((x - PLOT_LEFT) / PLOT_WIDTH) * 100;
}

export function yToP(y: number): number {
  return ((PLOT_BOTTOM - y) / PLOT_HEIGHT) * 100;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Returns endpoints [{q, p}, {q, p}] for Demand curve p = 100 - q + shiftD
 * clipped cleanly inside [12, 88] x [12, 88].
 */
export function getDemandLine(shiftD: number): [{ q: number; p: number }, { q: number; p: number }] {
  const c = 100 + shiftD; // q + p = c
  const minBound = 12;
  const maxBound = 88;
  // Upper-left point (smaller q, larger p)
  const q1 = Math.max(minBound, c - maxBound);
  const p1 = c - q1;
  // Lower-right point (larger q, smaller p)
  const q2 = Math.min(maxBound, c - minBound);
  const p2 = c - q2;
  return [
    { q: q1, p: p1 },
    { q: q2, p: p2 },
  ];
}

/**
 * Returns endpoints [{q, p}, {q, p}] for Supply curve p = q - shiftS
 * clipped cleanly inside [12, 88] x [12, 88].
 */
export function getSupplyLine(shiftS: number): [{ q: number; p: number }, { q: number; p: number }] {
  const minBound = 12;
  const maxBound = 88;
  // Lower-left point (smaller q, smaller p)
  const q1 = Math.max(minBound, minBound + shiftS);
  const p1 = q1 - shiftS;
  // Upper-right point (larger q, larger p)
  const q2 = Math.min(maxBound, maxBound + shiftS);
  const p2 = q2 - shiftS;
  return [
    { q: q1, p: p1 },
    { q: q2, p: p2 },
  ];
}

export function getCurveIntersection(shiftD: number, shiftS: number): { q: number; p: number } {
  return {
    q: 50 + (shiftD + shiftS) / 2,
    p: 50 + (shiftD - shiftS) / 2,
  };
}

export function snapE1Position(
  rawQ: number,
  rawP: number,
  shiftD: number,
  shiftS: number
): { q: number; p: number; moved: boolean } {
  const q = clamp(rawQ, 12, 88);
  const p = clamp(rawP, 12, 88);

  // Snap back to E0 if very close
  if (Math.hypot(q - 50, p - 50) < 2.6) {
    return { q: 50, p: 50, moved: false };
  }

  const dChanged = Math.abs(shiftD) >= SHIFT_THRESHOLD;
  const sChanged = Math.abs(shiftS) >= SHIFT_THRESHOLD;

  // If neither curve shifted, gently snap onto D0 or S0 if close (helps Movement along a curve)
  if (!dChanged && !sChanged) {
    const distToD0 = Math.abs(p - (100 - q)) / Math.SQRT2;
    const distToS0 = Math.abs(p - q) / Math.SQRT2;
    if (distToD0 < 3.5 && distToD0 <= distToS0) {
      const avg = (q + (100 - p)) / 2;
      const snappedQ = clamp(avg, 14, 86);
      return { q: snappedQ, p: 100 - snappedQ, moved: true };
    }
    if (distToS0 < 3.5) {
      const avg = (q + p) / 2;
      const snappedQ = clamp(avg, 14, 86);
      return { q: snappedQ, p: snappedQ, moved: true };
    }
  } else {
    // If at least one curve shifted, gently snap to the new intersection if close
    const inter = getCurveIntersection(dChanged ? shiftD : 0, sChanged ? shiftS : 0);
    if (Math.hypot(q - inter.q, p - inter.p) < 4.2) {
      return { q: inter.q, p: inter.p, moved: true };
    }
  }

  return { q, p, moved: true };
}

export function describeGraph(state: GraphState): GraphDescription {
  const demandShift: 'none' | 'left' | 'right' =
    state.shiftD >= SHIFT_THRESHOLD
      ? 'right'
      : state.shiftD <= -SHIFT_THRESHOLD
        ? 'left'
        : 'none';

  const supplyShift: 'none' | 'left' | 'right' =
    state.shiftS >= SHIFT_THRESHOLD
      ? 'right'
      : state.shiftS <= -SHIFT_THRESHOLD
        ? 'left'
        : 'none';

  const effectiveShiftD = demandShift === 'none' ? 0 : state.shiftD;
  const effectiveShiftS = supplyShift === 'none' ? 0 : state.shiftS;

  const demandPhrase =
    demandShift === 'none'
      ? 'Demand curve D0 is unchanged'
      : `Demand shifted ${demandShift} (D0 to D1)`;
  const supplyPhrase =
    supplyShift === 'none'
      ? 'Supply curve S0 is unchanged'
      : `Supply shifted ${supplyShift} (S0 to S1)`;

  const dq = state.e1.q - 50;
  const dp = state.e1.p - 50;
  const movedFromE0 = state.e1Moved && Math.hypot(dq, dp) >= 2.8;

  let e1Relative = 'E1 is at E0 (unchanged)';
  let onCurve: GraphDescription['onCurve'] = movedFromE0 ? 'none' : 'E0';

  if (movedFromE0) {
    const vert = dp > 2.5 ? 'up (higher price)' : dp < -2.5 ? 'down (lower price)' : 'at the same price';
    const horiz = dq > 2.5 ? 'to the right (higher quantity)' : dq < -2.5 ? 'to the left (lower quantity)' : 'at the same quantity';

    if (dp > 2.5 && dq > 2.5) e1Relative = 'E1 is up and to the right of E0 (higher price, higher quantity)';
    else if (dp > 2.5 && dq < -2.5) e1Relative = 'E1 is up and to the left of E0 (higher price, lower quantity)';
    else if (dp < -2.5 && dq > 2.5) e1Relative = 'E1 is down and to the right of E0 (lower price, higher quantity)';
    else if (dp < -2.5 && dq < -2.5) e1Relative = 'E1 is down and to the left of E0 (lower price, lower quantity)';
    else e1Relative = `E1 moved ${vert} and ${horiz} relative to E0`;

    const inter = getCurveIntersection(effectiveShiftD, effectiveShiftS);
    const onD = Math.abs(state.e1.p - (100 - state.e1.q + effectiveShiftD)) < 4.5;
    const onS = Math.abs(state.e1.p - (state.e1.q - effectiveShiftS)) < 4.5;
    const atIntersection =
      (demandShift !== 'none' || supplyShift !== 'none') &&
      Math.hypot(state.e1.q - inter.q, state.e1.p - inter.p) < 5.2;

    if (atIntersection) {
      onCurve = 'intersection';
    } else if (onD && !onS) {
      onCurve = demandShift === 'none' ? 'D0' : 'D1';
    } else if (onS && !onD) {
      onCurve = supplyShift === 'none' ? 'S0' : 'S1';
    }
  }

  let placementNote = '';
  if (movedFromE0) {
    if (onCurve === 'intersection') {
      const dLbl = demandShift === 'none' ? 'D0' : 'D1';
      const sLbl = supplyShift === 'none' ? 'S0' : 'S1';
      placementNote = `, placed at the intersection of ${dLbl} and ${sLbl}`;
    } else if (onCurve === 'D0' || onCurve === 'D1') {
      placementNote = `, placed along ${onCurve}`;
    } else if (onCurve === 'S0' || onCurve === 'S1') {
      placementNote = `, placed along ${onCurve}`;
    } else {
      placementNote = ' (note: not placed on any curve intersection)';
    }
  }

  const detailedWords = `${demandPhrase}; ${supplyPhrase}; ${e1Relative}${placementNote}.`;

  const shortParts: string[] = [];
  if (demandShift !== 'none') shortParts.push(`Demand shifted ${demandShift}`);
  if (supplyShift !== 'none') shortParts.push(`Supply shifted ${supplyShift}`);
  if (shortParts.length === 0) shortParts.push('D0 and S0 unchanged');

  if (!movedFromE0) {
    shortParts.push('E1 at E0');
  } else if (onCurve === 'D0' || onCurve === 'S0') {
    const dirShort =
      (dp > 2.5 ? 'up-' : dp < -2.5 ? 'down-' : '') +
      (dq > 2.5 ? 'right' : dq < -2.5 ? 'left' : 'same Q');
    shortParts.push(`E1 moved ${dirShort} along ${onCurve}`);
  } else {
    const dirShort =
      (dp > 2.5 ? 'up' : dp < -2.5 ? 'down' : 'same P') +
      (dq > 2.5 ? ' & right' : dq < -2.5 ? ' & left' : '');
    shortParts.push(`E1 moved ${dirShort} of E0`);
  }

  return {
    summaryWords: shortParts.join(' · '),
    detailedWords,
    demandShift,
    supplyShift,
    e1Relative,
    onCurve,
    hasGraphAction: demandShift !== 'none' || supplyShift !== 'none' || movedFromE0,
  };
}
