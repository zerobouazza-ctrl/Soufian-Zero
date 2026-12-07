import React, { useState, useRef, useEffect } from 'react';
import { Send, MessageSquare, X, Sparkles } from 'lucide-react';
import type { PlayerColor } from '../shared/parchisiEngine';
import { COLOR_CONFIG } from '../shared/parchisiEngine';

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  senderColor?: PlayerColor;
  text: string;
  timestamp: number;
}

interface ChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  myPlayerId: string;
  lang: 'darija' | 'msa';
}

const MOROCCAN_QUICK_PHRASES = [
  'تبارك الله عليك! 👏',
  'الكولان واعر! ⚔️',
  'زيد خطوة لقدام! 🎲',
  'الدار كتسناك! 🏠',
  'عاشور فـ البال! 🎯',
  'مبروك الفوز! 🏆',
];

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  isOpen,
  onClose,
  messages,
  onSendMessage,
  myPlayerId,
  lang,
}) => {
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setInputText('');
  };

  const handleQuickSend = (phrase: string) => {
    onSendMessage(phrase);
  };

  return (
    <div
      role="dialog"
      aria-label={lang === 'darija' ? 'الدردشة الحية' : 'المحادثة المباشرة'}
      className="fixed inset-0 z-50 flex justify-end bg-[#030614]/70 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="w-full sm:w-96 bg-[#0B122C]/88 backdrop-blur-2xl border-r-0 sm:border-r border-l-0 sm:border-l border-purple-400/25 shadow-[0_0_50px_rgba(3,7,22,0.85)] flex flex-col h-full animate-in slide-in-from-right duration-250">
        {/* Header */}
        <div className="p-4 border-b border-white/10 bg-white/[0.03] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white font-display">
                {lang === 'darija' ? 'دردشة الطابلة' : 'محادثة الطاولة'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {lang === 'darija' ? 'تواصل وتفاعل مع اللعابة' : 'تواصل وتفاعل مع اللاعبين'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white bg-white/[0.05] border border-white/10 hover:border-purple-400/40 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Moroccan Phrase Chips */}
        <div className="p-2.5 bg-white/[0.02] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0 ml-1" />
          {MOROCCAN_QUICK_PHRASES.map((phrase, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleQuickSend(phrase)}
              className="px-2.5 py-1 rounded-xl bg-white/[0.05] hover:bg-purple-500/25 text-[11px] font-bold text-slate-200 border border-white/10 hover:border-purple-400/45 whitespace-nowrap cursor-pointer transition-all active:scale-95"
            >
              {phrase}
            </button>
          ))}
        </div>

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
              <MessageSquare className="w-10 h-10 mb-2 stroke-[1.5] text-purple-400/40" />
              <p className="text-xs font-bold text-slate-300 mb-1">
                {lang === 'darija' ? 'ما كاين حتى رسالة دابا!' : 'لا توجد رسائل بعد!'}
              </p>
              <p className="text-[11px] text-slate-400">
                {lang === 'darija'
                  ? 'كتب رسالة أو استعمل العبارات السريعة الفوق.'
                  : 'أرسل تحية أو رسالة تشجيع لجميع اللاعبين.'}
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const isMine = m.senderId === myPlayerId;
              const colorHex = m.senderColor ? COLOR_CONFIG[m.senderColor]?.hex : '#A855F7';

              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    {m.senderAvatar && (m.senderAvatar.startsWith('data:') || m.senderAvatar.startsWith('http') || m.senderAvatar.startsWith('/')) ? (
                      <img
                        src={m.senderAvatar}
                        alt=""
                        className="w-4 h-4 rounded-full object-cover border border-purple-400/60 shrink-0"
                      />
                    ) : (
                      <span className="text-xs leading-none">{m.senderAvatar || '👑'}</span>
                    )}
                    <span
                      className="text-[11px] font-extrabold"
                      style={{ color: colorHex }}
                    >
                      {m.senderName}
                    </span>
                    <span className="text-[9px] text-slate-500 tabular-nums">
                      {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <div
                    className={`max-w-[85%] px-3.5 py-2 rounded-2xl text-xs font-medium leading-relaxed break-words shadow-md ${
                      isMine
                        ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-tr-none font-bold border border-purple-300/30'
                        : 'bg-white/[0.06] border border-white/10 text-slate-100 rounded-tl-none'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="p-3 border-t border-white/10 bg-white/[0.03] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              lang === 'darija' ? 'كتب رسالة فـ الطابلة...' : 'اكتب رسالة...'
            }
            maxLength={140}
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#070B1E]/85 border border-white/12 text-white text-xs font-semibold focus:outline-none focus:border-purple-400 placeholder:text-slate-500 transition-colors"
          />
          <button
            type="submit"
            disabled={!inputText.trim()}
            className="p-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:brightness-110 disabled:opacity-40 text-white font-black shadow-[0_4px_14px_rgba(139,92,246,0.4)] transition-all active:scale-95 cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4 rtl:rotate-180" />
          </button>
        </form>
      </div>
    </div>
  );
};
