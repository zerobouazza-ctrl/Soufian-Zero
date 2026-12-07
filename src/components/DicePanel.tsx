import React, { useEffect, useState } from 'react';
import { Dices, Sparkles, Timer, Flame } from 'lucide-react';
import { PlayerColor, COLOR_CONFIG, PLAYER_ORDER } from '../shared/parchisiEngine';

interface DicePanelProps {
  activeColor: PlayerColor;
  diceRoll: number | null;
  pendingBonus: number;
  isMyTurn: boolean;
  isRolling: boolean;
  lang: 'darija' | 'msa';
  onRollDice: (forcedValue?: number) => void;
  myColor?: PlayerColor;
  myPlayerName?: string;
  turnStartTime?: number | null;
  turnDurationSeconds?: number;
  isGamePlaying?: boolean;
  availableColors?: PlayerColor[];
  onPickColor?: (color: PlayerColor) => void;
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [25, 25],
    [50, 50],
    [75, 75],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

export const DicePanel: React.FC<DicePanelProps> = ({
  activeColor,
  diceRoll,
  pendingBonus,
  isMyTurn,
  isRolling,
  lang,
  onRollDice,
  myColor,
  myPlayerName,
  turnStartTime,
  turnDurationSeconds = 30,
  isGamePlaying = false,
  availableColors = [],
  onPickColor,
}) => {
  const activeColorMeta = COLOR_CONFIG[activeColor];
  const myColorMeta = myColor ? COLOR_CONFIG[myColor] : activeColorMeta;
  const canRoll = isMyTurn && diceRoll === null && pendingBonus === 0 && !isRolling;
  const displayFace = diceRoll || 5;

  // Real-time ticking remaining seconds for 30s timer
  const [remainingSeconds, setRemainingSeconds] = useState<number>(turnDurationSeconds);

  useEffect(() => {
    if (!isGamePlaying || !turnStartTime) {
      setRemainingSeconds(turnDurationSeconds);
      return;
    }

    const updateTimer = () => {
      const elapsed = Math.floor((Date.now() - turnStartTime) / 1000);
      const left = Math.max(0, turnDurationSeconds - elapsed);
      setRemainingSeconds(left);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 500);
    return () => clearInterval(interval);
  }, [turnStartTime, turnDurationSeconds, isGamePlaying, activeColor]);

  const timerPercent = Math.min(100, Math.max(0, (remainingSeconds / turnDurationSeconds) * 100));
  const isTimeCritical = remainingSeconds <= 8 && isGamePlaying;

  return (
    <div className="glass-panel rounded-2xl p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3 relative overflow-hidden select-none">
      {/* Synchronized Turn Countdown Bar */}
      {isGamePlaying && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <div className="flex items-center gap-1.5">
              <Timer
                className={`w-3.5 h-3.5 ${
                  isTimeCritical ? 'text-rose-400 animate-pulse' : 'text-purple-400'
                }`}
              />
              <span className={isTimeCritical ? 'text-rose-300 font-black' : 'text-slate-300'}>
                {lang === 'darija' ? 'وقت النوبة:' : 'وقت الدور:'}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {isTimeCritical && <Flame className="w-3.5 h-3.5 text-rose-400 animate-pulse" />}
              <span
                className={`font-mono text-xs font-black tabular-nums px-1.5 py-0.5 rounded-md ${
                  isTimeCritical
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                    : 'bg-white/5 text-purple-200 border border-white/10'
                }`}
              >
                {remainingSeconds}s
              </span>
            </div>
          </div>
          <div className="w-full h-1.5 bg-slate-950/80 rounded-full overflow-hidden border border-white/10">
            <div
              className={`h-full transition-all duration-300 rounded-full ${
                isTimeCritical
                  ? 'bg-gradient-to-r from-rose-600 to-rose-400'
                  : 'bg-gradient-to-r from-indigo-500 via-purple-500 to-violet-400'
              }`}
              style={{ width: `${timerPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Player's Own Assigned Color Header Banner */}
      {myColor && (
        <div
          className="flex items-center justify-between px-3 py-1.5 sm:py-2 rounded-xl border text-xs relative overflow-hidden bg-white/[0.03]"
          style={{
            borderColor: `${myColorMeta.hex}55`,
          }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/70 shadow-sm shrink-0"
              style={{ backgroundColor: myColorMeta.hex }}
            />
            <span className="font-bold text-slate-200 text-[11px] sm:text-xs">
              {lang === 'darija' ? 'لونك:' : 'لونك:'}
            </span>
            <span
              className="font-black px-2 py-0.5 rounded-md text-slate-950 text-[11px]"
              style={{ backgroundColor: myColorMeta.lightHex }}
            >
              {lang === 'darija' ? myColorMeta.nameDarija : myColorMeta.nameMSA}
            </span>
            {myPlayerName && (
              <span className="text-slate-300 font-semibold truncate max-w-[80px] sm:max-w-[120px] text-[11px]">
                {myPlayerName}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Waiting Room Color Selector */}
      {!isGamePlaying && onPickColor && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs">
          <span className="text-slate-300 font-bold text-[11px]">
            {lang === 'darija' ? 'اختار لونك:' : 'اختر لونك:'}
          </span>
          <div className="flex items-center gap-1.5">
            {PLAYER_ORDER.map((c) => {
              const meta = COLOR_CONFIG[c];
              const isSelected = myColor === c;
              const isAvailable = availableColors.includes(c) || isSelected;

              return (
                <button
                  key={`pick-color-${c}`}
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => onPickColor(c)}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-[10px] border transition-transform cursor-pointer ${
                    isSelected
                      ? 'border-white scale-110 shadow-md ring-2 ring-purple-400'
                      : isAvailable
                      ? 'border-white/20 opacity-85 hover:opacity-100 hover:scale-105'
                      : 'border-slate-800 opacity-25 cursor-not-allowed'
                  }`}
                  style={{ backgroundColor: meta.hex }}
                  title={meta.nameDarija}
                >
                  {isSelected && '✓'}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        {/* Modern Chamfered 3D Die Preview */}
        <div className="flex items-center gap-3">
          <div
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#1C275B] via-[#0F173B] to-[#070B1E] shadow-[0_10px_24px_rgba(0,0,0,0.55),inset_0_1px_2px_rgba(255,255,255,0.22)] border flex items-center justify-center shrink-0 relative overflow-hidden transition-transform duration-300 ${
              isRolling ? 'rotate-[360deg] scale-110' : 'scale-100'
            }`}
            style={{
              borderColor: isMyTurn ? 'rgba(168,85,247,0.85)' : 'rgba(255,255,255,0.16)',
            }}
          >
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-white/15 via-transparent to-purple-500/15" />

            {pendingBonus > 0 ? (
              <div className="flex flex-col items-center justify-center text-emerald-300 font-black">
                <Sparkles className="w-4 h-4 text-emerald-400 animate-spin" />
                <span className="text-xl leading-none tabular-nums font-black">+{pendingBonus}</span>
              </div>
            ) : (
              <svg viewBox="0 0 100 100" className="w-10 h-10 sm:w-12 sm:h-12 relative z-10">
                <defs>
                  <radialGradient id="pip-modern-purple" cx="35%" cy="35%" r="65%">
                    <stop offset="0%" stopColor="#F5D0FE" />
                    <stop offset="50%" stopColor="#A855F7" />
                    <stop offset="100%" stopColor="#6B21A8" />
                  </radialGradient>
                  <radialGradient id="pip-modern-pearl" cx="35%" cy="35%" r="65%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="60%" stopColor="#E2E8F0" />
                    <stop offset="100%" stopColor="#94A3B8" />
                  </radialGradient>
                </defs>
                {(PIP_POSITIONS[displayFace] || PIP_POSITIONS[5]).map(([cx, cy], idx) => (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r={9.5}
                    fill={displayFace === 6 || displayFace === 1 ? 'url(#pip-modern-purple)' : 'url(#pip-modern-pearl)'}
                    stroke="rgba(15,23,42,0.5)"
                    strokeWidth="1.2"
                  />
                ))}
              </svg>
            )}
          </div>

          <div className="flex flex-col min-w-0">
            <span className="text-[11px] text-slate-400">
              {lang === 'darija' ? 'النوبة الحالية:' : 'الدور الحالي:'}
            </span>
            <div className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full shrink-0 border border-white/50 shadow-sm"
                style={{ backgroundColor: activeColorMeta.hex }}
              />
              <span className="text-sm sm:text-base font-extrabold text-white truncate">
                {lang === 'darija' ? activeColorMeta.nameDarija : activeColorMeta.nameMSA}
                {isMyTurn ? (lang === 'darija' ? ' (نوبتك)' : ' (دورك)') : ''}
              </span>
            </div>
            {pendingBonus > 0 ? (
              <span className="text-xs font-bold text-emerald-400 mt-0.5 tabular-nums">
                {lang === 'darija'
                  ? `بونيس +${pendingBonus} خطوة`
                  : `مكافأة +${pendingBonus} خطوة`}
              </span>
            ) : diceRoll !== null ? (
              <span className="text-xs font-bold text-purple-300 mt-0.5 tabular-nums">
                {lang === 'darija'
                  ? `النتيجة: ${diceRoll} — حرك بيذق`
                  : `النتيجة: ${diceRoll} — اختر بيدقاً`}
              </span>
            ) : (
              <span className="text-xs text-slate-400 mt-0.5">
                {isMyTurn
                  ? lang === 'darija'
                    ? 'ارمي النرد'
                    : 'ارمِ النرد'
                  : lang === 'darija'
                  ? 'في انتظار اللعب...'
                  : 'في انتظار الدور...'}
              </span>
            )}
          </div>
        </div>

        {/* Electric Purple Roll Button */}
        <button
          type="button"
          disabled={!canRoll}
          onClick={() => onRollDice()}
          className={`min-h-[44px] px-4 sm:px-6 py-3 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all whitespace-nowrap shrink-0 border ${
            canRoll
              ? 'bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 hover:brightness-110 border-purple-300/60 text-white shadow-[0_6px_22px_rgba(139,92,246,0.45)] cursor-pointer active:scale-95'
              : 'bg-white/[0.04] border-white/10 text-slate-500 cursor-not-allowed'
          }`}
        >
          <Dices className={`w-4 h-4 sm:w-5 sm:h-5 ${isRolling ? 'animate-spin' : ''}`} />
          <span>{lang === 'darija' ? 'ارمي النرد' : 'رمي النرد'}</span>
        </button>
      </div>
    </div>
  );
};
