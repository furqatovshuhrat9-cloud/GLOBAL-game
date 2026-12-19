import { useEffect, useRef, useState } from 'react';
import {
  Check,
  MessageCircle,
  Plus,
  Search,
  Send,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, openRealtimeStream } from '../lib/api';
import { TRANSLATIONS } from '../lib/i18n';
import { AvatarCanvas } from './AvatarCanvas';
import type {
  ChatMessage,
  ChatThread,
  FriendRequest,
  GroupRecord,
  LangCode,
  PublicProfile,
} from '../types';

interface Props {
  profile: PublicProfile | null;
  lang: LangCode;
  onRequireAuth: () => void;
  onNotify: (msg: string) => void;
}

function makeChatId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

export function SocialView({ profile, lang, onRequireAuth, onNotify }: Props) {
  const t = TRANSLATIONS[lang];
  const [tab, setTab] = useState<'discover' | 'friends' | 'chat' | 'groups'>('discover');
  const [search, setSearch] = useState('');
  const [players, setPlayers] = useState<PublicProfile[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [joinedGroupIds, setJoinedGroupIds] = useState<Set<string>>(new Set());
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [showGroupForm, setShowGroupForm] = useState(false);

  // Real-time chat state
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activePeer, setActivePeer] = useState<{
    uid: string;
    name: string;
    handle: string;
  } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [msgText, setMsgText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadDirectory = async () => {
    try {
      const [pRes, gRes] = await Promise.all([
        apiRequest<{ profiles: PublicProfile[] }>('/api/profiles'),
        apiRequest<{ groups: (GroupRecord & { joined?: boolean })[] }>('/api/groups'),
      ]);
      setPlayers(pRes.profiles);
      setGroups(gRes.groups);
      setJoinedGroupIds(new Set(gRes.groups.filter((g) => g.joined).map((g) => g.id)));
    } catch (err) {
      console.warn('Directory read skipped:', err);
    }
  };

  useEffect(() => {
    void loadDirectory();
  }, []);

  useEffect(() => {
    if (!profile) {
      setRequests([]);
      setThreads([]);
      setMessages([]);
      return;
    }
    let active = true;
    const loadFriendsAndChats = async () => {
      try {
        const [fRes, tRes] = await Promise.all([
          apiRequest<{ requests: FriendRequest[] }>('/api/friends'),
          apiRequest<{ threads: ChatThread[] }>('/api/chats'),
        ]);
        if (active) {
          setRequests(fRes.requests);
          setThreads(tRes.threads);
        }
      } catch (err) {
        console.warn('Social load skipped:', err);
      }
    };
    void loadFriendsAndChats();
    return () => {
      active = false;
    };
  }, [profile]);

  const activeChatId = profile && activePeer ? makeChatId(profile.uid, activePeer.uid) : '';

  // Load messages for selected peer
  useEffect(() => {
    if (!profile || !activePeer) {
      setMessages([]);
      return;
    }
    let active = true;
    apiRequest<{ chatId: string; messages: ChatMessage[] }>(
      `/api/chats/${activePeer.uid}/messages`
    )
      .then((res) => {
        if (active) {
          setMessages(res.messages);
          window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
        }
      })
      .catch((err) => {
        console.warn('Messages read skipped:', err);
      });
    return () => {
      active = false;
    };
  }, [profile, activePeer]);

  // Real-time SSE updates for global players, friend requests, and instant chat messages!
  useEffect(() => {
    let active = true;
    let closeStream: (() => void) | null = null;
    void openRealtimeStream({
      profiles_updated: () => {
        void loadDirectory();
      },
      friends_updated: () => {
        if (!profile) return;
        void apiRequest<{ requests: FriendRequest[] }>('/api/friends')
          .then((res) => {
            if (active) setRequests(res.requests);
          })
          .catch(() => {});
      },
      chat_message: (payload) => {
        const data = payload as {
          chatId?: string;
          thread?: ChatThread;
          message?: ChatMessage;
        };
        if (data.thread) {
          setThreads((prev) => [
            data.thread!,
            ...prev.filter((tr) => tr.id !== data.thread!.id),
          ]);
        }
        if (data.message && data.chatId && data.chatId === activeChatId) {
          setMessages((prev) =>
            prev.some((m) => m.id === data.message!.id) ? prev : [...prev, data.message!]
          );
          window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
        }
      },
    }).then((unsub) => {
      if (active) closeStream = unsub;
      else unsub();
    });
    return () => {
      active = false;
      closeStream?.();
    };
  }, [profile, activeChatId]);

  const startChatWith = (peer: { uid: string; name: string; handle: string }) => {
    if (!profile) {
      onRequireAuth();
      return;
    }
    if (peer.uid === profile.uid) return;
    setActivePeer(peer);
    setTab('chat');
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !activePeer) return;
    const clean = msgText.trim();
    if (!clean) return;
    setSendingMsg(true);
    try {
      const res = await apiRequest<{
        chatId: string;
        thread: ChatThread;
        message: ChatMessage;
      }>(`/api/chats/${activePeer.uid}/messages`, {
        method: 'POST',
        body: { text: clean.slice(0, 800) },
      });
      setThreads((prev) => [res.thread, ...prev.filter((tr) => tr.id !== res.thread.id)]);
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setMsgText('');
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xabar yuborishda xatolik');
    } finally {
      setSendingMsg(false);
    }
  };

  const sendFriendRequest = async (target: PublicProfile) => {
    if (!profile) {
      onRequireAuth();
      return;
    }
    if (target.uid === profile.uid) return;
    try {
      const res = await apiRequest<{ request: FriendRequest }>('/api/friends/request', {
        method: 'POST',
        body: { toUid: target.uid },
      });
      setRequests((prev) => [...prev, res.request]);
      onNotify(`@${target.username} foydalanuvchisiga so‘rov yuborildi`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const respondRequest = async (req: FriendRequest, status: 'accepted' | 'declined') => {
    if (!profile) return;
    try {
      const res = await apiRequest<{ request: FriendRequest }>(`/api/friends/${req.id}/respond`, {
        method: 'POST',
        body: { status },
      });
      setRequests((prev) => prev.map((r) => (r.id === req.id ? res.request : r)));
      onNotify(status === 'accepted' ? 'Do‘stlik qabul qilindi!' : 'So‘rov rad etildi');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const removeRequest = async (req: FriendRequest) => {
    try {
      await apiRequest(`/api/friends/${req.id}`, { method: 'DELETE' });
      setRequests((prev) => prev.filter((r) => r.id !== req.id));
      onNotify('Ro‘yxatdan o‘chirildi');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    const name = newGroupName.trim();
    if (name.length < 3) {
      onNotify('Klub nomi kamida 3 ta belgi bo‘lsin');
      return;
    }
    try {
      const res = await apiRequest<{ group: GroupRecord }>('/api/groups', {
        method: 'POST',
        body: { name, description: newGroupDesc.trim() },
      });
      setGroups((prev) => [res.group, ...prev]);
      setJoinedGroupIds((prev) => new Set(prev).add(res.group.id));
      setNewGroupName('');
      setNewGroupDesc('');
      setShowGroupForm(false);
      onNotify(`"${name}" klubi ochildi!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const joinGroup = async (group: GroupRecord) => {
    if (!profile) {
      onRequireAuth();
      return;
    }
    if (joinedGroupIds.has(group.id)) return;
    try {
      const res = await apiRequest<{ group: GroupRecord }>(`/api/groups/${group.id}/join`, {
        method: 'POST',
      });
      setJoinedGroupIds((prev) => new Set(prev).add(group.id));
      setGroups((prev) => prev.map((g) => (g.id === group.id ? res.group : g)));
      onNotify(`"${group.name}" klubiga qo‘shildingiz!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const incomingPending = requests.filter(
    (r) => profile && r.toUid === profile.uid && r.status === 'pending'
  );
  const acceptedFriends = requests.filter((r) => r.status === 'accepted');

  const q = search.trim().toLowerCase();
  const visiblePlayers = players.filter((p) => {
    if (profile && p.uid === profile.uid) return false;
    if (!q) return true;
    return p.displayName.toLowerCase().includes(q) || p.username.toLowerCase().includes(q);
  });

  // Build chat sidebar combining existing threads + other players for easy messaging
  const chatContacts = (() => {
    const map = new Map<string, { uid: string; name: string; handle: string; lastMsg?: string }>();
    if (profile) {
      for (const tr of threads) {
        const otherUid = tr.participants.find((id) => id !== profile.uid);
        if (!otherUid) continue;
        map.set(otherUid, {
          uid: otherUid,
          name: tr.participantNames?.[otherUid] || 'O‘yinchi',
          handle: tr.participantHandles?.[otherUid] || 'user',
          lastMsg: tr.lastMessage,
        });
      }
      for (const p of players) {
        if (p.uid === profile.uid) continue;
        if (!map.has(p.uid)) {
          map.set(p.uid, {
            uid: p.uid,
            name: p.displayName,
            handle: p.username,
          });
        }
      }
    }
    return Array.from(map.values());
  })();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            {t.social.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{t.social.subtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0 overflow-x-auto">
          {[
            { id: 'discover', label: t.social.players },
            { id: 'friends', label: `${t.social.friends} (${acceptedFriends.length})` },
            { id: 'chat', label: t.social.chat },
            { id: 'groups', label: t.social.groups },
          ].map((tb) => (
            <button
              key={tb.id}
              onClick={() => setTab(tb.id as typeof tab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === tb.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>
      </div>

      {/* PLAYERS DIRECTORY */}
      {tab === 'discover' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.social.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            />
          </div>

          {visiblePlayers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
              Hozircha boshqa o‘yinchilar topilmadi. Do‘stlaringizni taklif qiling!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visiblePlayers.map((p) => {
                const rel = requests.find(
                  (r) =>
                    (r.fromUid === profile?.uid && r.toUid === p.uid) ||
                    (r.toUid === profile?.uid && r.fromUid === p.uid)
                );
                return (
                  <div
                    key={p.uid}
                    className="flex items-center gap-4 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  >
                    <AvatarCanvas config={p.avatarConfig} size={64} />
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                        {p.displayName}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        @{p.username} · Lv {p.level}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {rel?.status === 'accepted' ? (
                          <span className="text-xs font-semibold text-emerald-600">
                            {t.social.isFriend}
                          </span>
                        ) : rel?.status === 'pending' ? (
                          <span className="text-xs font-semibold text-amber-600">
                            {t.social.pending}
                          </span>
                        ) : (
                          <button
                            onClick={() => sendFriendRequest(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            {t.social.addFriend}
                          </button>
                        )}
                        <button
                          onClick={() =>
                            startChatWith({
                              uid: p.uid,
                              name: p.displayName,
                              handle: p.username,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          {t.social.message}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* FRIENDS */}
      {tab === 'friends' && (
        <div className="space-y-6">
          {!profile ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
              <p className="text-sm text-slate-500">{t.social.signInPrompt}</p>
              <button
                onClick={onRequireAuth}
                className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold"
              >
                {t.nav.signIn}
              </button>
            </div>
          ) : (
            <>
              {incomingPending.length > 0 && (
                <div className="space-y-3">
                  <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    Kiruvchi so‘rovlar
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {incomingPending.map((req) => (
                      <div
                        key={req.id}
                        className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      >
                        <div>
                          <div className="font-semibold text-sm text-slate-900 dark:text-white">
                            {req.fromName}
                          </div>
                          <div className="text-xs text-slate-500">@{req.fromHandle}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => respondRequest(req, 'accepted')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {t.social.accept}
                          </button>
                          <button
                            onClick={() => respondRequest(req, 'declined')}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {t.social.friends}
                </h2>
                {acceptedFriends.length === 0 ? (
                  <p className="text-sm text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
                    Hali do‘stlaringiz yo‘q.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {acceptedFriends.map((req) => {
                      const isFromMe = req.fromUid === profile.uid;
                      const friendUid = isFromMe ? req.toUid : req.fromUid;
                      const friendName = isFromMe ? req.toName : req.fromName;
                      const friendHandle = isFromMe ? req.toHandle : req.fromHandle;
                      return (
                        <div
                          key={req.id}
                          className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        >
                          <div className="min-w-0">
                            <div className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                              {friendName}
                            </div>
                            <div className="text-xs text-slate-500 truncate">@{friendHandle}</div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() =>
                                startChatWith({
                                  uid: friendUid,
                                  name: friendName,
                                  handle: friendHandle,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              {t.social.message}
                            </button>
                            <button
                              onClick={() => removeRequest(req)}
                              title="O‘chirish"
                              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600"
                            >
                              <UserMinus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* REAL-TIME CHAT */}
      {tab === 'chat' &&
        (!profile ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
            <p className="text-sm text-slate-500">{t.social.signInPrompt}</p>
            <button
              onClick={onRequireAuth}
              className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold"
            >
              {t.nav.signIn}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden min-h-[500px]">
            {/* Contacts list */}
            <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col max-h-[560px]">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-sm text-slate-900 dark:text-white">
                {t.social.chat}
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {chatContacts.length === 0 ? (
                  <p className="p-6 text-xs text-slate-500 text-center">
                    Hozircha boshqa o‘yinchilar yo‘q.
                  </p>
                ) : (
                  chatContacts.map((c) => {
                    const active = activePeer?.uid === c.uid;
                    return (
                      <button
                        key={c.uid}
                        onClick={() => setActivePeer({ uid: c.uid, name: c.name, handle: c.handle })}
                        className={`w-full text-left px-4 py-3 transition-colors ${
                          active
                            ? 'bg-blue-50 dark:bg-blue-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {c.name}{' '}
                          <span className="font-normal text-xs text-slate-500">@{c.handle}</span>
                        </div>
                        {c.lastMsg && (
                          <div className="text-xs text-slate-500 truncate mt-0.5">{c.lastMsg}</div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* Messages area */}
            <div className="lg:col-span-8 flex flex-col max-h-[560px]">
              {!activePeer ? (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-sm text-slate-500 gap-2">
                  <MessageCircle className="w-8 h-8 text-slate-300 dark:text-slate-700" />
                  <p>{t.social.selectChat}</p>
                </div>
              ) : (
                <>
                  <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="font-display font-bold text-base text-slate-900 dark:text-white">
                        {activePeer.name}
                      </div>
                      <div className="text-xs text-slate-500">@{activePeer.handle}</div>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50/50 dark:bg-slate-950/40">
                    {messages.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-10">
                        {t.social.noMessages}
                      </p>
                    ) : (
                      messages.map((m) => {
                        const mine = m.senderId === profile.uid;
                        return (
                          <div
                            key={m.id}
                            className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                                mine
                                  ? 'bg-blue-600 text-white rounded-br-sm'
                                  : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-bl-sm'
                              }`}
                            >
                              {!mine && (
                                <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 mb-0.5">
                                  {m.senderName}
                                </div>
                              )}
                              <div>{m.text}</div>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={endRef} />
                  </div>

                  <form
                    onSubmit={handleSendMessage}
                    className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900"
                  >
                    <input
                      type="text"
                      value={msgText}
                      maxLength={800}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder={t.social.messagePlaceholder}
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={sendingMsg || !msgText.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      {t.social.send}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        ))}

      {/* GROUPS */}
      {tab === 'groups' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              {t.social.groups}
            </h2>
            <button
              onClick={() => (profile ? setShowGroupForm((v) => !v) : onRequireAuth())}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              {t.social.createGroup}
            </button>
          </div>

          {showGroupForm && (
            <form
              onSubmit={createGroup}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <input
                type="text"
                value={newGroupName}
                maxLength={48}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Klub nomi (masalan: Toshkent Game Devs)"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={newGroupDesc}
                maxLength={240}
                onChange={(e) => setNewGroupDesc(e.target.value)}
                placeholder="Qisqacha ma’lumot..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGroupForm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  {t.social.createGroup}
                </button>
              </div>
            </form>
          )}

          {groups.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
              Hali klublar ochilmagan.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groups.map((g) => {
                const joined = joinedGroupIds.has(g.id) || g.ownerId === profile?.uid;
                return (
                  <div
                    key={g.id}
                    className="flex flex-col p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: g.accentColor || '#2563EB' }}
                      >
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                          {g.name}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {g.ownerName} · {g.membersCount} a’zo
                        </div>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed flex-1">
                      {g.description}
                    </p>
                    <button
                      onClick={() => joinGroup(g)}
                      disabled={joined}
                      className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                        joined
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                    >
                      {joined ? t.social.joined : t.social.join}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
