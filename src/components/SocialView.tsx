import { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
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
import { OperationType, auth, db, handleFirestoreError } from '../lib/firebase';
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

  // Global players & groups listeners
  useEffect(() => {
    const unsubProfiles = onSnapshot(
      query(collection(db, 'publicProfiles'), limit(100)),
      (snap) => {
        setPlayers(snap.docs.map((d) => d.data() as PublicProfile));
      },
      (err) => {
        console.warn('Public profiles read skipped:', err);
        try {
          handleFirestoreError(err, OperationType.LIST, 'publicProfiles');
        } catch {
          // ignore
        }
      }
    );

    const unsubGroups = onSnapshot(
      query(collection(db, 'groups'), limit(50)),
      (snap) => {
        setGroups(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GroupRecord, 'id'>) }))
        );
      },
      (err) => {
        console.warn('Groups read skipped:', err);
        try {
          handleFirestoreError(err, OperationType.LIST, 'groups');
        } catch {
          // ignore
        }
      }
    );

    return () => {
      unsubProfiles();
      unsubGroups();
    };
  }, []);

  // Check group memberships when viewing groups
  const uid = profile?.uid;
  useEffect(() => {
    if (!uid || tab !== 'groups' || groups.length === 0) return;
    let active = true;
    Promise.all(
      groups.map(async (g) => {
        try {
          const snap = await getDoc(doc(db, 'groups', g.id, 'members', uid));
          return snap.exists() ? g.id : null;
        } catch {
          return null;
        }
      })
    ).then((ids) => {
      if (!active) return;
      setJoinedGroupIds(new Set(ids.filter((x): x is string => Boolean(x))));
    });
    return () => {
      active = false;
    };
  }, [uid, tab, groups]);

  // Friend requests & chats listeners (scoped to signed-in user per security rules)
  useEffect(() => {
    if (!uid) {
      setRequests([]);
      setThreads([]);
      setMessages([]);
      return;
    }

    let outgoing: FriendRequest[] = [];
    let incoming: FriendRequest[] = [];
    const mergeRequests = () => {
      const map = new Map<string, FriendRequest>();
      for (const r of [...outgoing, ...incoming]) map.set(r.id, r);
      setRequests(Array.from(map.values()));
    };

    const unsubOut = onSnapshot(
      query(collection(db, 'friendRequests'), where('fromUid', '==', uid), limit(100)),
      (snap) => {
        outgoing = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FriendRequest, 'id'>),
        }));
        mergeRequests();
      },
      (err) => {
        console.warn('Outgoing friends read skipped:', err);
        try {
          handleFirestoreError(err, OperationType.LIST, 'friendRequests');
        } catch {
          // ignore
        }
      }
    );

    const unsubIn = onSnapshot(
      query(collection(db, 'friendRequests'), where('toUid', '==', uid), limit(100)),
      (snap) => {
        incoming = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FriendRequest, 'id'>),
        }));
        mergeRequests();
      },
      (err) => {
        console.warn('Incoming friends read skipped:', err);
        try {
          handleFirestoreError(err, OperationType.LIST, 'friendRequests');
        } catch {
          // ignore
        }
      }
    );

    const unsubChats = onSnapshot(
      query(
        collection(db, 'chats'),
        where('participants', 'array-contains', uid),
        limit(50)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as ChatThread),
          id: d.id,
        }));
        list.sort((a, b) => {
          const at =
            a.updatedAt && typeof a.updatedAt === 'object' && 'toMillis' in a.updatedAt
              ? (a.updatedAt as { toMillis: () => number }).toMillis()
              : 0;
          const bt =
            b.updatedAt && typeof b.updatedAt === 'object' && 'toMillis' in b.updatedAt
              ? (b.updatedAt as { toMillis: () => number }).toMillis()
              : 0;
          return bt - at;
        });
        setThreads(list);
      },
      (err) => {
        console.warn('Chats read skipped:', err);
        try {
          handleFirestoreError(err, OperationType.LIST, 'chats');
        } catch {
          // ignore
        }
      }
    );

    return () => {
      unsubOut();
      unsubIn();
      unsubChats();
    };
  }, [uid]);

  const activeChatId = uid && activePeer ? makeChatId(uid, activePeer.uid) : '';
  const activeThreadExists = Boolean(activeChatId && threads.some((tr) => tr.id === activeChatId));

  // Real-time messages listener only when the chat document already exists
  useEffect(() => {
    if (!uid || !activeChatId || !activeThreadExists) {
      setMessages([]);
      return;
    }
    const msgsPath = `chats/${activeChatId}/messages`;
    const q = query(
      collection(db, 'chats', activeChatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(150)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
        );
        window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      },
      (err) => {
        console.warn('Messages snapshot skipped:', err);
        try {
          handleFirestoreError(err, OperationType.LIST, msgsPath);
        } catch {
          // ignore
        }
      }
    );
    return unsub;
  }, [uid, activeChatId, activeThreadExists]);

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
    if (!profile || !auth.currentUser || !activePeer) {
      onRequireAuth();
      return;
    }
    const clean = msgText.trim();
    if (!clean) return;
    setSendingMsg(true);
    const chatId = makeChatId(profile.uid, activePeer.uid);
    const chatPath = `chats/${chatId}`;
    try {
      if (threads.some((tr) => tr.id === chatId)) {
        await updateDoc(doc(db, 'chats', chatId), {
          lastMessage: clean.slice(0, 200),
          lastSenderId: profile.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'chats', chatId), {
          id: chatId,
          participants: [profile.uid, activePeer.uid].sort(),
          participantNames: {
            [profile.uid]: profile.displayName.slice(0, 40),
            [activePeer.uid]: activePeer.name.slice(0, 40),
          },
          participantHandles: {
            [profile.uid]: profile.username.slice(0, 24),
            [activePeer.uid]: activePeer.handle.slice(0, 24),
          },
          lastMessage: clean.slice(0, 200),
          lastSenderId: profile.uid,
          updatedAt: serverTimestamp(),
        });
      }

      await addDoc(collection(db, 'chats', chatId, 'messages'), {
        senderId: profile.uid,
        senderName: profile.displayName.slice(0, 40),
        senderHandle: profile.username.slice(0, 24),
        text: clean.slice(0, 800),
        createdAt: serverTimestamp(),
      });

      setMsgText('');

      // Live inbox notification to recipient
      try {
        await addDoc(collection(db, 'users', activePeer.uid, 'notifications'), {
          title: `${profile.displayName} xabar yozdi`.slice(0, 80),
          body: clean.slice(0, 200),
          category: 'social',
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-fatal
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xabar yuborishda xatolik');
      handleFirestoreError(err, OperationType.WRITE, chatPath);
    } finally {
      setSendingMsg(false);
    }
  };

  const sendFriendRequest = async (target: PublicProfile) => {
    if (!profile || !auth.currentUser) {
      onRequireAuth();
      return;
    }
    if (target.uid === profile.uid) return;
    try {
      await addDoc(collection(db, 'friendRequests'), {
        fromUid: profile.uid,
        fromName: profile.displayName.slice(0, 40),
        fromHandle: profile.username.slice(0, 24),
        toUid: target.uid,
        toName: target.displayName.slice(0, 40),
        toHandle: target.username.slice(0, 24),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'users', target.uid, 'notifications'), {
        title: 'Yangi do‘stlik so‘rovi'.slice(0, 80),
        body: `${profile.displayName} (@${profile.username}) sizga do‘stlik so‘rovi yubordi.`.slice(0, 200),
        category: 'social',
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      onNotify(`@${target.username} foydalanuvchisiga so‘rov yuborildi`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik');
      handleFirestoreError(err, OperationType.CREATE, 'friendRequests');
    }
  };

  const respondRequest = async (req: FriendRequest, status: 'accepted' | 'declined') => {
    if (!profile || !auth.currentUser) return;
    try {
      await updateDoc(doc(db, 'friendRequests', req.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      if (status === 'accepted') {
        await updateDoc(doc(db, 'publicProfiles', profile.uid), {
          friendsCount: increment(1),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        await addDoc(collection(db, 'users', req.fromUid, 'notifications'), {
          title: 'Do‘stlik qabul qilindi'.slice(0, 80),
          body: `${profile.displayName} (@${profile.username}) so‘rovingizni qabul qildi.`.slice(0, 200),
          category: 'social',
          read: false,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
      onNotify(status === 'accepted' ? 'Do‘stlik qabul qilindi!' : 'So‘rov rad etildi');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik');
      handleFirestoreError(err, OperationType.UPDATE, `friendRequests/${req.id}`);
    }
  };

  const removeRequest = async (req: FriendRequest) => {
    try {
      await deleteDoc(doc(db, 'friendRequests', req.id));
      onNotify('Ro‘yxatdan o‘chirildi');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik');
      handleFirestoreError(err, OperationType.DELETE, `friendRequests/${req.id}`);
    }
  };

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !auth.currentUser) {
      onRequireAuth();
      return;
    }
    const name = newGroupName.trim();
    if (name.length < 3) {
      onNotify('Klub nomi kamida 3 ta belgi bo‘lsin');
      return;
    }
    const palette = ['#2563EB', '#0F766E', '#D97706', '#DC2626', '#4F46E5'];
    const accentColor = palette[Math.floor(Math.random() * palette.length)];
    try {
      const ref = await addDoc(collection(db, 'groups'), {
        name: name.slice(0, 48),
        description: newGroupDesc.trim().slice(0, 240),
        ownerId: profile.uid,
        ownerName: profile.displayName.slice(0, 40),
        accentColor,
        membersCount: 1,
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'groups', ref.id, 'members', profile.uid), {
        userId: profile.uid,
        displayName: profile.displayName.slice(0, 40),
        role: 'owner',
        joinedAt: serverTimestamp(),
      });
      setJoinedGroupIds((prev) => new Set(prev).add(ref.id));
      setNewGroupName('');
      setNewGroupDesc('');
      setShowGroupForm(false);
      onNotify(`"${name}" klubi ochildi!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik');
      handleFirestoreError(err, OperationType.CREATE, 'groups');
    }
  };

  const joinGroup = async (group: GroupRecord) => {
    if (!profile || !auth.currentUser) {
      onRequireAuth();
      return;
    }
    if (joinedGroupIds.has(group.id)) return;
    try {
      await setDoc(doc(db, 'groups', group.id, 'members', profile.uid), {
        userId: profile.uid,
        displayName: profile.displayName.slice(0, 40),
        role: 'member',
        joinedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'groups', group.id), {
        membersCount: increment(1),
      });
      setJoinedGroupIds((prev) => new Set(prev).add(group.id));
      onNotify(`"${group.name}" klubiga qo‘shildingiz!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik');
      handleFirestoreError(err, OperationType.WRITE, `groups/${group.id}`);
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
