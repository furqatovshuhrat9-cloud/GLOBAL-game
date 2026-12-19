import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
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
  writeBatch,
} from 'firebase/firestore';
import { Bell, ExternalLink } from 'lucide-react';
import {
  OperationType,
  auth,
  db,
  firebaseSignOut,
  handleFirestoreError,
  mapFirebaseAuthError,
  registerWithEmail,
  signInQuickAnonymous,
  signInWithEmail,
  signInWithGoogle,
} from './lib/firebase';
import { downloadGameToDevice } from './lib/downloadGame';
import { TRANSLATIONS } from './lib/i18n';
import type { ShopCatalogItem } from './data/catalog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DiscoverView } from './components/DiscoverView';
import { GamePlayerModal } from './components/GamePlayerModal';
import { GameStudio } from './components/GameStudio';
import { ShopView } from './components/ShopView';
import { SocialView } from './components/SocialView';
import { ProfileView } from './components/ProfileView';
import { OfflineBanner } from './components/PWAInstallButton';
import { AuthModal } from './components/AuthModal';
import type {
  AppView,
  AvatarConfig,
  CoinTransaction,
  ContentType,
  FavoriteGame,
  GameGenre,
  GameRecord,
  InventoryItem,
  LangCode,
  NotificationItem,
  PrivateAccount,
  PublicProfile,
  PurchasedGame,
  SourceMode,
} from './types';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeSafeUsername(rawName: string, uid: string): string {
  const base = rawName
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 16);
  const suffix = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toLowerCase() || '01';
  const combined = base.length >= 3 ? `${base}_${suffix}` : `player_${suffix}`;
  return combined.slice(0, 24);
}

function sanitizeAvatar(input?: Partial<AvatarConfig>): AvatarConfig {
  const allowed: AvatarConfig = {
    bodyType: input?.bodyType === 'boy' || input?.bodyType === 'girl' ? input.bodyType : 'blocky',
    skinColor: (input?.skinColor || '#F1C27D').slice(0, 16),
    hairColor: (input?.hairColor || '#2C1B18').slice(0, 16),
    hairStyle: (input?.hairStyle || 'short').slice(0, 32),
    shirtColor: (input?.shirtColor || '#2563EB').slice(0, 16),
    pantsColor: (input?.pantsColor || '#1E293B').slice(0, 16),
    shoesColor: (input?.shoesColor || '#0F172A').slice(0, 16),
    hat: (input?.hat || 'none').slice(0, 40),
    accessory: (input?.accessory || 'none').slice(0, 40),
    aura: (input?.aura || 'none').slice(0, 40),
    face: (input?.face || 'smile').slice(0, 40),
  };
  return allowed;
}

function safeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

function fallbackLinkCode(title: string, url: string): string {
  const safeTitle = title.replace(/[<>&]/g, '');
  const safeUrl = url.replace(/"/g, '&quot;');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${safeTitle}</title></head><body style="font-family:sans-serif;padding:24px;background:#0f172a;color:#fff"><h2>${safeTitle}</h2><p><a href="${safeUrl}" style="color:#60a5fa">${safeUrl}</a></p></body></html>`;
}

function AppInner() {
  const [view, setView] = useState<AppView>('discover');
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [account, setAccount] = useState<PrivateAccount | null>(null);

  const [games, setGames] = useState<GameRecord[]>([]);
  const [myGames, setMyGames] = useState<GameRecord[]>([]);
  const [loadingGames, setLoadingGames] = useState(true);

  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [favorites, setFavorites] = useState<FavoriteGame[]>([]);
  const [purchasedGames, setPurchasedGames] = useState<PurchasedGame[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [transactions, setTransactions] = useState<CoinTransaction[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [playingGame, setPlayingGame] = useState<GameRecord | null>(null);
  const [studioInitialGame, setStudioInitialGame] = useState<GameRecord | null>(null);
  const [profileInitialTab, setProfileInitialTab] = useState<'inbox' | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const pendingDisplayNameRef = useRef<string | null>(null);
  const ensuringUidRef = useRef<string | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const initialNotifsLoadedRef = useRef(false);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('bf_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [lang, setLang] = useState<LangCode>(() => {
    try {
      const saved = localStorage.getItem('bf_lang');
      return saved === 'en' || saved === 'ru' ? saved : 'uz';
    } catch {
      return 'uz';
    }
  });

  const t = TRANSLATIONS[lang];

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('bf_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('bf_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Global live listener for all public games (starts empty: 0 games until users publish)
  useEffect(() => {
    const gamesQuery = query(
      collection(db, 'games'),
      where('visibility', '==', 'public'),
      limit(100)
    );
    const unsub = onSnapshot(
      gamesQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as GameRecord),
          id: d.id,
        }));
        list.sort((a, b) => {
          const at =
            a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
              ? (a.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          const bt =
            b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
              ? (b.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          return bt - at;
        });
        setGames(list);
        setPlayingGame((curr) => (curr ? list.find((g) => g.id === curr.id) || curr : null));
        setLoadingGames(false);
      },
      (err) => {
        console.warn('Public games read skipped:', err);
        setLoadingGames(false);
        try {
          handleFirestoreError(err, OperationType.LIST, 'games');
        } catch {
          // ignore
        }
      }
    );
    return unsub;
  }, []);

  // Ensure Firestore publicProfile & privateAccount docs exist after Firebase sign-in
  const ensureUserDocs = useCallback(async (user: FirebaseUser, preferredName?: string | null) => {
    if (ensuringUidRef.current === user.uid) return;
    ensuringUidRef.current = user.uid;
    try {
      const profRef = doc(db, 'publicProfiles', user.uid);
      const accRef = doc(db, 'privateAccounts', user.uid);

      const [profSnap, accSnap] = await Promise.all([getDoc(profRef), getDoc(accRef)]);
      const rawName = (preferredName || user.displayName || user.email?.split('@')[0] || 'O‘yinchi')
        .trim()
        .slice(0, 40);

      if (!profSnap.exists()) {
        const username = makeSafeUsername(rawName, user.uid);
        await setDoc(profRef, {
          uid: user.uid,
          username,
          displayName: rawName || 'O‘yinchi',
          bio: '',
          statusMessage: '',
          country: '',
          avatarConfig: sanitizeAvatar(),
          level: 1,
          xp: 0,
          gamesCount: 0,
          friendsCount: 0,
          badges: [],
          equippedItems: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (!accSnap.exists()) {
        await setDoc(accRef, {
          uid: user.uid,
          email: (user.email || '').slice(0, 160),
          forgeCoins: 0,
          lastDailyClaim: '',
          privacyProfile: 'public',
          privacyMessages: 'everyone',
          privacyInventory: 'public',
          parentalMode: false,
          soundEnabled: true,
          themeMode: theme,
          preferredLang: lang,
          updatedAt: serverTimestamp(),
        });
      }
    } finally {
      if (ensuringUidRef.current === user.uid) {
        ensuringUidRef.current = null;
      }
    }
  }, [lang, theme]);

  const awardBadgeAndXp = useCallback(
    async (targetUid: string, badgeId: string, xpGain = 0) => {
      if (!profile || profile.uid !== targetUid) return;
      const currentBadges = Array.isArray(profile.badges) ? profile.badges : [];
      const nextBadges = currentBadges.includes(badgeId)
        ? currentBadges
        : [...currentBadges, badgeId].slice(0, 40);
      const nextXp = Math.min(10000000, (profile.xp || 0) + Math.max(0, Math.floor(xpGain)));
      const nextLevel = Math.min(999, 1 + Math.floor(nextXp / 200));
      if (nextBadges.length === currentBadges.length && xpGain <= 0) return;
      await updateDoc(doc(db, 'publicProfiles', targetUid), {
        badges: nextBadges,
        xp: nextXp,
        level: nextLevel,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    },
    [profile]
  );

  // Firebase Auth state listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (user) {
        try {
          await ensureUserDocs(user, pendingDisplayNameRef.current);
          pendingDisplayNameRef.current = null;
        } catch (err) {
          console.warn('ensureUserDocs failed:', err);
        }
      } else {
        setProfile(null);
        setAccount(null);
        setMyGames([]);
        setFavorites([]);
        setPurchasedGames([]);
        setInventory([]);
        setTransactions([]);
        setNotifications([]);
        setLikedIds(new Set());
        seenNotifIdsRef.current = new Set();
        initialNotifsLoadedRef.current = false;
      }
    });
    return unsub;
  }, [ensureUserDocs]);

  // Signed-in user's live Firestore listeners
  const uid = fbUser?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubProf = onSnapshot(
      doc(db, 'publicProfiles', uid),
      (snap) => {
        if (snap.exists()) setProfile(snap.data() as PublicProfile);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `publicProfiles/${uid}`);
        } catch {
          // ignore
        }
      }
    );

    const unsubAcc = onSnapshot(
      doc(db, 'privateAccounts', uid),
      (snap) => {
        if (snap.exists()) {
          const acc = snap.data() as PrivateAccount;
          setAccount(acc);
          if (acc.themeMode === 'dark' || acc.themeMode === 'light') setTheme(acc.themeMode);
          if (acc.preferredLang === 'uz' || acc.preferredLang === 'en' || acc.preferredLang === 'ru') {
            setLang(acc.preferredLang);
          }
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `privateAccounts/${uid}`);
        } catch {
          // ignore
        }
      }
    );

    const unsubMyGames = onSnapshot(
      query(collection(db, 'games'), where('authorId', '==', uid), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as GameRecord), id: d.id }));
        list.sort((a, b) => {
          const at =
            a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
              ? (a.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          const bt =
            b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
              ? (b.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          return bt - at;
        });
        setMyGames(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'games');
        } catch {
          // ignore
        }
      }
    );

    const unsubFavs = onSnapshot(
      query(collection(db, 'users', uid, 'favorites'), limit(100)),
      (snap) => {
        setFavorites(snap.docs.map((d) => d.data() as FavoriteGame));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/favorites`);
        } catch {
          // ignore
        }
      }
    );

    const unsubPurchased = onSnapshot(
      query(collection(db, 'users', uid, 'purchasedGames'), limit(100)),
      (snap) => {
        setPurchasedGames(snap.docs.map((d) => d.data() as PurchasedGame));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/purchasedGames`);
        } catch {
          // ignore
        }
      }
    );

    const unsubInv = onSnapshot(
      query(collection(db, 'users', uid, 'inventory'), limit(200)),
      (snap) => {
        setInventory(snap.docs.map((d) => d.data() as InventoryItem));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/inventory`);
        } catch {
          // ignore
        }
      }
    );

    const unsubTx = onSnapshot(
      query(collection(db, 'users', uid, 'transactions'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        setTransactions(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoinTransaction, 'id'>) }))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`);
        } catch {
          // ignore
        }
      }
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'users', uid, 'notifications'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NotificationItem, 'id'>),
        }));
        if (initialNotifsLoadedRef.current) {
          for (const n of list) {
            if (!seenNotifIdsRef.current.has(n.id) && !n.read) {
              notify(`Yangi xabar: ${n.title}`);
            }
          }
        }
        seenNotifIdsRef.current = new Set(list.map((n) => n.id));
        initialNotifsLoadedRef.current = true;
        setNotifications(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/notifications`);
        } catch {
          // ignore
        }
      }
    );

    return () => {
      unsubProf();
      unsubAcc();
      unsubMyGames();
      unsubFavs();
      unsubPurchased();
      unsubInv();
      unsubTx();
      unsubNotifs();
    };
  }, [authReady, uid, notify]);

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.gameId)), [favorites]);
  const purchasedIds = useMemo(() => new Set(purchasedGames.map((p) => p.gameId)), [purchasedGames]);
  const ownedIds = useMemo(() => new Set(inventory.map((i) => i.itemId)), [inventory]);
  const unreadNotifsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );
  const canClaimDaily = Boolean(account && account.lastDailyClaim !== todayKey());

  const handleOpenAuth = () => {
    setAuthError(null);
    setAuthErrorCode(null);
    setAuthModalOpen(true);
  };

  const handleAuthFailure = (err: unknown) => {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : null;
    setAuthErrorCode(code);
    setAuthError(mapFirebaseAuthError(err));
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    setAuthErrorCode(null);
    try {
      const user = await signInWithGoogle();
      await ensureUserDocs(user, user.displayName);
      setAuthModalOpen(false);
      notify(`Xush kelibsiz, ${user.displayName || 'O‘yinchi'}!`);
    } catch (err) {
      handleAuthFailure(err);
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailRegister = async (displayName: string, email: string, password: string) => {
    setSigningIn(true);
    setAuthError(null);
    setAuthErrorCode(null);
    try {
      pendingDisplayNameRef.current = displayName;
      const { user } = await registerWithEmail(displayName, email, password);
      await ensureUserDocs(user, displayName);
      setAuthModalOpen(false);
      notify(`Yangi global akkount ochildi: ${displayName}`);
    } catch (err) {
      pendingDisplayNameRef.current = null;
      handleAuthFailure(err);
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailLogin = async (email: string, password: string) => {
    setSigningIn(true);
    setAuthError(null);
    setAuthErrorCode(null);
    try {
      const user = await signInWithEmail(email, password);
      await ensureUserDocs(user, user.displayName);
      setAuthModalOpen(false);
      notify(`Xush kelibsiz, ${user.displayName || email}!`);
    } catch (err) {
      handleAuthFailure(err);
    } finally {
      setSigningIn(false);
    }
  };

  const handleQuickSignIn = async (displayName: string) => {
    setSigningIn(true);
    setAuthError(null);
    setAuthErrorCode(null);
    try {
      pendingDisplayNameRef.current = displayName;
      const { user } = await signInQuickAnonymous(displayName);
      await ensureUserDocs(user, displayName);
      setAuthModalOpen(false);
      notify(`Tezkor global akkount ochildi: ${displayName}`);
    } catch (err) {
      pendingDisplayNameRef.current = null;
      handleAuthFailure(err);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await firebaseSignOut().catch(() => {});
    notify('Akkountdan chiqdingiz');
    setView('discover');
  };

  const handlePlayGame = async (game: GameRecord) => {
    setPlayingGame(game);
    if (fbUser) {
      getDoc(doc(db, 'games', game.id, 'likes', fbUser.uid))
        .then((snap) => {
          setLikedIds((prev) => {
            const next = new Set(prev);
            if (snap.exists()) next.add(game.id);
            else next.delete(game.id);
            return next;
          });
        })
        .catch(() => {});

      if (game.visibility === 'public') {
        updateDoc(doc(db, 'games', game.id), {
          playsCount: increment(1),
        }).catch(() => {});
      }
    }
  };

  const handleDownloadGame = async (game: GameRecord) => {
    const price = game.price ?? 0;
    const isOwner = Boolean(profile && game.authorId === profile.uid);
    if (price > 0 && !isOwner && !purchasedIds.has(game.id)) {
      notify(`O‘ynash bepul! Yuklab olish uchun "${game.title}" ni ${price} FC ga sotib oling.`);
      setPlayingGame(game);
      return;
    }
    downloadGameToDevice(game);
    notify(`"${game.title}" telefonga oflayn HTML fayl sifatida yuklandi!`);
    if (fbUser && game.visibility === 'public') {
      updateDoc(doc(db, 'games', game.id), {
        downloadsCount: increment(1),
      }).catch(() => {});
      void awardBadgeAndXp(fbUser.uid, 'mobile_pro', 10);
    }
  };

  const handleToggleLike = async (game: GameRecord) => {
    if (!profile || !fbUser) {
      handleOpenAuth();
      return;
    }
    if (game.visibility !== 'public') {
      notify('Faqat ommaviy loyihalarga like bosish mumkin');
      return;
    }
    const likeRef = doc(db, 'games', game.id, 'likes', fbUser.uid);
    const already = likedIds.has(game.id);
    try {
      if (already) {
        await deleteDoc(likeRef);
        await updateDoc(doc(db, 'games', game.id), { likesCount: increment(-1) });
        setLikedIds((prev) => {
          const next = new Set(prev);
          next.delete(game.id);
          return next;
        });
      } else {
        await setDoc(likeRef, { userId: fbUser.uid, createdAt: serverTimestamp() });
        await updateDoc(doc(db, 'games', game.id), { likesCount: increment(1) });
        setLikedIds((prev) => new Set(prev).add(game.id));
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik');
      handleFirestoreError(err, OperationType.WRITE, `games/${game.id}/likes/${fbUser.uid}`);
    }
  };

  const handleToggleFavorite = async (game: GameRecord) => {
    if (!profile || !fbUser) {
      handleOpenAuth();
      return;
    }
    const favRef = doc(db, 'users', fbUser.uid, 'favorites', game.id);
    const already = favoriteIds.has(game.id);
    try {
      if (already) {
        await deleteDoc(favRef);
        if (game.visibility === 'public') {
          await updateDoc(doc(db, 'games', game.id), { favoritesCount: increment(-1) }).catch(() => {});
        }
        notify('Sevimlilardan olib tashlandi');
      } else {
        await setDoc(favRef, {
          gameId: game.id,
          title: game.title.slice(0, 64),
          genre: game.genre.slice(0, 24),
          coverKey: (game.coverKey || 'neon').slice(0, 64),
          authorName: game.authorName.slice(0, 40),
          createdAt: serverTimestamp(),
        });
        if (game.visibility === 'public') {
          await updateDoc(doc(db, 'games', game.id), { favoritesCount: increment(1) }).catch(() => {});
        }
        notify('Sevimlilarga saqlandi!');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik');
      handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}/favorites/${game.id}`);
    }
  };

  const handlePublishGame = async (draft: {
    editingId?: string;
    title: string;
    description: string;
    genre: GameGenre;
    itemType: ContentType;
    sourceMode: SourceMode;
    externalUrl?: string;
    coverKey: string;
    coverDataUrl?: string;
    accentColor: string;
    controlsHint: string;
    visibility: 'public' | 'private';
    mobileReady: boolean;
    price: number;
    qualityScore: number;
    rewardCoins: number;
    code: string;
  }) => {
    if (!profile || !account || !fbUser) {
      handleOpenAuth();
      return;
    }
    const cleanUrl = (draft.externalUrl || '').trim().slice(0, 500);
    const validUrl = cleanUrl && /^https?:\/\/.+/i.test(cleanUrl) ? cleanUrl : '';
    const safeCode =
      draft.code && draft.code.trim().length >= 10
        ? draft.code.slice(0, 180000)
        : fallbackLinkCode(draft.title, validUrl || 'https://example.com');
    const safeCoverData = (draft.coverDataUrl || '').slice(0, 140000);
    const safePrice = Math.max(0, Math.min(5000, Math.floor(draft.price || 0)));
    const safeQuality = Math.max(0, Math.min(100, Math.floor(draft.qualityScore || 0)));
    const safeReward = Math.max(0, Math.min(600, Math.floor(draft.rewardCoins || 0)));

    try {
      if (draft.editingId) {
        const existing = myGames.find((g) => g.id === draft.editingId);
        const nextVersion = (existing?.version ?? 1) + 1;
        await updateDoc(doc(db, 'games', draft.editingId), {
          title: draft.title.trim().slice(0, 64),
          description: draft.description.trim().slice(0, 400),
          genre: draft.genre,
          itemType: draft.itemType,
          sourceMode: draft.sourceMode,
          externalUrl: validUrl,
          coverKey: (draft.coverKey || 'neon').slice(0, 64),
          coverDataUrl: safeCoverData,
          accentColor: (draft.accentColor || '#2563EB').slice(0, 16),
          code: safeCode,
          controlsHint: draft.controlsHint.trim().slice(0, 160),
          visibility: draft.visibility,
          mobileReady: Boolean(draft.mobileReady),
          price: safePrice,
          qualityScore: safeQuality,
          version: nextVersion,
          updatedAt: serverTimestamp(),
        });
        notify(`"${draft.title}" yangilandi (v${nextVersion})!`);
      } else {
        const gid = safeDocId('game');
        await setDoc(doc(db, 'games', gid), {
          id: gid,
          title: draft.title.trim().slice(0, 64),
          description: draft.description.trim().slice(0, 400),
          genre: draft.genre,
          itemType: draft.itemType,
          sourceMode: draft.sourceMode,
          externalUrl: validUrl,
          coverKey: (draft.coverKey || 'neon').slice(0, 64),
          coverDataUrl: safeCoverData,
          accentColor: (draft.accentColor || '#2563EB').slice(0, 16),
          code: safeCode,
          controlsHint: draft.controlsHint.trim().slice(0, 160),
          authorId: fbUser.uid,
          authorName: profile.displayName.slice(0, 40),
          authorHandle: profile.username.slice(0, 24),
          visibility: draft.visibility,
          mobileReady: Boolean(draft.mobileReady),
          price: safePrice,
          qualityScore: safeQuality,
          playsCount: 0,
          likesCount: 0,
          favoritesCount: 0,
          downloadsCount: 0,
          version: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await updateDoc(doc(db, 'publicProfiles', fbUser.uid), {
          gamesCount: increment(1),
          xp: Math.min(10000000, (profile.xp || 0) + 50),
          level: Math.min(999, 1 + Math.floor(((profile.xp || 0) + 50) / 200)),
          badges: profile.badges?.includes('creator')
            ? profile.badges
            : [...(profile.badges || []), 'creator'].slice(0, 40),
          updatedAt: serverTimestamp(),
        }).catch(() => {});

        if (safeReward > 0) {
          await updateDoc(doc(db, 'privateAccounts', fbUser.uid), {
            forgeCoins: Math.min(1000000, account.forgeCoins + safeReward),
            lastDailyClaim: account.lastDailyClaim || '',
            updatedAt: serverTimestamp(),
          }).catch(() => {});

          await addDoc(collection(db, 'users', fbUser.uid, 'transactions'), {
            amount: safeReward,
            type: 'publish',
            description: `Nashr mukofoti: ${draft.title}`.slice(0, 120),
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }

        notify(
          draft.visibility === 'public'
            ? `"${draft.title}" chop etildi — butun dunyoga darhol ko‘rinadi! (+${safeReward} FC)`
            : `"${draft.title}" shaxsiy sifatida saqlandi! (+${safeReward} FC)`
        );
      }
      setStudioInitialGame(null);
      setView('discover');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Chop etishda xatolik');
      handleFirestoreError(err, OperationType.WRITE, 'games');
    }
  };

  const handleSaveProfile = async (patch: Partial<PublicProfile>) => {
    if (!profile || !fbUser) return;
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof patch.username === 'string') {
      const cleaned = patch.username.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 24);
      if (cleaned.length >= 3) cleanPatch.username = cleaned;
    }
    if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
      cleanPatch.displayName = patch.displayName.trim().slice(0, 40);
    }
    if (typeof patch.bio === 'string') cleanPatch.bio = patch.bio.slice(0, 240);
    if (typeof patch.statusMessage === 'string') cleanPatch.statusMessage = patch.statusMessage.slice(0, 100);
    if (typeof patch.country === 'string') cleanPatch.country = patch.country.slice(0, 40);
    if (patch.avatarConfig) cleanPatch.avatarConfig = sanitizeAvatar(patch.avatarConfig);
    if (Array.isArray(patch.equippedItems)) {
      cleanPatch.equippedItems = patch.equippedItems.slice(0, 60);
    }
    try {
      await updateDoc(doc(db, 'publicProfiles', fbUser.uid), cleanPatch);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Profilni saqlashda xatolik');
      handleFirestoreError(err, OperationType.UPDATE, `publicProfiles/${fbUser.uid}`);
    }
  };

  const handleSaveAccount = async (patch: Partial<PrivateAccount>) => {
    if (!account || !fbUser) return;
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.privacyProfile) cleanPatch.privacyProfile = patch.privacyProfile;
    if (patch.privacyMessages) cleanPatch.privacyMessages = patch.privacyMessages;
    if (patch.privacyInventory) cleanPatch.privacyInventory = patch.privacyInventory;
    if (typeof patch.parentalMode === 'boolean') cleanPatch.parentalMode = patch.parentalMode;
    if (typeof patch.soundEnabled === 'boolean') cleanPatch.soundEnabled = patch.soundEnabled;
    if (patch.themeMode === 'light' || patch.themeMode === 'dark') {
      cleanPatch.themeMode = patch.themeMode;
    }
    if (patch.preferredLang === 'uz' || patch.preferredLang === 'en' || patch.preferredLang === 'ru') {
      cleanPatch.preferredLang = patch.preferredLang;
    }
    try {
      await updateDoc(doc(db, 'privateAccounts', fbUser.uid), cleanPatch);
      notify('Sozlamalar saqlandi');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sozlamalarni saqlashda xatolik');
      handleFirestoreError(err, OperationType.UPDATE, `privateAccounts/${fbUser.uid}`);
    }
  };

  const handleClaimDaily = async () => {
    if (!account || !fbUser || !canClaimDaily) return;
    try {
      await updateDoc(doc(db, 'privateAccounts', fbUser.uid), {
        forgeCoins: Math.min(1000000, account.forgeCoins + 100),
        lastDailyClaim: todayKey(),
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'users', fbUser.uid, 'transactions'), {
        amount: 100,
        type: 'daily',
        description: 'Kunlik mukofot bonusi',
        createdAt: serverTimestamp(),
      }).catch(() => {});
      void awardBadgeAndXp(fbUser.uid, 'daily_hero', 15);
      notify('Kunlik mukofot: +100 ForgeCoins qo‘shildi!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik');
      handleFirestoreError(err, OperationType.UPDATE, `privateAccounts/${fbUser.uid}`);
    }
  };

  const handleBuyItem = async (item: ShopCatalogItem) => {
    if (!account || !profile || !fbUser) {
      handleOpenAuth();
      return;
    }
    if (ownedIds.has(item.id)) return;
    if (account.forgeCoins < item.price) {
      notify('ForgeCoins yetarli emas!');
      return;
    }
    try {
      await updateDoc(doc(db, 'privateAccounts', fbUser.uid), {
        forgeCoins: account.forgeCoins - item.price,
        lastDailyClaim: account.lastDailyClaim || '',
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', fbUser.uid, 'inventory', item.id), {
        itemId: item.id,
        name: item.name.slice(0, 60),
        category: item.category,
        price: item.price,
        purchasedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'users', fbUser.uid, 'transactions'), {
        amount: -item.price,
        type: 'shop',
        description: `Do‘kon: ${item.name}`.slice(0, 120),
        createdAt: serverTimestamp(),
      }).catch(() => {});
      void awardBadgeAndXp(fbUser.uid, 'collector', 20);
      notify(`"${item.name}" inventaringizga qo‘shildi!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xarid xatoligi');
      handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}/inventory/${item.id}`);
    }
  };

  const handleBuyGame = async (game: GameRecord) => {
    if (!account || !profile || !fbUser) {
      handleOpenAuth();
      return;
    }
    const price = game.price ?? 0;
    if (price === 0 || game.authorId === profile.uid || purchasedIds.has(game.id)) return;
    if (account.forgeCoins < price) {
      notify(`ForgeCoins yetarli emas (${price} FC kerak).`);
      return;
    }
    try {
      await updateDoc(doc(db, 'privateAccounts', fbUser.uid), {
        forgeCoins: account.forgeCoins - price,
        lastDailyClaim: account.lastDailyClaim || '',
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', fbUser.uid, 'purchasedGames', game.id), {
        gameId: game.id,
        title: game.title.slice(0, 64),
        price,
        authorName: game.authorName.slice(0, 40),
        purchasedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'users', fbUser.uid, 'transactions'), {
        amount: -price,
        type: 'shop',
        description: `Sotib olindi: ${game.title}`.slice(0, 120),
        createdAt: serverTimestamp(),
      }).catch(() => {});
      await addDoc(collection(db, 'users', game.authorId, 'notifications'), {
        title: `Yangi xarid: ${game.title}`.slice(0, 80),
        body: `${profile.displayName} (@${profile.username}) loyihangizni ${price} FC ga sotib oldi!`.slice(0, 200),
        category: 'reward',
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      void awardBadgeAndXp(fbUser.uid, 'buyer', 25);
      notify(`"${game.title}" muvaffaqiyatli sotib olindi! Endi kod va yuklash ochiq.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xarid xatoligi');
      handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}/purchasedGames/${game.id}`);
    }
  };

  const handleEquipItem = async (item: ShopCatalogItem) => {
    if (!profile) return;
    const nextAvatar = { ...profile.avatarConfig };
    if (item.category === 'hat') nextAvatar.hat = item.value;
    if (item.category === 'hair') nextAvatar.hairStyle = item.value;
    if (item.category === 'face') nextAvatar.face = item.value;
    if (item.category === 'accessory') nextAvatar.accessory = item.value;
    if (item.category === 'aura') nextAvatar.aura = item.value;
    if (item.category === 'shirt') nextAvatar.shirtColor = item.value;
    if (item.category === 'pants') nextAvatar.pantsColor = item.value;
    if (item.category === 'shoes') nextAvatar.shoesColor = item.value;
    await handleSaveProfile({ avatarConfig: nextAvatar });
    notify(`"${item.name}" avataringizga taqildi!`);
  };

  const handleToggleGameVisibility = async (game: GameRecord) => {
    const nextVis = game.visibility === 'public' ? 'private' : 'public';
    try {
      await updateDoc(doc(db, 'games', game.id), {
        visibility: nextVis,
        updatedAt: serverTimestamp(),
      });
      notify(nextVis === 'public' ? 'Ommaviy qilindi — hamma ko‘radi!' : 'Yashirildi (faqat siz)');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik');
      handleFirestoreError(err, OperationType.UPDATE, `games/${game.id}`);
    }
  };

  const handleDeleteGame = async (game: GameRecord) => {
    if (!fbUser) return;
    try {
      await deleteDoc(doc(db, 'games', game.id));
      await updateDoc(doc(db, 'publicProfiles', fbUser.uid), {
        gamesCount: Math.max(0, (profile?.gamesCount ?? 1) - 1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      if (playingGame?.id === game.id) setPlayingGame(null);
      if (studioInitialGame?.id === game.id) {
        setStudioInitialGame(null);
        if (view === 'studio') setView('profile');
      }
      notify(`"${game.title}" o‘chirildi`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'O‘chirishda xatolik');
      handleFirestoreError(err, OperationType.DELETE, `games/${game.id}`);
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    if (!fbUser) return;
    try {
      await updateDoc(doc(db, 'users', fbUser.uid, 'notifications', id), { read: true });
    } catch {
      // ignore
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!fbUser) return;
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const n of unread) {
        batch.update(doc(db, 'users', fbUser.uid, 'notifications', n.id), { read: true });
      }
      await batch.commit();
      notify('Barcha xabarlar o‘qildi deb belgilandi');
    } catch {
      // ignore
    }
  };

  const handleDeleteNotification = async (id: string) => {
    if (!fbUser) return;
    try {
      await deleteDoc(doc(db, 'users', fbUser.uid, 'notifications', id));
    } catch {
      // ignore
    }
  };

  const navLinks: { id: AppView; label: string }[] = [
    { id: 'discover', label: t.nav.discover },
    { id: 'studio', label: t.nav.studio },
    { id: 'shop', label: t.nav.shop },
    { id: 'social', label: t.nav.social },
    { id: 'profile', label: t.nav.profile },
  ];

  const appHref = typeof window !== 'undefined' ? window.location.href : '/';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => setView('discover')}
            className="font-display font-bold text-xl tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            BloxForge
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navLinks.map((n) => {
              const active = view === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => setView(n.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-blue-600 text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {n.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={appHref}
              target="_blank"
              rel="noopener noreferrer"
              title={t.nav.openNewWindow}
              aria-label={t.nav.openNewWindow}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
            {profile && account ? (
              <>
                <button
                  onClick={() => {
                    setProfileInitialTab('inbox');
                    setView('profile');
                  }}
                  title="Bildirishnomalar"
                  aria-label="Bildirishnomalar"
                  className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifsCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadNotifsCount > 9 ? '9+' : unreadNotifsCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setView('profile')}
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 tabular-nums"
                >
                  {account.forgeCoins.toLocaleString('uz-UZ')} FC · @{profile.username}
                </button>
              </>
            ) : (
              <button
                onClick={handleOpenAuth}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {t.nav.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {view === 'discover' && (
          <DiscoverView
            games={games}
            profile={profile}
            favoriteIds={favoriteIds}
            purchasedIds={purchasedIds}
            lang={lang}
            onPlay={handlePlayGame}
            onBuyGame={handleBuyGame}
            onDownload={handleDownloadGame}
            onOpenStudio={() => {
              setStudioInitialGame(null);
              setView('studio');
            }}
            loadingGames={loadingGames}
          />
        )}

        {view === 'studio' && (
          <GameStudio
            profile={profile}
            initialGame={studioInitialGame}
            publishedGamesCount={myGames.length}
            lang={lang}
            onPublish={handlePublishGame}
            onDeleteGame={handleDeleteGame}
            onRequireAuth={handleOpenAuth}
            onNotify={notify}
          />
        )}

        {view === 'shop' && (
          <ShopView
            profile={profile}
            account={account}
            ownedIds={ownedIds}
            lang={lang}
            onBuyItem={handleBuyItem}
            onEquipItem={handleEquipItem}
            onRequireAuth={handleOpenAuth}
          />
        )}

        {view === 'social' && (
          <SocialView
            profile={profile}
            lang={lang}
            onRequireAuth={handleOpenAuth}
            onNotify={notify}
          />
        )}

        {view === 'profile' && (
          <ProfileView
            profile={profile}
            account={account}
            allGames={games}
            myGames={myGames}
            purchasedGames={purchasedGames}
            favorites={favorites}
            inventory={inventory}
            transactions={transactions}
            notifications={notifications}
            ownedIds={ownedIds}
            canClaimDaily={canClaimDaily}
            onClaimDaily={handleClaimDaily}
            onSaveProfile={handleSaveProfile}
            onSaveAccount={handleSaveAccount}
            onToggleTheme={setTheme}
            lang={lang}
            onChangeLang={(code) => {
              setLang(code);
              if (account) void handleSaveAccount({ preferredLang: code });
              notify(code === 'uz' ? 'Til: O‘zbekcha' : code === 'en' ? 'Language: English' : 'Язык: Русский');
            }}
            onPlayGame={handlePlayGame}
            onEditGame={(g) => {
              setStudioInitialGame(g);
              setView('studio');
            }}
            onDownloadGame={handleDownloadGame}
            onToggleGameVisibility={handleToggleGameVisibility}
            onDeleteGame={handleDeleteGame}
            onMarkNotificationRead={handleMarkNotificationRead}
            onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
            onDeleteNotification={handleDeleteNotification}
            initialTab={profileInitialTab}
            onConsumeInitialTab={() => setProfileInitialTab(null)}
            onSignIn={handleOpenAuth}
            onSignOut={handleSignOut}
            onOpenShop={() => setView('shop')}
            onNotify={notify}
          />
        )}
      </main>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5">
        {navLinks.map((n) => (
          <button
            key={n.id}
            onClick={() => setView(n.id)}
            className={`relative text-[11px] font-semibold flex items-center justify-center ${
              view === n.id
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {n.label}
            {n.id === 'profile' && unreadNotifsCount > 0 && (
              <span className="ml-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold inline-flex items-center justify-center tabular-nums">
                {unreadNotifsCount > 9 ? '9+' : unreadNotifsCount}
              </span>
            )}
          </button>
        ))}
      </nav>

      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-[1320px] mx-auto px-6 py-5 flex items-center justify-between text-xs text-slate-500">
          <span>© {new Date().getFullYear()} {t.footer.tagline}</span>
          <div className="flex items-center gap-5">
            <a
              href={appHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {t.footer.openNewWindow}
            </a>
            <button onClick={() => setView('discover')} className="hover:text-slate-900 dark:hover:text-white">
              {t.nav.discover}
            </button>
            <button onClick={() => setView('studio')} className="hover:text-slate-900 dark:hover:text-white">
              {t.nav.studio}
            </button>
            <button onClick={() => setView('profile')} className="hover:text-slate-900 dark:hover:text-white">
              {t.nav.profile}
            </button>
          </div>
        </div>
      </footer>

      {playingGame && (
        <GamePlayerModal
          game={playingGame}
          profile={profile}
          userCoins={account?.forgeCoins ?? 0}
          lang={lang}
          isLiked={likedIds.has(playingGame.id)}
          isFavorited={favoriteIds.has(playingGame.id)}
          isPurchased={purchasedIds.has(playingGame.id)}
          onClose={() => setPlayingGame(null)}
          onToggleLike={handleToggleLike}
          onToggleFavorite={handleToggleFavorite}
          onBuyGame={handleBuyGame}
          onDeleteGame={handleDeleteGame}
          onDownload={handleDownloadGame}
          onRemix={(g) => {
            setPlayingGame(null);
            setStudioInitialGame(g);
            setView('studio');
          }}
          onRequireAuth={handleOpenAuth}
          onNotify={notify}
        />
      )}

      <AuthModal
        open={authModalOpen}
        busy={signingIn}
        error={authError}
        errorCode={authErrorCode}
        onClose={() => setAuthModalOpen(false)}
        onClearError={() => {
          setAuthError(null);
          setAuthErrorCode(null);
        }}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailRegister={handleEmailRegister}
        onEmailLogin={handleEmailLogin}
        onQuickSignIn={handleQuickSignIn}
      />

      {toast && (
        <div className="fixed bottom-16 md:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <OfflineBanner />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
