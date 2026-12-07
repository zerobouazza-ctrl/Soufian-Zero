import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Share2,
  Copy,
  Check,
  X,
  MessageCircle,
  ExternalLink,
  Sparkles,
  Trash2,
  Award,
  Radio,
  Send,
  Clock,
  ShieldCheck,
  Info,
  LogOut,
  AlertCircle,
} from 'lucide-react';
import type { Socket } from 'socket.io-client';
import { buildShareableGameUrl, getDeployedPublicBaseUrl } from '../utils/shareLink';

export interface OnlinePlayerItem {
  playerId: string;
  socketId: string;
  name: string;
  avatar: string;
  facebookId?: string;
  isFacebookAuth: boolean;
  currentRoomCode?: string;
  status: 'online' | 'in_room' | 'in_game';
  lastSeen: number;
}

export interface FriendEntry {
  id: string;
  name: string;
  city?: string;
  isOnline: boolean;
  gamesPlayed?: number;
  avatar?: string;
}

interface FriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomCode?: string;
  currentUserId: string;
  currentUserName: string;
  currentUserAvatar?: string;
  lang: 'darija' | 'msa';
  socket?: Socket | null;
  isFacebookConnected?: boolean;
  facebookProfile?: { name: string; avatar: string; email?: string; id?: string } | null;
  onLoginFacebook?: () => void;
  onLogoutFacebook?: () => void;
  onJoinRoomDirectly?: (roomCode: string) => void;
}

const DEFAULT_LOCAL_FRIENDS: FriendEntry[] = [
  { id: 'fr-tangier-1', name: 'أمين الطنجاوي', city: 'طنجة', isOnline: true, gamesPlayed: 42, avatar: '👑' },
  { id: 'fr-casa-2', name: 'ياسين البيضاوي', city: 'الدار البيضاء', isOnline: true, gamesPlayed: 28, avatar: '🏺' },
  { id: 'fr-fez-3', name: 'سلمى الفاسية', city: 'فاس', isOnline: false, gamesPlayed: 19, avatar: '🧕' },
  { id: 'fr-marrakesh-4', name: 'كريم البهجاوي', city: 'مراكش', isOnline: true, gamesPlayed: 35, avatar: '🦁' },
];

export const FriendsModal: React.FC<FriendsModalProps> = ({
  isOpen,
  onClose,
  roomCode,
  currentUserId,
  currentUserName,
  currentUserAvatar = '👑',
  lang,
  socket,
  isFacebookConnected = false,
  facebookProfile,
  onLoginFacebook,
  onLogoutFacebook,
  onJoinRoomDirectly,
}) => {
  const [activeTab, setActiveTab] = useState<'online' | 'facebook' | 'share' | 'custom'>('online');
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerItem[]>([]);
  const [inviteStatuses, setInviteStatuses] = useState<Record<string, { status: 'sent' | 'accepted' | 'declined'; inviteId: string }>>({});
  const [fbConfig, setFbConfig] = useState<{ configured: boolean; appId?: string; currentRedirectUri: string } | null>(null);
  const [showConfigGuide, setShowConfigGuide] = useState(false);

  const [friends, setFriends] = useState<FriendEntry[]>(() => {
    try {
      const saved = localStorage.getItem('moroccan_parchisi_friends');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return DEFAULT_LOCAL_FRIENDS;
  });

  const [newFriendName, setNewFriendName] = useState('');
  const [newFriendId, setNewFriendId] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMyId, setCopiedMyId] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('moroccan_parchisi_friends', JSON.stringify(friends));
    } catch {
      // ignore storage errors
    }
  }, [friends]);

  // Fetch Facebook OAuth status & configuration from server
  useEffect(() => {
    if (isOpen) {
      fetch('/api/auth/facebook/config')
        .then((r) => r.json())
        .then((data) => setFbConfig(data))
        .catch(() => {});
    }
  }, [isOpen]);

  // Request & listen to real-time online players from Socket.IO
  useEffect(() => {
    if (!socket || !isOpen) return;

    socket.emit('get_online_players');

    const handlePlayersList = (list: OnlinePlayerItem[]) => {
      // Filter out self
      const otherPlayers = list.filter((p) => p.playerId !== currentUserId);
      setOnlinePlayers(otherPlayers);
    };

    const handleInviteResult = ({
      inviteId,
      toPlayerId,
      accept,
      targetPlayerName,
    }: {
      inviteId: string;
      toPlayerId: string;
      accept: boolean;
      targetPlayerName: string;
    }) => {
      setInviteStatuses((prev) => ({
        ...prev,
        [toPlayerId]: {
          status: accept ? 'accepted' : 'declined',
          inviteId,
        },
      }));

      if (accept) {
        showToast(
          lang === 'darija'
            ? `🎉 قبل ${targetPlayerName} دعوتك للعب!`
            : `🎉 قبل ${targetPlayerName} دعوتك للمباراة!`
        );
      } else {
        showToast(
          lang === 'darija'
            ? `رفض ${targetPlayerName} الدعوة.`
            : `رفض ${targetPlayerName} الدعوة.`
        );
      }
    };

    const handleInviteAck = ({
      inviteId,
      toPlayerId,
    }: {
      inviteId: string;
      toPlayerId: string;
    }) => {
      setInviteStatuses((prev) => ({
        ...prev,
        [toPlayerId]: { status: 'sent', inviteId },
      }));
    };

    socket.on('online_players_list', handlePlayersList);
    socket.on('friend_invite_result', handleInviteResult);
    socket.on('friend_invite_sent_ack', handleInviteAck);

    const refreshInterval = setInterval(() => {
      socket.emit('get_online_players');
    }, 4000);

    return () => {
      socket.off('online_players_list', handlePlayersList);
      socket.off('friend_invite_result', handleInviteResult);
      socket.off('friend_invite_sent_ack', handleInviteAck);
      clearInterval(refreshInterval);
    };
  }, [socket, isOpen, currentUserId, lang]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const getPublicBaseUrl = (): string => {
    return getDeployedPublicBaseUrl();
  };

  const shareUrl = buildShareableGameUrl(roomCode);

  const shareText =
    lang === 'darija'
      ? `أجي تلعب معايا البرشي المغربي الأصيل أونلاين! كود الطابلة: ${roomCode || ''}\nدخل دابا: ${shareUrl}`
      : `تعال والعب معي البرشي المغربي الأصيل أونلاين! رمز الطاولة: ${roomCode || ''}\nانضم الآن: ${shareUrl}`;

  const handleCopyCode = () => {
    if (!roomCode) return;
    navigator.clipboard.writeText(roomCode).catch(() => {});
    setCopiedCode(true);
    showToast(lang === 'darija' ? 'تم نسخ كود الطابلة!' : 'تم نسخ رمز الطاولة!');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedLink(true);
    showToast(lang === 'darija' ? 'تم نسخ رابط الدعوة!' : 'تم نسخ رابط الدعوة!');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyMyId = () => {
    navigator.clipboard.writeText(currentUserId).catch(() => {});
    setCopiedMyId(true);
    showToast(lang === 'darija' ? 'تم نسخ معرفك الشخصي!' : 'تم نسخ معرّفك الشخصي!');
    setTimeout(() => setCopiedMyId(false), 2000);
  };

  const handleShareWhatsApp = () => {
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, '_blank');
  };

  const handleShareFacebook = () => {
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
    window.open(fbUrl, '_blank');
  };

  // Send real-time invitation to an online player
  const handleSendInvite = (targetPlayer: OnlinePlayerItem) => {
    if (!roomCode) {
      showToast(
        lang === 'darija'
          ? 'أنشئ غرفة أو ادخل لطاولة أولاً قبل إرسال الدعوة!'
          : 'يرجى إنشاء طاولة أو الانضمام لطاولة أولاً قبل إرسال الدعوة!'
      );
      return;
    }

    if (!socket) {
      showToast(lang === 'darija' ? 'فشل الاتصال بالخادم!' : 'فشل الاتصال بالخادم!');
      return;
    }

    socket.emit('send_friend_invite', {
      toPlayerId: targetPlayer.playerId,
      fromPlayerId: currentUserId,
      fromPlayerName: currentUserName || 'لاعب مغربي',
      fromPlayerAvatar: currentUserAvatar,
      roomCode,
      mode: 4,
    });

    setInviteStatuses((prev) => ({
      ...prev,
      [targetPlayer.playerId]: { status: 'sent', inviteId: '' },
    }));

    showToast(
      lang === 'darija'
        ? `تم إرسال الدعوة لـ ${targetPlayer.name}!`
        : `تم إرسال الدعوة إلى ${targetPlayer.name}!`
    );
  };

  const handleCancelInvite = (targetPlayerId: string) => {
    const prev = inviteStatuses[targetPlayerId];
    if (prev?.inviteId && socket) {
      socket.emit('cancel_friend_invite', {
        inviteId: prev.inviteId,
        toPlayerId: targetPlayerId,
      });
    }
    setInviteStatuses((prevMap) => {
      const next = { ...prevMap };
      delete next[targetPlayerId];
      return next;
    });
    showToast(lang === 'darija' ? 'تم إلغاء الدعوة' : 'تم إلغاء الدعوة');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#040714]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-xl glass-panel rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden text-slate-100 max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#080E24]/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-600 to-purple-500 flex items-center justify-center text-white shadow-[0_4px_14px_rgba(139,92,246,0.4)]">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white font-display">
                {lang === 'darija' ? 'الأصدقاء ودعوات اللعب' : 'الأصدقاء ودعوات المباراة'}
              </h2>
              <p className="text-xs text-slate-400">
                دعوة أصدقاء فيسبوك واللاعبين المتصلين
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center p-2 bg-[#060A1B]/75 border-b border-white/10 gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('online')}
            className={`flex-1 min-w-[100px] py-2 px-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'online'
                ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span>{lang === 'darija' ? `المتصلين (${onlinePlayers.length})` : `المتصلون (${onlinePlayers.length})`}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('facebook')}
            className={`flex-1 min-w-[110px] py-2 px-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'facebook'
                ? 'bg-[#1877F2] text-white shadow'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-[#1877F2] text-white text-[11px] font-black flex items-center justify-center leading-none border border-white/30">f</span>
            <span>حساب فيسبوك</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('share')}
            className={`flex-1 min-w-[90px] py-2 px-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'share'
                ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>رابط الطاولة</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('custom')}
            className={`flex-1 min-w-[90px] py-2 px-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'custom'
                ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{lang === 'darija' ? `المحفوظين (${friends.length})` : `المحفوظون (${friends.length})`}</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 flex flex-col gap-4">
          {toastMessage && (
            <div className="py-2.5 px-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-bold text-center animate-fadeIn">
              {toastMessage}
            </div>
          )}

          {/* TAB 1: ONLINE PLAYERS & REAL-TIME INVITATION */}
          {activeTab === 'online' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs text-slate-300 px-1">
                <span className="flex items-center gap-1.5 font-bold">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{lang === 'darija' ? 'لعابة متصلين دابا فـ السيرفر' : 'اللاعبون المتصلون الآن في الخادم'}</span>
                </span>
                <span className="text-[11px] text-slate-400">
                  {roomCode ? (
                    lang === 'darija' ? `كود طابلتك: ${roomCode}` : `رمز طاولتك: ${roomCode}`
                  ) : (
                    lang === 'darija' ? 'مازال ما دخلتي لطابلة' : 'لم تنضم لطاولة بعد'
                  )}
                </span>
              </div>

              {onlinePlayers.length === 0 ? (
                <div className="p-8 rounded-2xl glass-card text-center flex flex-col items-center gap-2.5 text-slate-300">
                  <div className="w-12 h-12 rounded-2xl bg-purple-500/15 border border-purple-400/35 flex items-center justify-center text-purple-300">
                    <Radio className="w-6 h-6 animate-pulse" />
                  </div>
                  <p className="text-sm font-extrabold text-white">
                    {lang === 'darija' ? 'ما كاينش لعابة آخرين متصلين دابا!' : 'لا يوجد لاعبون آخرون متصلون الآن!'}
                  </p>
                  <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
                    {lang === 'darija'
                      ? 'يمكنك مشاركة رابط الطاولة مع صاحبك فـ الواتساب أو فيسبوك باش يدخل معاك مباشرة.'
                      : 'يمكنك مشاركة رمز الطاولة مع صديقك عبر واتساب أو فيسبوك لينضم إليك مباشرة.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('share')}
                    className="mt-2 py-2 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 text-white font-black text-xs cursor-pointer shadow"
                  >
                    نسخ رابط الدعوة
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {onlinePlayers.map((player) => {
                    const invite = inviteStatuses[player.playerId];

                    return (
                      <div
                        key={player.playerId}
                        className="p-3.5 rounded-2xl glass-card hover:border-purple-400/40 transition-all flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            {player.avatar &&
                            (player.avatar.startsWith('data:') ||
                              player.avatar.startsWith('http') ||
                              player.avatar.startsWith('/')) ? (
                              <img
                                src={player.avatar}
                                alt=""
                                className="w-11 h-11 rounded-full object-cover border-2 border-purple-400/70 shadow-[0_0_12px_rgba(168,85,247,0.3)]"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-purple-600/40 to-indigo-950 border border-purple-400/50 flex items-center justify-center text-xl shadow">
                                {player.avatar || '👑'}
                              </div>
                            )}

                            {/* Status Pip */}
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#080E24] ${
                                player.status === 'in_game'
                                  ? 'bg-rose-500'
                                  : player.status === 'in_room'
                                  ? 'bg-purple-400'
                                  : 'bg-emerald-400'
                              }`}
                            />
                          </div>

                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-sm text-white truncate max-w-[140px] sm:max-w-[200px]">
                                {player.name}
                              </span>
                              {player.isFacebookAuth && (
                                <span className="w-4 h-4 rounded-full bg-[#1877F2] text-white text-[10px] font-black flex items-center justify-center shrink-0" title="موثق عبر فيسبوك">
                                  f
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded-md font-black ${
                                  player.status === 'in_game'
                                    ? 'bg-rose-500/15 text-rose-300 border border-rose-400/30'
                                    : player.status === 'in_room'
                                    ? 'bg-purple-500/15 text-purple-200 border border-purple-400/30'
                                    : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                                }`}
                              >
                                {player.status === 'in_game'
                                  ? (lang === 'darija' ? 'فـ ماتش دابا' : 'في مباراة حالياً')
                                  : player.status === 'in_room'
                                  ? (lang === 'darija' ? `فـ طابلة ${player.currentRoomCode || ''}` : `في طاولة ${player.currentRoomCode || ''}`)
                                  : (lang === 'darija' ? 'متصل (جاهز للعب)' : 'متصل (جاهز للمباراة)')}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Invitation Action Buttons */}
                        <div className="flex items-center gap-2 shrink-0">
                          {invite?.status === 'sent' ? (
                            <div className="flex items-center gap-1.5">
                              <span className="px-2.5 py-1.5 rounded-xl bg-purple-500/20 text-purple-200 border border-purple-400/40 text-xs font-bold flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 animate-spin" />
                                <span>{lang === 'darija' ? 'تم الإرسال...' : 'تم الإرسال...'}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCancelInvite(player.playerId)}
                                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 text-xs cursor-pointer transition-colors"
                                title="إلغاء الدعوة"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : invite?.status === 'accepted' ? (
                            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-xs font-black flex items-center gap-1">
                              <Check className="w-4 h-4 text-emerald-400" />
                              <span>{lang === 'darija' ? 'تم القبول!' : 'تم القبول!'}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSendInvite(player)}
                              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white text-xs font-black shadow-[0_4px_14px_rgba(139,92,246,0.35)] flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>{lang === 'darija' ? 'دعوة للعب' : 'دعوة للعب'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: FACEBOOK SIGN-IN & SOCIAL INVITATION */}
          {activeTab === 'facebook' && (
            <div className="flex flex-col gap-4">
              {/* Facebook Connection Card */}
              <div className="p-4 sm:p-5 rounded-2xl glass-card border border-[#1877F2]/40 bg-gradient-to-b from-[#1877F2]/15 via-[#0B122C]/80 to-[#060A1B]/90 flex flex-col gap-3.5 shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#1877F2] text-white flex items-center justify-center font-black text-2xl shadow-md shrink-0">
                      f
                    </div>
                    <div>
                      <h3 className="font-extrabold text-sm sm:text-base text-white">
                        {isFacebookConnected
                          ? lang === 'darija'
                            ? 'متصل بحساب فيسبوك'
                            : 'متصل بحساب فيسبوك'
                          : lang === 'darija'
                          ? 'تسجيل الدخول عبر فيسبوك'
                          : 'تسجيل الدخول عبر فيسبوك'}
                      </h3>
                      <p className="text-xs text-slate-300/80">
                        {isFacebookConnected
                          ? (facebookProfile?.name || currentUserName)
                          : lang === 'darija'
                          ? 'اربط حسابك للعب مع أصدقائك في فيسبوك وحفظ نقاطك'
                          : 'اربط حسابك للعب مع أصدقائك وحفظ إنجازاتك'}
                      </p>
                    </div>
                  </div>

                  {isFacebookConnected && (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-xs font-black flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>{lang === 'darija' ? 'موثق' : 'موثق'}</span>
                    </span>
                  )}
                </div>

                {/* Authenticated State */}
                {isFacebookConnected ? (
                  <div className="p-3 rounded-xl bg-[#060A1B]/80 border border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      {facebookProfile?.avatar && (
                        <img
                          src={facebookProfile.avatar}
                          alt="Facebook Avatar"
                          className="w-10 h-10 rounded-full object-cover border border-purple-400"
                        />
                      )}
                      <div className="flex flex-col">
                        <span className="text-xs font-black text-white">{facebookProfile?.name}</span>
                        <span className="text-[10px] text-slate-400">
                          {facebookProfile?.email || 'حساب فيسبوك النشط'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (onLogoutFacebook) onLogoutFacebook();
                        showToast(lang === 'darija' ? 'تم تسجيل الخروج من فيسبوك' : 'تم تسجيل الخروج من فيسبوك');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{lang === 'darija' ? 'خروج' : 'تسجيل خروج'}</span>
                    </button>
                  </div>
                ) : (
                  /* Login Action Buttons */
                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (onLoginFacebook) {
                          onLoginFacebook();
                        }
                      }}
                      className="w-full py-3.5 px-4 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white font-black text-sm flex items-center justify-center gap-2.5 shadow-[0_4px_16px_rgba(24,119,242,0.4)] transition-all transform active:scale-98 cursor-pointer border border-blue-400/50"
                    >
                      <span className="w-5 h-5 rounded-full bg-white text-[#1877F2] text-xs font-black flex items-center justify-center">
                        f
                      </span>
                      <span>
                        {lang === 'darija'
                          ? 'المتابعة باستخدام فيسبوك (Continue with Facebook)'
                          : 'المتابعة باستخدام فيسبوك (Continue with Facebook)'}
                      </span>
                    </button>

                    <p className="text-[10px] text-slate-400 text-center leading-tight">
                      بتسجيل الدخول، أنت توافق على{' '}
                      <a href="/privacy-policy" className="text-purple-300 underline hover:text-purple-200">
                        سياسة الخصوصية (Privacy Policy)
                      </a>{' '}
                      ويمكنك في أي وقت{' '}
                      <a href="/delete-my-data" className="text-rose-400 underline hover:text-rose-300">
                        حذف بياناتك (Delete Data)
                      </a>.
                    </p>

                    {/* Fast Test / Demo Connect (When credentials not entered yet) */}
                    {!fbConfig?.configured && (
                      <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-400/30 flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs text-purple-200 font-bold">
                          <span className="flex items-center gap-1">
                            <Info className="w-4 h-4 text-purple-400" />
                            <span>{lang === 'darija' ? 'وضع التجربة السريع (بدون مفاتيح API)' : 'وضع التجربة السريع'}</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          {lang === 'darija'
                            ? 'يمكنك تجربة ميزات فيسبوك ونظام دعوة الأصدقاء فوراً بضغطة زر واحدة:'
                            : 'يمكنك تجربة ميزات فيسبوك ونظام دعوة الأصدقاء فوراً بنقرة واحدة:'}
                        </p>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await fetch('/api/auth/facebook/demo-login', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  playerId: currentUserId,
                                  name: currentUserName || 'سفيان الزيرو',
                                  avatar: currentUserAvatar,
                                }),
                              });
                              const data = await res.json();
                              if (data?.user) {
                                window.postMessage(
                                  { type: 'OAUTH_AUTH_SUCCESS', provider: 'facebook', user: data.user },
                                  '*'
                                );
                                showToast(lang === 'darija' ? 'تم الربط التجريبي بنجاح!' : 'تم الربط بنجاح!');
                              }
                            } catch {
                              showToast('خطأ أثناء الربط التجريبي');
                            }
                          }}
                          className="py-2 px-3 rounded-lg bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-xs cursor-pointer shadow-[0_4px_14px_rgba(139,92,246,0.35)]"
                        >
                          {lang === 'darija' ? '⚡ تجربة الربط كصديق فيسبوك الآن' : '⚡ تجربة الربط كصديق فيسبوك الآن'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Facebook Developer Credentials Info Card */}
              <div className="p-3.5 rounded-2xl glass-card flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowConfigGuide(!showConfigGuide)}
                  className="flex items-center justify-between w-full text-left cursor-pointer"
                >
                  <span className="text-xs font-bold text-purple-200 flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-purple-400" />
                    <span>{lang === 'darija' ? 'إعدادات Facebook Developer App للمطور' : 'إعدادات Facebook Developer App'}</span>
                  </span>
                  <span className="text-xs text-slate-400">{showConfigGuide ? '▲ إخفاء' : '▼ إظهار'}</span>
                </button>

                {showConfigGuide && (
                  <div className="text-[11px] text-slate-300 space-y-2 pt-2 border-t border-white/10 animate-in fade-in duration-200">
                    <p className="leading-relaxed">
                      لربط تطبيق فيسبوك حقيقي، قم بإضافة المتغيرات البيئية في AI Studio Secrets:
                    </p>
                    <div className="p-2 rounded bg-[#060A1B]/80 border border-white/10 font-mono text-[10px] space-y-1 text-purple-200">
                      <div>FACEBOOK_APP_ID="your_facebook_app_id"</div>
                      <div>FACEBOOK_APP_SECRET="your_facebook_app_secret"</div>
                    </div>
                    <p className="leading-relaxed">
                      ضع الرابط التالي داخل <span className="font-bold text-white">Valid OAuth Redirect URIs</span> في Facebook Login Settings:
                    </p>
                    <div className="p-2 rounded bg-[#060A1B]/80 border border-white/10 font-mono text-[10px] text-emerald-300 break-all select-all">
                      https://ais-dev-pgjnqoxdcfw3ijl2wjjkjq-599030948704.europe-west3.run.app/auth/facebook/callback
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: SHARE ROOM LINK & CODES */}
          {activeTab === 'share' && (
            <div className="flex flex-col gap-4">
              {roomCode ? (
                <div className="p-4 rounded-2xl glass-active-purple flex flex-col gap-3 shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-purple-200 font-bold">
                      {lang === 'darija' ? 'كود الطابلة الحالية:' : 'رمز الطاولة الحالية:'}
                    </span>
                    <span className="font-mono text-2xl font-black text-white tracking-widest">
                      {roomCode}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedCode ? 'تم النسخ!' : 'نسخ الكود'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-[0_4px_14px_rgba(139,92,246,0.35)]"
                    >
                      {copiedLink ? <Check className="w-4 h-4 text-white" /> : <Share2 className="w-4 h-4" />}
                      <span>{copiedLink ? 'تم النسخ!' : 'نسخ الرابط المباشر'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl glass-card text-center text-xs text-slate-300">
                  {lang === 'darija'
                    ? 'أنشئ أو ادخل لطابلة باش تشارك كود خاص بيها مع صحابك.'
                    : 'قم بإنشاء أو الانضمام إلى طاولة لمشاركة الرمز المباشر مع أصدقائك.'}
                </div>
              )}

              {/* Social Share Buttons */}
              <div className="flex flex-col gap-2">
                <span className="text-xs text-purple-200/80 font-bold px-1">
                  {lang === 'darija' ? 'مشاركة مباشرة فـ مواقع التواصل:' : 'مشاركة فورية عبر وسائل التواصل:'}
                </span>

                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="w-full py-3.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-transform active:scale-98 cursor-pointer shadow-md"
                >
                  <MessageCircle className="w-5 h-5 text-slate-950" />
                  <span>{lang === 'darija' ? 'دعوة عبر واتساب (WhatsApp)' : 'دعوة عبر واتساب (WhatsApp)'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleShareFacebook}
                  className="w-full py-3.5 px-4 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-transform active:scale-98 cursor-pointer shadow-md"
                >
                  <ExternalLink className="w-5 h-5" />
                  <span>{lang === 'darija' ? 'مشاركة على فيسبوك (Facebook)' : 'مشاركة على فيسبوك (Facebook)'}</span>
                </button>
              </div>

              {/* My Profile ID */}
              <div className="p-3 rounded-xl bg-[#060A1B]/80 border border-white/10 flex items-center justify-between text-xs">
                <div className="flex flex-col">
                  <span className="text-slate-400">{lang === 'darija' ? 'معرفك الشخصي:' : 'معرفك الشخصي:'}</span>
                  <span className="font-mono text-purple-200 font-bold text-[11px] truncate max-w-[200px]">
                    {currentUserId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyMyId}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                >
                  {copiedMyId ? 'تم!' : 'نسخ المعرف'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: SAVED LOCAL FRIENDS */}
          {activeTab === 'custom' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                {friends.map((friend) => (
                  <div
                    key={friend.id}
                    className="p-3 rounded-xl glass-card hover:border-purple-400/40 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-600/40 to-indigo-950 flex items-center justify-center text-white font-black text-sm border border-purple-400/40 shrink-0">
                        {friend.avatar || friend.name.charAt(0)}
                      </div>

                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-sm text-white truncate">
                            {friend.name}
                          </span>
                          {friend.city && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 border border-purple-400/30 text-purple-200 font-bold shrink-0">
                              {friend.city}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Award className="w-3 h-3 text-purple-400" />
                          {friend.gamesPlayed || 1} {lang === 'darija' ? 'ماتش ملعوب' : 'مباراة ملعوبة'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {roomCode && (
                        <button
                          type="button"
                          onClick={() => {
                            handleCopyLink();
                            showToast(
                              lang === 'darija'
                                ? `تم نسخ رابط الدعوة لـ ${friend.name}!`
                                : `تم نسخ رابط الدعوة لـ ${friend.name}!`
                            );
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white text-xs font-black transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <span>{lang === 'darija' ? 'دعوة' : 'دعوة'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setFriends((prev) => prev.filter((f) => f.id !== friend.id));
                          showToast(`تم حذف ${friend.name}`);
                        }}
                        className="w-8 h-8 rounded-lg bg-white/5 hover:bg-rose-500/20 hover:text-rose-300 border border-white/10 text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add friend input */}
              <div className="p-3 rounded-2xl bg-[#060A1B]/70 border border-white/10 flex gap-2">
                <input
                  type="text"
                  value={newFriendName}
                  onChange={(e) => setNewFriendName(e.target.value)}
                  placeholder={lang === 'darija' ? 'اسم صديق جديد...' : 'اسم صديق جديد...'}
                  className="flex-1 py-1.5 px-3 rounded-xl bg-[#0B122C] border border-white/15 text-white text-xs outline-none focus:border-purple-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newFriendName.trim();
                    if (!clean) return;
                    setFriends((prev) => [
                      {
                        id: `fr-${Date.now()}`,
                        name: clean,
                        city: 'المغرب',
                        isOnline: true,
                        gamesPlayed: 1,
                        avatar: '👑',
                      },
                      ...prev,
                    ]);
                    setNewFriendName('');
                    showToast(`تمت إضافة ${clean}`);
                  }}
                  className="py-1.5 px-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-xs cursor-pointer shadow-[0_4px_14px_rgba(139,92,246,0.35)]"
                >
                  {lang === 'darija' ? '+ إضافة' : '+ إضافة'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
