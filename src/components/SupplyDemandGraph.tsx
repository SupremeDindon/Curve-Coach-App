import React, { useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { AnswerKey, GraphState } from '../types.ts';
import {
  MAX_SHIFT,
  PLOT_BOTTOM,
  PLOT_LEFT,
  PLOT_RIGHT,
  PLOT_TOP,
  PLOT_WIDTH,
  SHIFT_THRESHOLD,
  SVG_HEIGHT,
  SVG_WIDTH,
  clamp,
  describeGraph,
  getCurveIntersection,
  getDemandLine,
  getSupplyLine,
  pToY,
  qToX,
  snapE1Position,
  xToQ,
  yToP,
} from '../lib/graphUtils.ts';

interface SupplyDemandGraphProps {
  value: GraphState;
  onChange: (next: GraphState) => void;
  onReset: () => void;
  disabled?: boolean;
  solutionKey?: AnswerKey | null;
}

type DragTarget = 'demand' | 'supply' | 'e1' | null;

const DEFAULT_SOLUTION_SHIFT = 16;
const MOVEMENT_SOLUTION_DELTA = 20;

export function SupplyDemandGraph({
  value,
  onChange,
  onReset,
  disabled = false,
  solutionKey = null,
}: SupplyDemandGraphProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeDrag, setActiveDrag] = useState<DragTarget>(null);
  const dragOriginRef = useRef<{
    target: DragTarget;
    startClientX: number;
    startClientY: number;
    startShiftD: number;
    startShiftS: number;
  }>({
    target: null,
    startClientX: 0,
    startClientY: 0,
    startShiftD: 0,
    startShiftS: 0,
  });

  const showSolution = solutionKey !== null;
  const effectiveDisabled = disabled || showSolution;

  const description = describeGraph(value);
  const dShifted = Math.abs(value.shiftD) >= SHIFT_THRESHOLD;
  const sShifted = Math.abs(value.shiftS) >= SHIFT_THRESHOLD;

  const d0Line = getDemandLine(0);
  const d1Line = getDemandLine(dShifted ? value.shiftD : 0);
  const s0Line = getSupplyLine(0);
  const s1Line = getSupplyLine(sShifted ? value.shiftS : 0);

  const e0x = qToX(50);
  const e0y = pToY(50);
  const e1x = qToX(value.e1.q);
  const e1y = pToY(value.e1.p);
  const e1Moved = value.e1Moved && Math.hypot(value.e1.q - 50, value.e1.p - 50) >= 2.8;

  // Deterministic solution geometry when solutionKey is shown
  const solShiftD =
    solutionKey?.expectedDemandShift === 'right'
      ? DEFAULT_SOLUTION_SHIFT
      : solutionKey?.expectedDemandShift === 'left'
        ? -DEFAULT_SOLUTION_SHIFT
        : 0;
  const solShiftS =
    solutionKey?.expectedSupplyShift === 'right'
      ? DEFAULT_SOLUTION_SHIFT
      : solutionKey?.expectedSupplyShift === 'left'
        ? -DEFAULT_SOLUTION_SHIFT
        : 0;
  const solDShifted = solShiftD !== 0;
  const solSShifted = solShiftS !== 0;
  const solD1Line = getDemandLine(solShiftD);
  const solS1Line = getSupplyLine(solShiftS);

  const solE1Coords = solutionKey
    ? solutionKey.questionType === 'movement'
      ? {
          q: 50 + (solutionKey.expectedE1Quantity === 'up' ? MOVEMENT_SOLUTION_DELTA : -MOVEMENT_SOLUTION_DELTA),
          p: 50 + (solutionKey.expectedE1Price === 'up' ? MOVEMENT_SOLUTION_DELTA : -MOVEMENT_SOLUTION_DELTA),
        }
      : getCurveIntersection(solShiftD, solShiftS)
    : { q: 50, p: 50 };
  const solE1x = qToX(solE1Coords.q);
  const solE1y = pToY(solE1Coords.p);

  const solVecDx = solE1x - e0x;
  const solVecDy = solE1y - e0y;
  const solVecLen = Math.hypot(solVecDx, solVecDy) || 1;
  const solMovementArrowEndX = solE1x - (solVecDx / solVecLen) * 10;
  const solMovementArrowEndY = solE1y - (solVecDy / solVecLen) * 10;

  // Distance from point (px, py) to segment (ax, ay)-(bx, by) in SVG px
  const distToSegment = (
    px: number,
    py: number,
    ax: number,
    ay: number,
    bx: number,
    by: number
  ) => {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq === 0) return Math.hypot(px - ax, py - ay);
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
    return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
  };

  // Pick a label spot around a point that maximizes distance from all visible curves and key dots
  const getE1LabelPos = (
    targetX: number,
    targetY: number,
    avoidPoints: { x: number; y: number }[]
  ) => {
    const activeSegments: [number, number, number, number][] = [
      [qToX(d0Line[0].q), pToY(d0Line[0].p), qToX(d0Line[1].q), pToY(d0Line[1].p)],
      [qToX(s0Line[0].q), pToY(s0Line[0].p), qToX(s0Line[1].q), pToY(s0Line[1].p)],
    ];
    if (dShifted) {
      activeSegments.push([
        qToX(d1Line[0].q),
        pToY(d1Line[0].p),
        qToX(d1Line[1].q),
        pToY(d1Line[1].p),
      ]);
    }
    if (sShifted) {
      activeSegments.push([
        qToX(s1Line[0].q),
        pToY(s1Line[0].p),
        qToX(s1Line[1].q),
        pToY(s1Line[1].p),
      ]);
    }
    if (showSolution && solDShifted) {
      activeSegments.push([
        qToX(solD1Line[0].q),
        pToY(solD1Line[0].p),
        qToX(solD1Line[1].q),
        pToY(solD1Line[1].p),
      ]);
    }
    if (showSolution && solSShifted) {
      activeSegments.push([
        qToX(solS1Line[0].q),
        pToY(solS1Line[0].p),
        qToX(solS1Line[1].q),
        pToY(solS1Line[1].p),
      ]);
    }

    const candidates: {
      x: number;
      y: number;
      cx: number;
      cy: number;
      anchor: 'middle' | 'start' | 'end';
    }[] = [
      // Top wedge between D and S
      { x: targetX, y: targetY - 16, cx: targetX, cy: targetY - 20, anchor: 'middle' },
      // Bottom wedge between D and S
      { x: targetX, y: targetY + 24, cx: targetX, cy: targetY + 20, anchor: 'middle' },
      // Right wedge
      { x: targetX + 17, y: targetY + 4, cx: targetX + 26, cy: targetY, anchor: 'start' },
      // Left wedge
      { x: targetX - 17, y: targetY + 4, cx: targetX - 26, cy: targetY, anchor: 'end' },
    ];

    let best = candidates[0];
    let bestScore = -Infinity;

    for (const c of candidates) {
      if (
        c.cx < PLOT_LEFT + 14 ||
        c.cx > PLOT_RIGHT - 14 ||
        c.cy < PLOT_TOP + 6 ||
        c.cy > PLOT_BOTTOM - 10
      ) {
        continue;
      }
      let minDist = Infinity;
      for (const seg of activeSegments) {
        const d = distToSegment(c.cx, c.cy, seg[0], seg[1], seg[2], seg[3]);
        if (d < minDist) minDist = d;
      }
      for (const pt of avoidPoints) {
        const dPt = Math.hypot(c.cx - pt.x, c.cy - pt.y);
        if (dPt < minDist) minDist = dPt;
      }
      if (minDist > bestScore) {
        bestScore = minDist;
        best = c;
      }
    }

    return best;
  };

  const e1LabelPos = getE1LabelPos(
    e1x,
    e1y,
    e1Moved ? [{ x: e0x, y: e0y }] : []
  );
  const solE1LabelPos = getE1LabelPos(
    solE1x,
    solE1y,
    e1Moved ? [{ x: e0x, y: e0y }, { x: e1x, y: e1y }] : [{ x: e0x, y: e0y }]
  );
  const p1NearP0 = Math.abs(e1y - e0y) < 14;
  const q1NearQ0 = Math.abs(e1x - e0x) < 18;

  const solShowP1 = showSolution && Math.abs(solE1Coords.p - 50) >= 2;
  const solShowQ1 = showSolution && Math.abs(solE1Coords.q - 50) >= 2;
  const solP1Stagger =
    Math.abs(solE1y - e0y) < 14 || (e1Moved && Math.abs(solE1y - e1y) < 14);
  const solQ1Stagger =
    Math.abs(solE1x - e0x) < 18 || (e1Moved && Math.abs(solE1x - e1x) < 18);

  const solD1LabelOverlap =
    dShifted &&
    Math.hypot(
      qToX(d1Line[1].q) - qToX(solD1Line[1].q),
      pToY(d1Line[1].p) - pToY(solD1Line[1].p)
    ) < 18;
  const solS1LabelOverlap =
    sShifted &&
    Math.hypot(
      qToX(s1Line[1].q) - qToX(solS1Line[1].q),
      pToY(s1Line[1].p) - pToY(solS1Line[1].p)
    ) < 18;

  const clientToSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 250, y: 220 };
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * SVG_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * SVG_HEIGHT;
    return { x, y };
  };

  const handlePointerDown = (
    target: Exclude<DragTarget, null>,
    e: React.PointerEvent<SVGElement>
  ) => {
    if (effectiveDisabled) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setActiveDrag(target);
    dragOriginRef.current = {
      target,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startShiftD: value.shiftD,
      startShiftS: value.shiftS,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const origin = dragOriginRef.current;
    if (!origin.target || effectiveDisabled) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();

    if (origin.target === 'demand') {
      const dxSvg = ((e.clientX - origin.startClientX) / rect.width) * SVG_WIDTH;
      const dq = (dxSvg / PLOT_WIDTH) * 100;
      const nextShiftD = clamp(origin.startShiftD + dq, -MAX_SHIFT, MAX_SHIFT);
      onChange({ ...value, shiftD: nextShiftD });
    } else if (origin.target === 'supply') {
      const dxSvg = ((e.clientX - origin.startClientX) / rect.width) * SVG_WIDTH;
      const dq = (dxSvg / PLOT_WIDTH) * 100;
      const nextShiftS = clamp(origin.startShiftS + dq, -MAX_SHIFT, MAX_SHIFT);
      onChange({ ...value, shiftS: nextShiftS });
    } else if (origin.target === 'e1') {
      const { x, y } = clientToSvgCoords(e.clientX, e.clientY);
      const rawQ = xToQ(x);
      const rawP = yToP(y);
      const snapped = snapE1Position(rawQ, rawP, value.shiftD, value.shiftS);
      onChange({
        ...value,
        e1: { q: snapped.q, p: snapped.p },
        e1Moved: snapped.moved,
      });
    }
  };

  const handlePointerUp = () => {
    const origin = dragOriginRef.current;
    if (!origin.target) return;

    if (origin.target === 'demand' && Math.abs(value.shiftD) < SHIFT_THRESHOLD) {
      onChange({ ...value, shiftD: 0 });
    } else if (origin.target === 'supply' && Math.abs(value.shiftS) < SHIFT_THRESHOLD) {
      onChange({ ...value, shiftS: 0 });
    }

    dragOriginRef.current.target = null;
    setActiveDrag(null);
  };

  // Grid lines
  const gridTicks = [20, 35, 50, 65, 80];

  return (
    <div className="flex flex-col rounded-[12px] border-[0.5px] border-slate-300/80 bg-white p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Your graph</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Drag <span className="font-mono font-medium text-blue-700">D</span> or{' '}
            <span className="font-mono font-medium text-violet-700">S</span> left/right to shift. Drag{' '}
            <span className="font-mono font-medium text-slate-800">E1</span> dot to move.
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          disabled={effectiveDisabled || !description.hasGraphAction}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <div className="relative w-full overflow-hidden rounded-[8px] border-[0.5px] border-slate-200 bg-[#fcfcfd]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          className="block w-full h-auto select-none touch-none"
          role="img"
          aria-label="Interactive supply and demand graph with Price on vertical axis and Quantity on horizontal axis"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <defs>
            <marker
              id="arrow-demand"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#2563eb" />
            </marker>
            <marker
              id="arrow-supply"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#7c3aed" />
            </marker>
            <marker
              id="arrow-e1"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#475569" />
            </marker>
            <marker
              id="arrow-solution"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#1E8A40" />
            </marker>
          </defs>

          {/* Subtle coordinate grid */}
          {gridTicks.map((t) => (
            <g key={t}>
              <line
                x1={qToX(t)}
                y1={PLOT_TOP}
                x2={qToX(t)}
                y2={PLOT_BOTTOM}
                stroke="#f1f5f9"
                strokeWidth={1}
              />
              <line
                x1={PLOT_LEFT}
                y1={pToY(t)}
                x2={PLOT_RIGHT}
                y2={pToY(t)}
                stroke="#f1f5f9"
                strokeWidth={1}
              />
            </g>
          ))}

          {/* Axes */}
          <line
            x1={PLOT_LEFT}
            y1={PLOT_TOP - 8}
            x2={PLOT_LEFT}
            y2={PLOT_BOTTOM}
            stroke="#334155"
            strokeWidth={2}
          />
          <line
            x1={PLOT_LEFT}
            y1={PLOT_BOTTOM}
            x2={PLOT_RIGHT + 10}
            y2={PLOT_BOTTOM}
            stroke="#334155"
            strokeWidth={2}
          />

          {/* Axis Labels */}
          <text
            x={PLOT_LEFT - 12}
            y={PLOT_TOP + 2}
            textAnchor="end"
            className="fill-slate-800 text-[13px] font-semibold"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            Price (P)
          </text>
          <text
            x={PLOT_RIGHT + 6}
            y={PLOT_BOTTOM + 30}
            textAnchor="end"
            className="fill-slate-800 text-[13px] font-semibold"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            Quantity (Q)
          </text>
          <text
            x={PLOT_LEFT - 10}
            y={PLOT_BOTTOM + 16}
            textAnchor="end"
            className="fill-slate-400 text-[11px] font-mono"
          >
            0
          </text>

          {/* Dashed reference lines for E0 */}
          <line
            x1={PLOT_LEFT}
            y1={e0y}
            x2={e0x}
            y2={e0y}
            stroke="#cbd5e1"
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
          <line
            x1={e0x}
            y1={e0y}
            x2={e0x}
            y2={PLOT_BOTTOM}
            stroke="#cbd5e1"
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
          <text
            x={PLOT_LEFT - 8}
            y={e0y + 4}
            textAnchor="end"
            className="fill-slate-400 text-[11px] font-mono font-medium"
          >
            P0
          </text>
          <text
            x={e0x}
            y={PLOT_BOTTOM + 18}
            textAnchor="middle"
            className="fill-slate-400 text-[11px] font-mono font-medium"
          >
            Q0
          </text>

          {/* Dark grey dashed reference lines for student's E1 if moved */}
          {e1Moved && (
            <g opacity={showSolution ? 0.4 : 1}>
              <line
                x1={PLOT_LEFT}
                y1={e1y}
                x2={e1x}
                y2={e1y}
                stroke="#475569"
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
              <line
                x1={e1x}
                y1={e1y}
                x2={e1x}
                y2={PLOT_BOTTOM}
                stroke="#475569"
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
              <text
                x={p1NearP0 ? PLOT_LEFT - 26 : PLOT_LEFT - 8}
                y={e1y + 4}
                textAnchor="end"
                className="fill-slate-700 text-[11px] font-mono font-semibold"
              >
                P1
              </text>
              <text
                x={e1x}
                y={q1NearQ0 ? PLOT_BOTTOM + 31 : PLOT_BOTTOM + 18}
                textAnchor="middle"
                className="fill-slate-700 text-[11px] font-mono font-semibold"
              >
                Q1
              </text>
            </g>
          )}

          {/* Original D0 in blue (stays faint dashed blue if Demand shifted by student or solution) */}
          <line
            x1={qToX(d0Line[0].q)}
            y1={pToY(d0Line[0].p)}
            x2={qToX(d0Line[1].q)}
            y2={pToY(d0Line[1].p)}
            stroke={dShifted || solDShifted ? '#93c5fd' : '#2563eb'}
            strokeWidth={dShifted || solDShifted ? 2 : 3}
            strokeDasharray={dShifted || solDShifted ? '6 5' : undefined}
            strokeLinecap="round"
          />
          <text
            x={qToX(d0Line[1].q) + 8}
            y={pToY(d0Line[1].p) + 4}
            className={`text-[13px] font-mono font-semibold ${
              dShifted || solDShifted ? 'fill-blue-400' : 'fill-blue-700'
            }`}
          >
            D0
          </text>

          {/* Student's Shift arrow & Shifted D1 in blue (faded to 40% when solution is shown) */}
          {dShifted && (
            <g opacity={showSolution ? 0.4 : 1}>
              <line
                x1={qToX(28)}
                y1={pToY(72)}
                x2={qToX(28 + value.shiftD * 0.85)}
                y2={pToY(72)}
                stroke="#2563eb"
                strokeWidth={1.8}
                markerEnd="url(#arrow-demand)"
              />
              <line
                x1={qToX(d1Line[0].q)}
                y1={pToY(d1Line[0].p)}
                x2={qToX(d1Line[1].q)}
                y2={pToY(d1Line[1].p)}
                stroke="#1d4ed8"
                strokeWidth={3.2}
                strokeLinecap="round"
              />
              <text
                x={qToX(d1Line[1].q) + 8}
                y={pToY(d1Line[1].p) + 4}
                className="fill-blue-700 text-[13px] font-mono font-bold"
              >
                D1
              </text>
            </g>
          )}

          {/* Invisible wide hit-area for dragging Demand curve */}
          <line
            x1={qToX(d1Line[0].q)}
            y1={pToY(d1Line[0].p)}
            x2={qToX(d1Line[1].q)}
            y2={pToY(d1Line[1].p)}
            stroke="transparent"
            strokeWidth={32}
            className={effectiveDisabled ? 'cursor-default' : 'cursor-ew-resize'}
            onPointerDown={(e) => handlePointerDown('demand', e)}
          />

          {/* Original S0 in purple (stays faint dashed purple if Supply shifted by student or solution) */}
          <line
            x1={qToX(s0Line[0].q)}
            y1={pToY(s0Line[0].p)}
            x2={qToX(s0Line[1].q)}
            y2={pToY(s0Line[1].p)}
            stroke={sShifted || solSShifted ? '#c4b5fd' : '#7c3aed'}
            strokeWidth={sShifted || solSShifted ? 2 : 3}
            strokeDasharray={sShifted || solSShifted ? '6 5' : undefined}
            strokeLinecap="round"
          />
          <text
            x={qToX(s0Line[1].q) + 8}
            y={pToY(s0Line[1].p) + 4}
            className={`text-[13px] font-mono font-semibold ${
              sShifted || solSShifted ? 'fill-violet-400' : 'fill-violet-700'
            }`}
          >
            S0
          </text>

          {/* Student's Shift arrow & Shifted S1 in purple (faded to 40% when solution is shown) */}
          {sShifted && (
            <g opacity={showSolution ? 0.4 : 1}>
              <line
                x1={qToX(72)}
                y1={pToY(72)}
                x2={qToX(72 + value.shiftS * 0.85)}
                y2={pToY(72)}
                stroke="#7c3aed"
                strokeWidth={1.8}
                markerEnd="url(#arrow-supply)"
              />
              <line
                x1={qToX(s1Line[0].q)}
                y1={pToY(s1Line[0].p)}
                x2={qToX(s1Line[1].q)}
                y2={pToY(s1Line[1].p)}
                stroke="#6d28d9"
                strokeWidth={3.2}
                strokeLinecap="round"
              />
              <text
                x={qToX(s1Line[1].q) + 8}
                y={pToY(s1Line[1].p) + 4}
                className="fill-violet-700 text-[13px] font-mono font-bold"
              >
                S1
              </text>
            </g>
          )}

          {/* Invisible wide hit-area for dragging Supply curve */}
          <line
            x1={qToX(s1Line[0].q)}
            y1={pToY(s1Line[0].p)}
            x2={qToX(s1Line[1].q)}
            y2={pToY(s1Line[1].p)}
            stroke="transparent"
            strokeWidth={32}
            className={effectiveDisabled ? 'cursor-default' : 'cursor-ew-resize'}
            onPointerDown={(e) => handlePointerDown('supply', e)}
          />

          {/* Subtle drag grip indicators on D (blue) and S (purple) */}
          {!effectiveDisabled && (
            <>
              <g
                className="cursor-ew-resize"
                onPointerDown={(e) => handlePointerDown('demand', e)}
              >
                <rect
                  x={qToX((d1Line[0].q * 3 + d1Line[1].q) / 4) - 16}
                  y={pToY((d1Line[0].p * 3 + d1Line[1].p) / 4) - 11}
                  width={32}
                  height={22}
                  rx={6}
                  fill="#ffffff"
                  stroke={activeDrag === 'demand' ? '#2563eb' : '#93c5fd'}
                  strokeWidth={1.5}
                />
                <text
                  x={qToX((d1Line[0].q * 3 + d1Line[1].q) / 4)}
                  y={pToY((d1Line[0].p * 3 + d1Line[1].p) / 4) + 4}
                  textAnchor="middle"
                  className="fill-blue-700 text-[11px] font-mono font-semibold pointer-events-none"
                >
                  ↔ D
                </text>
              </g>

              <g
                className="cursor-ew-resize"
                onPointerDown={(e) => handlePointerDown('supply', e)}
              >
                <rect
                  x={qToX((s1Line[0].q + s1Line[1].q * 3) / 4) - 16}
                  y={pToY((s1Line[0].p + s1Line[1].p * 3) / 4) - 11}
                  width={32}
                  height={22}
                  rx={6}
                  fill="#ffffff"
                  stroke={activeDrag === 'supply' ? '#7c3aed' : '#c4b5fd'}
                  strokeWidth={1.5}
                />
                <text
                  x={qToX((s1Line[0].q + s1Line[1].q * 3) / 4)}
                  y={pToY((s1Line[0].p + s1Line[1].p * 3) / 4) + 4}
                  textAnchor="middle"
                  className="fill-violet-700 text-[11px] font-mono font-semibold pointer-events-none"
                >
                  ↔ S
                </text>
              </g>
            </>
          )}

          {/* Original Equilibrium E0 */}
          <circle
            cx={e0x}
            cy={e0y}
            r={5.5}
            fill="#94a3b8"
            stroke="#ffffff"
            strokeWidth={2}
          />
          <text
            x={e0x}
            y={e0y + 22}
            textAnchor="middle"
            className="fill-slate-500 text-[12px] font-mono font-semibold"
            style={{
              paintOrder: 'stroke',
              stroke: '#fcfcfd',
              strokeWidth: 4,
              strokeLinejoin: 'round',
            }}
          >
            E0
          </text>

          {/* Student's arrow from E0 to E1 when moved */}
          {e1Moved && (
            <line
              x1={e0x}
              y1={e0y}
              x2={e1x}
              y2={e1y}
              stroke="#475569"
              strokeWidth={1.5}
              strokeDasharray="3 3"
              markerEnd="url(#arrow-e1)"
              opacity={showSolution ? 0.4 : 1}
            />
          )}

          {/* Draggable E1 dot in dark grey (faded if moved while solution shown; hidden if unmoved while solution shown) */}
          {(!showSolution || e1Moved) && (
            <g
              className={effectiveDisabled ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}
              onPointerDown={(e) => handlePointerDown('e1', e)}
              opacity={showSolution ? 0.4 : 1}
            >
              {/* Large touch target */}
              <circle cx={e1x} cy={e1y} r={24} fill="transparent" />
              {/* Outer halo */}
              <circle
                cx={e1x}
                cy={e1y}
                r={activeDrag === 'e1' ? 13 : 11}
                fill="#334155"
                fillOpacity={0.18}
              />
              {/* Core dot */}
              <circle
                cx={e1x}
                cy={e1y}
                r={6.5}
                fill="#1e293b"
                stroke="#ffffff"
                strokeWidth={2.2}
              />
              <text
                x={e1LabelPos.x}
                y={e1LabelPos.y}
                textAnchor={e1LabelPos.anchor}
                className="fill-slate-800 text-[12px] font-mono font-bold pointer-events-none"
                style={{
                  paintOrder: 'stroke',
                  stroke: '#fcfcfd',
                  strokeWidth: 4,
                  strokeLinejoin: 'round',
                }}
              >
                {e1Moved ? 'E1' : 'E1 (drag)'}
              </text>
            </g>
          )}

          {/* Deterministic Correct Answer Overlay in Green (#1E8A40) when worked solution is shown */}
          {showSolution && solutionKey && (
            <g aria-label="Correct answer overlay">
              {solutionKey.questionType === 'movement' ? (
                <>
                  {/* Green arrow along the correct curve from E0 to the new point */}
                  <line
                    x1={e0x}
                    y1={e0y}
                    x2={solMovementArrowEndX}
                    y2={solMovementArrowEndY}
                    stroke="#1E8A40"
                    strokeWidth={3}
                    strokeLinecap="round"
                    markerEnd="url(#arrow-solution)"
                  />
                  {/* Green dot at the new point */}
                  <circle
                    cx={solE1x}
                    cy={solE1y}
                    r={11}
                    fill="#1E8A40"
                    fillOpacity={0.18}
                  />
                  <circle
                    cx={solE1x}
                    cy={solE1y}
                    r={6.5}
                    fill="#1E8A40"
                    stroke="#ffffff"
                    strokeWidth={2.2}
                  />
                </>
              ) : (
                <>
                  {/* Green P1 / Q1 guide lines */}
                  {solShowP1 && (
                    <>
                      <line
                        x1={PLOT_LEFT}
                        y1={solE1y}
                        x2={solE1x}
                        y2={solE1y}
                        stroke="#1E8A40"
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                      />
                      <text
                        x={solP1Stagger ? PLOT_LEFT - 26 : PLOT_LEFT - 8}
                        y={solE1y + 4}
                        textAnchor="end"
                        fill="#1E8A40"
                        className="text-[11px] font-mono font-semibold"
                      >
                        P1
                      </text>
                    </>
                  )}
                  {solShowQ1 && (
                    <>
                      <line
                        x1={solE1x}
                        y1={solE1y}
                        x2={solE1x}
                        y2={PLOT_BOTTOM}
                        stroke="#1E8A40"
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                      />
                      <text
                        x={solE1x}
                        y={solQ1Stagger ? PLOT_BOTTOM + 31 : PLOT_BOTTOM + 18}
                        textAnchor="middle"
                        fill="#1E8A40"
                        className="text-[11px] font-mono font-semibold"
                      >
                        Q1
                      </text>
                    </>
                  )}

                  {/* Green D1 curve + shift arrow + label */}
                  {solDShifted && (
                    <>
                      <line
                        x1={qToX(28)}
                        y1={pToY(72)}
                        x2={qToX(28 + solShiftD * 0.85)}
                        y2={pToY(72)}
                        stroke="#1E8A40"
                        strokeWidth={1.8}
                        markerEnd="url(#arrow-solution)"
                      />
                      <line
                        x1={qToX(solD1Line[0].q)}
                        y1={pToY(solD1Line[0].p)}
                        x2={qToX(solD1Line[1].q)}
                        y2={pToY(solD1Line[1].p)}
                        stroke="#1E8A40"
                        strokeWidth={3.2}
                        strokeLinecap="round"
                      />
                      <text
                        x={qToX(solD1Line[1].q) + 8}
                        y={pToY(solD1Line[1].p) + (solD1LabelOverlap ? -11 : 4)}
                        fill="#1E8A40"
                        className="text-[13px] font-mono font-bold"
                        style={{
                          paintOrder: 'stroke',
                          stroke: '#fcfcfd',
                          strokeWidth: 3.5,
                          strokeLinejoin: 'round',
                        }}
                      >
                        D1
                      </text>
                    </>
                  )}

                  {/* Green S1 curve + shift arrow + label */}
                  {solSShifted && (
                    <>
                      <line
                        x1={qToX(72)}
                        y1={pToY(72)}
                        x2={qToX(72 + solShiftS * 0.85)}
                        y2={pToY(72)}
                        stroke="#1E8A40"
                        strokeWidth={1.8}
                        markerEnd="url(#arrow-solution)"
                      />
                      <line
                        x1={qToX(solS1Line[0].q)}
                        y1={pToY(solS1Line[0].p)}
                        x2={qToX(solS1Line[1].q)}
                        y2={pToY(solS1Line[1].p)}
                        stroke="#1E8A40"
                        strokeWidth={3.2}
                        strokeLinecap="round"
                      />
                      <text
                        x={qToX(solS1Line[1].q) + 8}
                        y={pToY(solS1Line[1].p) + (solS1LabelOverlap ? -11 : 4)}
                        fill="#1E8A40"
                        className="text-[13px] font-mono font-bold"
                        style={{
                          paintOrder: 'stroke',
                          stroke: '#fcfcfd',
                          strokeWidth: 3.5,
                          strokeLinejoin: 'round',
                        }}
                      >
                        S1
                      </text>
                    </>
                  )}

                  {/* Green dashed arrow E0 -> E1 & green E1 dot */}
                  <line
                    x1={e0x}
                    y1={e0y}
                    x2={solE1x}
                    y2={solE1y}
                    stroke="#1E8A40"
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                    markerEnd="url(#arrow-solution)"
                  />
                  <circle
                    cx={solE1x}
                    cy={solE1y}
                    r={11}
                    fill="#1E8A40"
                    fillOpacity={0.18}
                  />
                  <circle
                    cx={solE1x}
                    cy={solE1y}
                    r={6.5}
                    fill="#1E8A40"
                    stroke="#ffffff"
                    strokeWidth={2.2}
                  />
                  <text
                    x={solE1LabelPos.x}
                    y={solE1LabelPos.y}
                    textAnchor={solE1LabelPos.anchor}
                    fill="#1E8A40"
                    className="text-[12px] font-mono font-bold pointer-events-none"
                    style={{
                      paintOrder: 'stroke',
                      stroke: '#fcfcfd',
                      strokeWidth: 4,
                      strokeLinejoin: 'round',
                    }}
                  >
                    E1
                  </text>
                </>
              )}
            </g>
          )}
        </svg>
      </div>

      {/* Small legend under the graph when the worked solution is shown */}
      {showSolution && (
        <div className="mt-2.5 flex items-center gap-2 text-xs">
          <span
            className="inline-block h-[3px] w-5 rounded-full bg-[#1E8A40]"
            aria-hidden="true"
          />
          <span className="font-medium text-[#1E8A40]">Correct answer</span>
        </div>
      )}

      {/* Concise live readout of the graph state */}
      <div className="mt-3 flex w-full flex-wrap items-center justify-between gap-2 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs text-slate-700">
        <span className="font-medium text-slate-500">Current graph:</span>
        <span className="font-medium text-slate-800">{description.summaryWords}</span>
      </div>
    </div>
  );
}
