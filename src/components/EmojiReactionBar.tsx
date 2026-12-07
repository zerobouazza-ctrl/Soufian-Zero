import React, { useEffect, useRef, useState } from 'react';
import { Smile, X } from 'lucide-react';
import type { PlayerColor } from '../shared/parchisiEngine';

export interface EmojiReactionEvent {
  id: string;
  roomCode: string;
  playerId: string;
  playerName: string;
  playerAvatar?: string;
  colors: PlayerColor[];
  emoji: string;
  timestamp: number;
}

export const EMOJI_REACTIONS: readonly string[] = [
  '😂',
  '😎',
  '😡',
  '😭',
  '🔥',
  '❤️',
  '👏',
  '🤣',
  '💀',
  '😍',
  '🎉',
];

interface EmojiReactionBarProps {
  lang: 'darija' | 'msa';
  onSendReaction: (emoji: string) => void;
  variant?: 'pill' | 'circular' | 'dock3d';
  placement?: 'top' | 'bottom';
}

export const EmojiReactionBar: React.FC<EmojiReactionBarProps> = ({
  lang,
  onSendReaction,
  variant = 'pill',
  placement = 'bottom',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [lastSentEmoji, setLastSentEmoji] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isOpen]);

  const handleSelectEmoji = (emoji: string) => {
    onSendReaction(emoji);
    setLastSentEmoji(emoji);
    setIsOpen(false);
    setTimeout(() => {
      setLastSentEmoji((prev) => (prev === emoji ? null : prev));
    }, 1200);
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      {variant === 'dock3d' ? (
        <button
          type="button"
          data-testid="dock-emoji-button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label={lang === 'darija' ? 'إيموجي وتفاعلات' : 'تفاعلات الإيموجي'}
          className={`relative h-11 w-11 rounded-2xl border flex items-center justify-center cursor-pointer transition-all duration-150 active:translate-y-[1px] active:scale-95 shrink-0 select-none ${
            isOpen
              ? 'bg-gradient-to-b from-purple-500/45 to-indigo-700/65 border-purple-300/80 shadow-[0_0_20px_rgba(168,85,247,0.6),inset_0_1px_1px_rgba(255,255,255,0.4)]'
              : 'bg-gradient-to-b from-[#1A2557]/90 to-[#0B1130]/95 border-purple-400/35 hover:border-purple-300/70 shadow-[0_6px_18px_rgba(3,7,22,0.7),0_0_12px_rgba(139,92,246,0.22),inset_0_1px_1px_rgba(255,255,255,0.24)]'
          }`}
          title={lang === 'darija' ? 'إيموجي وتفاعلات' : 'تفاعلات الإيموجي'}
        >
          <span
            className={`text-xl leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] transition-transform ${
              lastSentEmoji ? 'scale-125' : ''
            }`}
          >
            {lastSentEmoji || '😊'}
          </span>
        </button>
      ) : variant === 'circular' ? (
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label={lang === 'darija' ? 'إيموجي وتفاعلات' : 'تفاعلات الإيموجي'}
          className={`w-10 h-10 rounded-xl backdrop-blur-xl border flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition-all shrink-0 ${
            isOpen
              ? 'bg-purple-500/30 border-purple-400 text-white shadow-[0_0_18px_rgba(168,85,247,0.45)]'
              : 'glass-card hover:border-purple-400/50 text-slate-200 hover:text-purple-200'
          }`}
          title={lang === 'darija' ? 'إيموجي وتفاعلات' : 'تفاعلات الإيموجي'}
        >
          {lastSentEmoji ? (
            <span className="text-base leading-none">{lastSentEmoji}</span>
          ) : (
            <Smile className="w-4 h-4" />
          )}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label={lang === 'darija' ? 'إيموجي وتفاعلات' : 'تفاعلات الإيموجي'}
          className={`min-h-[42px] px-3.5 py-2 rounded-xl border font-bold text-xs flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap select-none ${
            isOpen
              ? 'bg-purple-600 text-white border-purple-300 shadow-[0_0_16px_rgba(139,92,246,0.5)]'
              : 'glass-card hover:border-purple-400/50 text-slate-100'
          }`}
        >
          {lastSentEmoji ? (
            <span className="text-base leading-none">{lastSentEmoji}</span>
          ) : (
            <Smile className={`w-4 h-4 ${isOpen ? 'text-white' : 'text-purple-400'}`} />
          )}
          <span>{lang === 'darija' ? 'إيموجي' : 'تفاعل'}</span>
        </button>
      )}

      {isOpen && (
        <div
          role="dialog"
          aria-label={lang === 'darija' ? 'اختار إيموجي' : 'اختر تفاعلاً'}
          className={`animate-emoji-panel absolute z-50 w-[284px] sm:w-[316px] glass-panel border-purple-400/45 rounded-2xl p-3 shadow-[0_18px_45px_rgba(3,7,22,0.9),0_0_28px_rgba(139,92,246,0.28)] ${
            placement === 'top'
              ? 'bottom-full mb-2.5 right-0'
              : 'top-full mt-2 left-0 sm:left-auto sm:right-0'
          }`}
        >
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
            <span className="text-xs font-bold text-purple-200">
              {lang === 'darija'
                ? 'عبّر على الشعور ديالك:'
                : 'عبّر عن شعورك أثناء اللعب:'}
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close emoji picker"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleSelectEmoji(emoji)}
                className="min-h-[46px] min-w-[46px] rounded-xl bg-white/[0.04] hover:bg-purple-500/20 active:scale-90 border border-white/10 hover:border-purple-400/50 flex items-center justify-center text-2xl transition-all cursor-pointer select-none"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
