import React, { useState, useEffect, useRef } from 'react';
import type { DiceSkinConfig } from '../shared/appConfigTypes';

export interface RealisticDice3DProps {
  value?: number | null;
  pendingBonus?: number;
  isRolling: boolean;
  isMyTurn: boolean;
  disabled: boolean;
  onRoll: () => void;
  lang?: 'darija' | 'msa';
  activeColorHex?: string;
  size?: 'board' | 'compact';
  skin?: DiceSkinConfig | null;
  lane?: 'center' | 'left' | 'right';
}

// 3D face rotation targets so the correct face points directly forward
const FACE_ROTATIONS: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  6: { x: 180, y: 0 },
  2: { x: 0, y: -90 },
  5: { x: 0, y: 90 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
};

// Advance forward only to the next congruent multiple of 360deg + targetDeg so the die never reverses mid-roll
function nextForwardAngle(currentDeg: number, targetBaseDeg: number, fullTurns: number): number {
  const normCurrent = ((currentDeg % 360) + 360) % 360;
  const normTarget = ((targetBaseDeg % 360) + 360) % 360;
  const deltaToAlign = (normTarget - normCurrent + 360) % 360;
  return currentDeg + fullTurns * 360 + deltaToAlign;
}

function anglesAligned(a: number, b: number): boolean {
  const diff = Math.abs((((a - b) % 360) + 540) % 360 - 180);
  return diff < 0.5;
}

// Precise pip positions for 1..6 on a 100x100 grid
const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [25, 25],
    [75, 75],
  ],
  3: [
    [25, 25],
    [50, 50],
    [75, 75],
  ],
  4: [
    [25, 25],
    [75, 25],
    [25, 75],
    [75, 75],
  ],
  5: [
    [25, 25],
    [75, 25],
    [50, 50],
    [25, 75],
    [75, 75],
  ],
  6: [
    [26, 22],
    [74, 22],
    [26, 50],
    [74, 50],
    [26, 78],
    [74, 78],
  ],
};

export const RealisticDice3D: React.FC<RealisticDice3DProps> = ({
  value,
  pendingBonus = 0,
  isRolling,
  isMyTurn,
  disabled,
  onRoll,
  lang = 'darija',
  activeColorHex = '#F59E0B',
  size = 'compact',
  skin = null,
  lane = 'center',
}) => {
  const initialVal = value && value >= 1 && value <= 6 ? value : 5;
  const [internalRolling, setInternalRolling] = useState(false);
  const [displayValue, setDisplayValue] = useState<number>(initialVal);
  const [rotations, setRotations] = useState<{ x: number; y: number; z: number }>(() => {
    if (isRolling) {
      // Begin from a clean tilted neutral angle on frame 0 so frame 1 transitions smoothly to the server result
      return lane === 'right' ? { x: -35, y: 40, z: -12 } : { x: -40, y: -35, z: 12 };
    }
    const target = FACE_ROTATIONS[initialVal] || { x: 0, y: 0 };
    return { x: target.x, y: target.y, z: 0 };
  });
  const [showImpactRipple, setShowImpactRipple] = useState(false);
  const rollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const impactTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const rippleClearTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const cumRotRef = useRef<{ x: number; y: number; z: number }>(rotations);
  cumRotRef.current = rotations;

  const isBoardSize = size === 'board';
  const halfDim = isBoardSize ? 32 : 24; // px for translateZ to assemble cube faces
  const cubeSizeClass = isBoardSize
    ? 'w-16 h-16 sm:w-18 sm:h-18'
    : 'w-12 h-12 sm:w-13 sm:h-13';

  const latestValueRef = useRef<number | null>(value ?? null);
  useEffect(() => {
    if (value !== undefined && value !== null) {
      latestValueRef.current = value;
    }
  }, [value]);

  const clearAllDiceTimers = () => {
    if (rollTimeoutRef.current) {
      clearTimeout(rollTimeoutRef.current);
      rollTimeoutRef.current = null;
    }
    if (impactTimeoutRef.current) {
      clearTimeout(impactTimeoutRef.current);
      impactTimeoutRef.current = null;
    }
    if (rippleClearTimeoutRef.current) {
      clearTimeout(rippleClearTimeoutRef.current);
      rippleClearTimeoutRef.current = null;
    }
    if (rafIdRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  };

  // Clean up all pending timeouts & rAF on unmount
  useEffect(() => {
    return () => {
      clearAllDiceTimers();
    };
  }, []);

  // Trigger single smooth forward 3D rotation + curved trajectory whenever a roll starts
  useEffect(() => {
    if (isRolling) {
      clearAllDiceTimers();
      setInternalRolling(true);
      setShowImpactRipple(false);

      const finalVal =
        latestValueRef.current && latestValueRef.current >= 1 && latestValueRef.current <= 6
          ? latestValueRef.current
          : value && value >= 1 && value <= 6
          ? value
          : displayValue;
      setDisplayValue(finalVal);
      const targetFace = FACE_ROTATIONS[finalVal] || { x: 0, y: 0 };

      // Controlled forward-only 3D rotation (1 full turn + face alignment, zero excessive spinning or backward snap)
      const applyTargetRotation = () => {
        const cur = cumRotRef.current;
        const nextX = nextForwardAngle(cur.x, targetFace.x, 1);
        const nextY = nextForwardAngle(cur.y, targetFace.y, 1);
        const nextZ = nextForwardAngle(cur.z, 0, 0);
        const target = { x: nextX, y: nextY, z: nextZ };
        cumRotRef.current = target;
        setRotations(target);
      };

      if (typeof requestAnimationFrame === 'function') {
        rafIdRef.current = requestAnimationFrame(() => {
          rafIdRef.current = requestAnimationFrame(() => {
            rafIdRef.current = null;
            applyTargetRotation();
          });
        });
      } else {
        applyTargetRotation();
      }

      // Soft table touch ripple synchronized with trajectory landing (475ms)
      impactTimeoutRef.current = setTimeout(() => {
        setShowImpactRipple(true);
        rippleClearTimeoutRef.current = setTimeout(() => setShowImpactRipple(false), 320);
      }, 475);

      // Final settle lock at 680ms (cube is already squarely on target face; zero angle jump)
      rollTimeoutRef.current = setTimeout(() => {
        setInternalRolling(false);
        const settledVal =
          latestValueRef.current && latestValueRef.current >= 1 && latestValueRef.current <= 6
            ? latestValueRef.current
            : finalVal;
        setDisplayValue(settledVal);
        const settledTarget = FACE_ROTATIONS[settledVal] || { x: 0, y: 0 };
        const cur = cumRotRef.current;
        if (!anglesAligned(cur.x, settledTarget.x) || !anglesAligned(cur.y, settledTarget.y) || !anglesAligned(cur.z, 0)) {
          const next = {
            x: nextForwardAngle(cur.x, settledTarget.x, 0),
            y: nextForwardAngle(cur.y, settledTarget.y, 0),
            z: nextForwardAngle(cur.z, 0, 0),
          };
          cumRotRef.current = next;
          setRotations(next);
        }
      }, 680);
    } else if (internalRolling) {
      clearAllDiceTimers();
      setInternalRolling(false);
      const finalVal =
        latestValueRef.current && latestValueRef.current >= 1 && latestValueRef.current <= 6
          ? latestValueRef.current
          : value && value >= 1 && value <= 6
          ? value
          : displayValue;
      setDisplayValue(finalVal);
      const target = FACE_ROTATIONS[finalVal] || { x: 0, y: 0 };
      const cur = cumRotRef.current;
      if (!anglesAligned(cur.x, target.x) || !anglesAligned(cur.y, target.y) || !anglesAligned(cur.z, 0)) {
        const next = {
          x: nextForwardAngle(cur.x, target.x, 0),
          y: nextForwardAngle(cur.y, target.y, 0),
          z: nextForwardAngle(cur.z, 0, 0),
        };
        cumRotRef.current = next;
        setRotations(next);
      }
    }
  }, [isRolling]);

  // When server value changes outside an active roll, align cleanly forward onto that authoritative face
  useEffect(() => {
    if (value && value >= 1 && value <= 6) {
      latestValueRef.current = value;
      setDisplayValue(value);
      if (!internalRolling && !isRolling) {
        const target = FACE_ROTATIONS[value] || { x: 0, y: 0 };
        const cur = cumRotRef.current;
        if (!anglesAligned(cur.x, target.x) || !anglesAligned(cur.y, target.y) || !anglesAligned(cur.z, 0)) {
          const next = {
            x: nextForwardAngle(cur.x, target.x, 0),
            y: nextForwardAngle(cur.y, target.y, 0),
            z: nextForwardAngle(cur.z, 0, 0),
          };
          cumRotRef.current = next;
          setRotations(next);
        }
      }
    }
  }, [value, internalRolling, isRolling]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled || internalRolling || isRolling) return;
    onRoll();
  };

  const isClickable = !disabled && !internalRolling && !isRolling;
  const arcClass = internalRolling
    ? lane === 'left'
      ? 'dice-arc-left'
      : lane === 'right'
      ? 'dice-arc-right'
      : 'dice-arc-center'
    : '';
  const staticLaneStyle: React.CSSProperties | undefined =
    !internalRolling && lane !== 'center'
      ? { transform: `translate3d(${lane === 'left' ? -44 : 44}px, 0px, 0px)` }
      : undefined;

  return (
    <div className={`relative flex items-center select-none ${isBoardSize ? 'flex-col justify-center' : 'gap-2.5'}`}>
      {/* 3D Perspective Container */}
      <button
        type="button"
        disabled={!isClickable}
        onClick={handleClick}
        title={
          isMyTurn
            ? lang === 'darija'
              ? 'اضغط لرمي النرد المغربي 🎲'
              : 'انقر لرمي النرد المغربي 🎲'
            : lang === 'darija'
            ? 'تسنى نوبتك'
            : 'انتظر دورك'
        }
        className={`group relative flex items-center justify-center p-1.5 rounded-3xl transition-transform duration-200 ${
          isClickable
            ? 'cursor-pointer hover:scale-108 active:scale-95'
            : 'cursor-default opacity-95'
        }`}
        style={{ perspective: isBoardSize ? '900px' : '650px' }}
      >
        {/* Soft Electric Purple & player-accent turn halo */}
        {isMyTurn && !value && pendingBonus === 0 && !internalRolling && (
          <span
            className="absolute -inset-2.5 rounded-3xl opacity-75 blur-lg animate-pulse pointer-events-none"
            style={{
              background: `radial-gradient(circle, rgba(168,85,247,0.75) 0%, ${activeColorHex}55 65%, transparent 100%)`,
            }}
          />
        )}

        {/* Table Impact Shockwave Ripple Effect */}
        {showImpactRipple && (
          <span className="absolute inset-0 rounded-full border-2 border-purple-400/80 animate-ping pointer-events-none scale-150 opacity-75" />
        )}

        {/* Dynamic Table Shadow: dedicated shadow timeline synchronized with curved flight height */}
        <div
          className={`absolute rounded-full bg-black/75 pointer-events-none ${
            isBoardSize ? '-bottom-3.5 h-3.5 w-16 sm:w-18 blur-sm' : '-bottom-2 h-2.5 w-10 sm:w-11 blur-xs'
          } ${internalRolling ? 'dice-shadow-rolling' : 'opacity-75'}`}
          style={staticLaneStyle}
        />

        {/* Layer 1: Independent Curved Trajectory & Lift Wrapper (GPU-composited translate3d + scale ONLY) */}
        <div className={arcClass} style={staticLaneStyle}>
          {/* Layer 2: Pure 3D Tumbling Cube (controlled exclusively by smooth forward rotateX/Y/Z transition) */}
          <div
            className={`${cubeSizeClass} relative`}
            style={{
              transformStyle: 'preserve-3d',
              transform: `rotateX(${rotations.x}deg) rotateY(${rotations.y}deg) rotateZ(${rotations.z}deg)`,
              transition: internalRolling
                ? 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'transform 260ms cubic-bezier(0.25, 1, 0.5, 1)',
              willChange: 'transform',
            }}
          >
            {/* Face 1: Front */}
            <DiceFace number={1} transform={`translateZ(${halfDim}px)`} isBoardSize={isBoardSize} skin={skin} />
            {/* Face 6: Back */}
            <DiceFace number={6} transform={`rotateX(180deg) translateZ(${halfDim}px)`} isBoardSize={isBoardSize} skin={skin} />
            {/* Face 2: Right */}
            <DiceFace number={2} transform={`rotateY(90deg) translateZ(${halfDim}px)`} isBoardSize={isBoardSize} skin={skin} />
            {/* Face 5: Left */}
            <DiceFace number={5} transform={`rotateY(-90deg) translateZ(${halfDim}px)`} isBoardSize={isBoardSize} skin={skin} />
            {/* Face 3: Top */}
            <DiceFace number={3} transform={`rotateX(90deg) translateZ(${halfDim}px)`} isBoardSize={isBoardSize} skin={skin} />
            {/* Face 4: Bottom */}
            <DiceFace number={4} transform={`rotateX(-90deg) translateZ(${halfDim}px)`} isBoardSize={isBoardSize} skin={skin} />
          </div>
        </div>
      </button>

      {/* Prompts and Badges */}
      {/* 1. In-Table Tap-to-Roll Prompt */}
      {isBoardSize && isMyTurn && !value && pendingBonus === 0 && !internalRolling && (
        <div className="absolute -bottom-6 flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#0B122C]/90 backdrop-blur-md border border-purple-400/60 text-purple-100 font-bold text-[10px] sm:text-xs shadow-[0_4px_16px_rgba(139,92,246,0.45)] pointer-events-none whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
          <span>{lang === 'darija' ? 'اضغط للرمي' : 'انقر للرمي'}</span>
        </div>
      )}

      {/* 2. Numerical Badge for Settled Roll Result or Extra Roll / Capture Bonus */}
      {((value !== null && value !== undefined) || pendingBonus > 0) && !internalRolling && (
        <div
          className={`flex items-center gap-1 animate-in fade-in zoom-in-90 duration-200 ${
            isBoardSize ? 'absolute -bottom-6.5 z-20' : ''
          }`}
        >
          <span
            className={`px-2.5 py-1 rounded-xl font-black border backdrop-blur-md shadow-xl flex items-center justify-center tabular-nums leading-none ${
              isBoardSize ? 'text-sm sm:text-base px-3 py-1' : 'text-xs sm:text-sm'
            } ${
              pendingBonus > 0
                ? 'bg-emerald-500/90 text-slate-950 border-emerald-200/80 shadow-[0_0_16px_rgba(16,185,129,0.5)]'
                : value === 6
                ? 'bg-gradient-to-r from-purple-500 to-violet-600 text-white border-purple-300/80 shadow-[0_0_18px_rgba(168,85,247,0.6)]'
                : 'bg-[#0B122C]/90 text-white border-purple-400/50 shadow-[0_4px_14px_rgba(15,23,42,0.7)]'
            }`}
          >
            {pendingBonus > 0 ? `+${pendingBonus}` : value}
          </span>
          {value === 6 && pendingBonus === 0 && (
            <span
              className={`font-black text-purple-200 drop-shadow-md ${
                isBoardSize ? 'text-[11px]' : 'text-[10px] hidden sm:inline'
              }`}
            >
              +رمية
            </span>
          )}
        </div>
      )}
    </div>
  );
};

interface DiceFaceProps {
  number: number;
  transform: string;
  isBoardSize?: boolean;
  skin?: DiceSkinConfig | null;
}

const DiceFace: React.FC<DiceFaceProps> = ({ number, transform, isBoardSize = false, skin = null }) => {
  const pips = PIP_LAYOUTS[number] || [];
  const isCustomSkin = Boolean(skin && !skin.isDefault && skin.id !== 'classic_ebony_gold');

  const borderCol = isCustomSkin ? skin?.borderColor || '#A855F7' : 'rgba(196, 181, 253, 0.45)';
  const trimCol = isCustomSkin ? skin?.innerTrimColor || 'rgba(255,255,255,0.28)' : 'rgba(255, 255, 255, 0.16)';
  const pipGrad = isCustomSkin
    ? skin?.pipGradient || 'linear-gradient(135deg, #FDE047 0%, #F59E0B 100%)'
    : number === 6 || number === 1
    ? 'radial-gradient(circle at 35% 35%, #F5D0FE 0%, #A855F7 55%, #6B21A8 100%)'
    : 'radial-gradient(circle at 35% 35%, #FFFFFF 0%, #E2E8F0 65%, #94A3B8 100%)';
  const pipBorder = isCustomSkin ? skin?.pipBorderColor || 'rgba(0,0,0,0.45)' : 'rgba(15, 23, 42, 0.45)';
  const faceBg = isCustomSkin
    ? skin?.faceGradient || 'linear-gradient(145deg, #1E1B4B 0%, #090D24 100%)'
    : 'linear-gradient(145deg, #1B2554 0%, #0D1433 52%, #070B1E 100%)';

  return (
    <div
      className="absolute inset-0 w-full h-full rounded-[14px] border shadow-[inset_0_2px_6px_rgba(255,255,255,0.22),inset_0_-3px_6px_rgba(2,6,23,0.85),0_4px_12px_rgba(0,0,0,0.55)] flex items-center justify-center backface-visible overflow-hidden"
      style={{
        transform,
        background: faceBg,
        borderColor: borderCol,
      }}
    >
      {skin?.customTextureUrl && (
        <img
          src={skin.customTextureUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-80 pointer-events-none"
        />
      )}

      {/* Soft Studio Specular Edge & Chamfer Highlight */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 38%, transparent 65%, rgba(139,92,246,0.14) 100%)',
        }}
      />
      <div
        className="absolute inset-[2px] rounded-[11px] border pointer-events-none"
        style={{ borderColor: trimCol }}
      />

      {/* Precision Recessed Pips */}
      <div className="w-full h-full relative pointer-events-none z-10">
        {pips.map(([px, py], pIdx) => (
          <span
            key={pIdx}
            className={`absolute rounded-full -translate-x-1/2 -translate-y-1/2 border shadow-[0_1px_2px_rgba(255,255,255,0.25),inset_0_1px_2px_rgba(255,255,255,0.6)] ${
              isBoardSize ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-2.5 h-2.5 sm:w-2.5 sm:h-2.5'
            }`}
            style={{
              left: `${px}%`,
              top: `${py}%`,
              background: pipGrad,
              borderColor: pipBorder,
            }}
          />
        ))}
      </div>
    </div>
  );
};
