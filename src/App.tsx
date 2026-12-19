import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { AlertTriangle, Bell, Copy, ExternalLink, RefreshCw, X } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  getAuthErrorDetails,
  googleProvider,
  handleFirestoreError,
  isRunningInIframe,
  makeSafeId,
  OperationType,
  testConnection,
  type AuthErrorDetails,
} from './lib/firebase';
import { downloadGameToDevice } from './lib/downloadGame';
import { TRANSLATIONS } from './lib/i18n';
import { DEFAULT_AVATAR, type ShopCatalogItem } from './data/catalog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DiscoverView } from './components/DiscoverView';
import { GamePlayerModal } from './components/GamePlayerModal';
import { GameStudio } from './components/GameStudio';
import { ShopView } from './components/ShopView';
import { SocialView } from './components/SocialView';
import { ProfileView } from './components/ProfileView';
import { OfflineBanner } from './components/PWAInstallButton';
import type {
  AppView,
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

function getTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function makeUsername(user: User): string {
  const base = (user.email?.split('@')[0] || user.displayName || 'player')
    .replace(/[^a-zA-Z0-9_]/g, '')
    .slice(0, 16);
  const suffix = user.uid.slice(0, 4).replace(/[^a-zA-Z0-9]/g, 'x');
  const full = `${base || 'player'}_${suffix}`;
  return full.length < 3 ? `player_${suffix}` : full.slice(0, 24);
}

function AppInner() {
  const [view, setView] = useState<AppView>('discover');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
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
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorDetails | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const seenNotifsRef = useRef<Set<string>>(new Set());
  const notifsReadyRef = useRef(false);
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
  const initialThemeRef = useRef<'light' | 'dark'>(theme);
  const initialLangRef = useRef<LangCode>(lang);

  const t = TRANSLATIONS[lang];

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('bf_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('bf_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    testConnection();
  }, []);

  // Real-time global public games feed — visible worldwide immediately without refresh
  useEffect(() => {
    setLoadingGames(true);
    const q = query(collection(db, 'games'), where('visibility', '==', 'public'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<GameRecord, 'id'>) }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setGames(list);
        setLoadingGames(false);
        setPlayingGame((curr) => {
          if (!curr) return null;
          const updated = list.find((g) => g.id === curr.id);
          return updated ? updated : curr;
        });
      },
      (err) => {
        console.warn('Public games live listener error:', err);
        setLoadingGames(false);
      }
    );
    return () => unsub();
  }, []);

  const loadUserWorkspace = useCallback(async (u: User) => {
    const pubRef = doc(db, 'publicProfiles', u.uid);
    const privRef = doc(db, 'privateAccounts', u.uid);

    let pubSnap = await getDoc(pubRef);
    let privSnap = await getDoc(privRef);

    if (!pubSnap.exists()) {
      const newProfile: PublicProfile = {
        uid: u.uid,
        username: makeUsername(u),
        displayName: (u.displayName || 'BloxForge O‘yinchisi').slice(0, 40),
        bio: '',
        statusMessage: '',
        country: 'O‘zbekiston',
        avatarConfig: DEFAULT_AVATAR,
        level: 1,
        xp: 0,
        gamesCount: 0,
        friendsCount: 0,
        badges: [],
        equippedItems: [],
      };
      try {
        await setDoc(pubRef, {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `publicProfiles/${u.uid}`);
      }
      pubSnap = await getDoc(pubRef);
    }

    if (!privSnap.exists()) {
      const newAcc: PrivateAccount = {
        uid: u.uid,
        email: (u.email || '').slice(0, 160),
        forgeCoins: 0,
        lastDailyClaim: '',
        privacyProfile: 'public',
        privacyMessages: 'friends',
        privacyInventory: 'public',
        parentalMode: false,
        soundEnabled: true,
        themeMode: initialThemeRef.current,
        preferredLang: initialLangRef.current,
      };
      try {
        await setDoc(privRef, { ...newAcc, updatedAt: serverTimestamp() });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `privateAccounts/${u.uid}`);
      }
      privSnap = await getDoc(privRef);
    }

    const loadedProfile = pubSnap.data() as PublicProfile;
    const loadedAccount = privSnap.data() as PrivateAccount;
    setProfile(loadedProfile);
    setAccount(loadedAccount);
    if (loadedAccount.themeMode) setTheme(loadedAccount.themeMode);
    if (
      loadedAccount.preferredLang === 'uz' ||
      loadedAccount.preferredLang === 'en' ||
      loadedAccount.preferredLang === 'ru'
    ) {
      setLang(loadedAccount.preferredLang);
    }

    const [myGamesSnap, favSnap, purchasedSnap, invSnap, txSnap] = await Promise.all([
      getDocs(query(collection(db, 'games'), where('authorId', '==', u.uid), limit(50))),
      getDocs(query(collection(db, 'users', u.uid, 'favorites'), limit(50))),
      getDocs(query(collection(db, 'users', u.uid, 'purchasedGames'), limit(50))),
      getDocs(query(collection(db, 'users', u.uid, 'inventory'), limit(50))),
      getDocs(query(collection(db, 'users', u.uid, 'transactions'), limit(30))),
    ]);

    setMyGames(
      myGamesSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<GameRecord, 'id'>) }))
        .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt))
    );
    setFavorites(favSnap.docs.map((d) => d.data() as FavoriteGame));
    setPurchasedGames(purchasedSnap.docs.map((d) => d.data() as PurchasedGame));
    setInventory(invSnap.docs.map((d) => d.data() as InventoryItem));
    setTransactions(
      txSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoinTransaction, 'id'>) }))
    );
  }, []);

  // Real-time notifications listener for the signed-in user/developer
  useEffect(() => {
    seenNotifsRef.current = new Set();
    notifsReadyRef.current = false;
    if (!user) {
      setNotifications([]);
      return;
    }
    const q = query(collection(db, 'users', user.uid, 'notifications'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));

        if (!notifsReadyRef.current) {
          seenNotifsRef.current = new Set(list.map((n) => n.id));
          notifsReadyRef.current = true;
        } else {
          const fresh = list.find((n) => !seenNotifsRef.current.has(n.id) && !n.read);
          list.forEach((n) => seenNotifsRef.current.add(n.id));
          if (fresh) {
            notify(`Yangi xabar: ${fresh.title}`);
          }
        }
        setNotifications(list);
      },
      (err) => {
        console.warn('Notifications live listener error:', err);
      }
    );
    return () => unsub();
  }, [user, notify]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        try {
          await loadUserWorkspace(u);
        } catch (err) {
          console.error('Account load failed:', err);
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
      }
    });
    return unsub;
  }, [loadUserWorkspace]);

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.gameId)), [favorites]);
  const purchasedIds = useMemo(() => new Set(purchasedGames.map((p) => p.gameId)), [purchasedGames]);
  const ownedIds = useMemo(() => new Set(inventory.map((i) => i.itemId)), [inventory]);
  const unreadNotifsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );
  const canClaimDaily = Boolean(account && account.lastDailyClaim !== todayKey());

  useEffect(() => {
    void getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          notify('Akkountga muvaffaqiyatli kirdingiz!');
        }
      })
      .catch((err) => {
        console.error('Redirect auth error:', err);
        setAuthError(getAuthErrorDetails(err));
      });
  }, [notify]);

  const handleRedirectSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      console.error('Redirect start error:', err);
      const details = getAuthErrorDetails(err);
      setAuthError(details);
      notify(details.title);
      setSigningIn(false);
    }
  };

  const handleSignIn = async () => {
    if (signingIn) return;
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Akkountga muvaffaqiyatli kirdingiz!');
    } catch (err) {
      console.error('Auth error:', err);
      const details = getAuthErrorDetails(err);
      if (details.code === 'auth/popup-blocked' && !isRunningInIframe()) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          console.error('Fallback redirect error:', redirectErr);
          const rd = getAuthErrorDetails(redirectErr);
          setAuthError(rd);
          notify(rd.title);
          return;
        }
      }
      setAuthError(details);
      notify(details.title);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    notify('Akkountdan chiqdingiz');
    setView('discover');
  };

  const grantBadge = async (badgeId: string) => {
    if (!profile || profile.badges.includes(badgeId)) return;
    const nextBadges = [...profile.badges, badgeId].slice(0, 40);
    await updateDoc(doc(db, 'publicProfiles', profile.uid), {
      badges: nextBadges,
      updatedAt: serverTimestamp(),
    });
    setProfile((p) => (p ? { ...p, badges: nextBadges } : p));
  };

  const handlePlayGame = async (game: GameRecord) => {
    setPlayingGame(game);
    if (!profile) return;

    try {
      const likeSnap = await getDoc(doc(db, 'games', game.id, 'likes', profile.uid));
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (likeSnap.exists()) next.add(game.id);
        else next.delete(game.id);
        return next;
      });
    } catch (err) {
      console.warn('Like status check skip:', err);
    }

    if (game.visibility === 'public') {
      try {
        await updateDoc(doc(db, 'games', game.id), { playsCount: increment(1) });
        setGames((prev) =>
          prev.map((g) => (g.id === game.id ? { ...g, playsCount: g.playsCount + 1 } : g))
        );
        setMyGames((prev) =>
          prev.map((g) => (g.id === game.id ? { ...g, playsCount: g.playsCount + 1 } : g))
        );
        setPlayingGame((curr) =>
          curr && curr.id === game.id ? { ...curr, playsCount: curr.playsCount + 1 } : curr
        );
      } catch (err) {
        console.warn('Play count skip:', err);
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
    if (profile) {
      try {
        await grantBadge('mobile_pro');
        if (game.visibility === 'public') {
          await updateDoc(doc(db, 'games', game.id), { downloadsCount: increment(1) });
          setGames((prev) =>
            prev.map((g) => (g.id === game.id ? { ...g, downloadsCount: g.downloadsCount + 1 } : g))
          );
          setPlayingGame((curr) =>
            curr && curr.id === game.id
              ? { ...curr, downloadsCount: curr.downloadsCount + 1 }
              : curr
          );
        }
      } catch (err) {
        console.warn('Download stat skip:', err);
      }
    }
  };

  const handleToggleLike = async (game: GameRecord) => {
    if (!profile) {
      handleSignIn();
      return;
    }
    if (game.visibility !== 'public') {
      notify('Faqat ommaviy loyihalarga like bosish mumkin');
      return;
    }
    const already = likedIds.has(game.id);
    const nextSet = new Set(likedIds);
    already ? nextSet.delete(game.id) : nextSet.add(game.id);
    setLikedIds(nextSet);

    try {
      const ref = doc(db, 'games', game.id, 'likes', profile.uid);
      const delta = already ? -1 : 1;
      const nextCount = Math.max(0, game.likesCount + delta);
      if (already) {
        await deleteDoc(ref);
        if (game.likesCount > 0) {
          await updateDoc(doc(db, 'games', game.id), { likesCount: increment(-1) });
        }
      } else {
        await setDoc(ref, { userId: profile.uid, createdAt: serverTimestamp() });
        await updateDoc(doc(db, 'games', game.id), { likesCount: increment(1) });
      }
      setGames((prev) => prev.map((g) => (g.id === game.id ? { ...g, likesCount: nextCount } : g)));
      setMyGames((prev) => prev.map((g) => (g.id === game.id ? { ...g, likesCount: nextCount } : g)));
      setPlayingGame((curr) =>
        curr && curr.id === game.id ? { ...curr, likesCount: nextCount } : curr
      );
    } catch (err) {
      setLikedIds((prev) => {
        const revert = new Set(prev);
        already ? revert.add(game.id) : revert.delete(game.id);
        return revert;
      });
      handleFirestoreError(err, OperationType.WRITE, `games/${game.id}/likes/${profile.uid}`);
    }
  };

  const handleToggleFavorite = async (game: GameRecord) => {
    if (!profile) {
      handleSignIn();
      return;
    }
    const already = favoriteIds.has(game.id);
    const favRef = doc(db, 'users', profile.uid, 'favorites', game.id);
    try {
      if (already) {
        await deleteDoc(favRef);
        setFavorites((prev) => prev.filter((f) => f.gameId !== game.id));
        if (game.visibility === 'public' && game.favoritesCount > 0) {
          await updateDoc(doc(db, 'games', game.id), { favoritesCount: increment(-1) });
        }
        notify('Sevimlilardan olib tashlandi');
      } else {
        const entry: FavoriteGame = {
          gameId: game.id,
          title: game.title.slice(0, 64),
          genre: game.genre,
          coverKey: game.coverKey,
          authorName: game.authorName.slice(0, 40),
        };
        await setDoc(favRef, { ...entry, createdAt: serverTimestamp() });
        setFavorites((prev) => [entry, ...prev]);
        if (game.visibility === 'public') {
          await updateDoc(doc(db, 'games', game.id), { favoritesCount: increment(1) });
        }
        notify('Sevimlilarga saqlandi!');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${profile.uid}/favorites/${game.id}`);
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
    if (!profile || !account) return;
    const isEdit = Boolean(draft.editingId);
    const gid = draft.editingId || makeSafeId('game');
    const path = `games/${gid}`;
    const cleanPrice = Math.max(0, Math.min(5000, Math.floor(draft.price || 0)));
    const cleanScore = Math.max(0, Math.min(100, Math.floor(draft.qualityScore || 0)));
    const safeCoverDataUrl =
      draft.coverDataUrl && draft.coverDataUrl.length <= 140000 ? draft.coverDataUrl : '';
    const safeExternalUrl =
      draft.sourceMode === 'link' && draft.externalUrl ? draft.externalUrl.slice(0, 500) : '';

    try {
      if (isEdit) {
        const existing = myGames.find((g) => g.id === gid);
        const nextVer = (existing?.version || 1) + 1;
        await updateDoc(doc(db, 'games', gid), {
          title: draft.title,
          description: draft.description,
          genre: draft.genre,
          itemType: draft.itemType,
          sourceMode: draft.sourceMode,
          externalUrl: safeExternalUrl,
          coverKey: draft.coverKey,
          coverDataUrl: safeCoverDataUrl,
          accentColor: draft.accentColor,
          controlsHint: draft.controlsHint,
          visibility: draft.visibility,
          mobileReady: draft.mobileReady,
          price: cleanPrice,
          qualityScore: cleanScore,
          code: draft.code,
          version: nextVer,
          updatedAt: serverTimestamp(),
        });
        notify(`"${draft.title}" yangilandi (v${nextVer})!`);
      } else {
        const gamePayload: Record<string, unknown> = {
          id: gid,
          title: draft.title,
          description: draft.description,
          genre: draft.genre,
          itemType: draft.itemType,
          sourceMode: draft.sourceMode,
          externalUrl: safeExternalUrl,
          coverKey: draft.coverKey,
          accentColor: draft.accentColor,
          code: draft.code,
          controlsHint: draft.controlsHint,
          authorId: profile.uid,
          authorName: profile.displayName.slice(0, 40),
          authorHandle: profile.username.slice(0, 24),
          visibility: draft.visibility,
          mobileReady: draft.mobileReady,
          price: cleanPrice,
          qualityScore: cleanScore,
          playsCount: 0,
          likesCount: 0,
          favoritesCount: 0,
          downloadsCount: 0,
          version: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (safeCoverDataUrl) {
          gamePayload.coverDataUrl = safeCoverDataUrl;
        }
        await setDoc(doc(db, 'games', gid), gamePayload);

        const reward = Math.min(500, Math.max(20, Math.floor(draft.rewardCoins || 20)));
        const xpGain = Math.max(40, cleanScore);
        const nextCoins = account.forgeCoins + reward;
        const nextXp = profile.xp + xpGain;
        const nextLevel = Math.floor(nextXp / 200) + 1;
        const txId = makeSafeId('tx');
        const txDesc = `Chop etildi (${cleanScore}/100): ${draft.title}`.slice(0, 120);
        await Promise.all([
          updateDoc(doc(db, 'privateAccounts', profile.uid), {
            forgeCoins: nextCoins,
            updatedAt: serverTimestamp(),
          }),
          updateDoc(doc(db, 'publicProfiles', profile.uid), {
            gamesCount: increment(1),
            xp: nextXp,
            level: nextLevel,
            updatedAt: serverTimestamp(),
          }),
          setDoc(doc(db, 'users', profile.uid, 'transactions', txId), {
            amount: reward,
            type: 'publish',
            description: txDesc,
            createdAt: serverTimestamp(),
          }),
        ]);
        await grantBadge('creator');
        setAccount((a) => (a ? { ...a, forgeCoins: nextCoins } : a));
        setProfile((p) =>
          p ? { ...p, gamesCount: p.gamesCount + 1, xp: nextXp, level: nextLevel } : p
        );
        setTransactions((prev) => [
          {
            id: txId,
            amount: reward,
            type: 'publish',
            description: txDesc,
          },
          ...prev,
        ]);
        notify(
          draft.visibility === 'public'
            ? `"${draft.title}" chop etildi — butun dunyoga darhol ko‘rinadi! (+${reward} FC)`
            : `"${draft.title}" shaxsiy sifatida saqlandi! (+${reward} FC)`
        );
      }

      if (user) {
        const mySnap = await getDocs(
          query(collection(db, 'games'), where('authorId', '==', user.uid), limit(50))
        );
        setMyGames(
          mySnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<GameRecord, 'id'>) }))
            .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt))
        );
      }
      setStudioInitialGame(null);
      setView('discover');
    } catch (err) {
      handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const handleSaveProfile = async (patch: Partial<PublicProfile>) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, 'publicProfiles', profile.uid), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      setProfile((p) => (p ? { ...p, ...patch } : p));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `publicProfiles/${profile.uid}`);
    }
  };

  const handleSaveAccount = async (patch: Partial<PrivateAccount>) => {
    if (!account) return;
    try {
      await updateDoc(doc(db, 'privateAccounts', account.uid), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      setAccount((a) => (a ? { ...a, ...patch } : a));
      notify('Sozlamalar saqlandi');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `privateAccounts/${account.uid}`);
    }
  };

  const handleClaimDaily = async () => {
    if (!account || !profile || !canClaimDaily) return;
    const nextCoins = account.forgeCoins + 100;
    const today = todayKey();
    const txId = makeSafeId('tx');
    try {
      await Promise.all([
        updateDoc(doc(db, 'privateAccounts', account.uid), {
          forgeCoins: nextCoins,
          lastDailyClaim: today,
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'users', account.uid, 'transactions', txId), {
          amount: 100,
          type: 'daily',
          description: 'Kunlik kirish bonusi',
          createdAt: serverTimestamp(),
        }),
      ]);
      await grantBadge('daily_hero');
      setAccount({ ...account, forgeCoins: nextCoins, lastDailyClaim: today });
      setTransactions((prev) => [
        { id: txId, amount: 100, type: 'daily', description: 'Kunlik kirish bonusi' },
        ...prev,
      ]);
      notify('Kunlik mukofot: +100 ForgeCoins qo‘shildi!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `privateAccounts/${account.uid}`);
    }
  };

  const handleBuyItem = async (item: ShopCatalogItem) => {
    if (!account || !profile) return;
    if (account.forgeCoins < item.price) {
      notify('ForgeCoins yetarli emas! O‘yin chop eting yoki kunlik bonus oling.');
      return;
    }
    const nextCoins = account.forgeCoins - item.price;
    const txId = makeSafeId('tx');
    try {
      await Promise.all([
        updateDoc(doc(db, 'privateAccounts', account.uid), {
          forgeCoins: nextCoins,
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'users', account.uid, 'inventory', item.id), {
          itemId: item.id,
          name: item.name,
          category: item.category,
          price: item.price,
          purchasedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'users', account.uid, 'transactions', txId), {
          amount: -item.price,
          type: 'shop',
          description: `Xarid: ${item.name}`,
          createdAt: serverTimestamp(),
        }),
      ]);
      await grantBadge('collector');
      setAccount({ ...account, forgeCoins: nextCoins });
      setInventory((prev) => [
        { itemId: item.id, name: item.name, category: item.category, price: item.price },
        ...prev,
      ]);
      setTransactions((prev) => [
        { id: txId, amount: -item.price, type: 'shop', description: `Xarid: ${item.name}` },
        ...prev,
      ]);
      notify(`"${item.name}" inventaringizga qo‘shildi!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${account.uid}/inventory/${item.id}`);
    }
  };

  const handleBuyGame = async (game: GameRecord) => {
    if (!account || !profile) {
      handleSignIn();
      return;
    }
    const price = Math.max(0, Math.min(5000, Math.floor(game.price ?? 0)));
    if (price === 0 || game.authorId === profile.uid || purchasedIds.has(game.id)) {
      return;
    }
    if (account.forgeCoins < price) {
      notify('ForgeCoins yetarli emas! Ko‘proq va sifatliroq o‘yinlar yarating.');
      return;
    }
    const nextCoins = account.forgeCoins - price;
    const txId = makeSafeId('tx');
    const txDesc = `Xarid: ${game.title}`.slice(0, 120);
    try {
      await Promise.all([
        updateDoc(doc(db, 'privateAccounts', account.uid), {
          forgeCoins: nextCoins,
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'users', account.uid, 'purchasedGames', game.id), {
          gameId: game.id,
          title: game.title.slice(0, 64),
          price,
          authorName: game.authorName.slice(0, 40),
          purchasedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'users', account.uid, 'transactions', txId), {
          amount: -price,
          type: 'shop',
          description: txDesc,
          createdAt: serverTimestamp(),
        }),
      ]);
      await grantBadge('buyer');
      // Notify game creator about the purchase
      if (game.authorId && game.authorId !== profile.uid) {
        try {
          await setDoc(doc(db, 'users', game.authorId, 'notifications', makeSafeId('nt')), {
            title: `${game.title.slice(0, 48)}: sotib olindi!`.slice(0, 80),
            body: `${profile.displayName} (@${profile.username}) ${price} FC ga sotib oldi.`.slice(0, 200),
            category: 'reward',
            read: false,
            createdAt: serverTimestamp(),
          });
        } catch (nErr) {
          console.error('Owner purchase notification error:', nErr);
        }
      }
      setAccount({ ...account, forgeCoins: nextCoins });
      setPurchasedGames((prev) => [
        {
          gameId: game.id,
          title: game.title.slice(0, 64),
          price,
          authorName: game.authorName.slice(0, 40),
        },
        ...prev,
      ]);
      setTransactions((prev) => [
        { id: txId, amount: -price, type: 'shop', description: txDesc },
        ...prev,
      ]);
      notify(`"${game.title}" muvaffaqiyatli sotib olindi! Endi kod va yuklash ochiq.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${account.uid}/purchasedGames/${game.id}`);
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
      setMyGames((prev) =>
        prev.map((g) => (g.id === game.id ? { ...g, visibility: nextVis } : g))
      );
      notify(nextVis === 'public' ? 'Ommaviy qilindi — hamma ko‘radi!' : 'Yashirildi (faqat siz)');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `games/${game.id}`);
    }
  };

  const handleDeleteGame = async (game: GameRecord) => {
    try {
      await deleteDoc(doc(db, 'games', game.id));
      setMyGames((prev) => prev.filter((g) => g.id !== game.id));
      setGames((prev) => prev.filter((g) => g.id !== game.id));
      if (playingGame?.id === game.id) {
        setPlayingGame(null);
      }
      if (studioInitialGame?.id === game.id) {
        setStudioInitialGame(null);
        if (view === 'studio') setView('profile');
      }
      if (profile && game.authorId === profile.uid && profile.gamesCount > 0) {
        const nextCount = Math.max(0, profile.gamesCount - 1);
        updateDoc(doc(db, 'publicProfiles', profile.uid), {
          gamesCount: nextCount,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        setProfile((p) => (p ? { ...p, gamesCount: nextCount } : p));
      }
      notify(`"${game.title}" o‘chirildi`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `games/${game.id}`);
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, 'users', profile.uid, 'notifications', id), { read: true });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}/notifications/${id}`);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    if (!profile) return;
    try {
      await deleteDoc(doc(db, 'users', profile.uid, 'notifications', id));
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${profile.uid}/notifications/${id}`);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!profile) return;
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, 'users', profile.uid, 'notifications', n.id), { read: true });
      });
      await batch.commit();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      notify('Barcha xabarlar o‘qildi deb belgilandi');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}/notifications`);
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
            {authReady && profile && account ? (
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
                onClick={handleSignIn}
                disabled={signingIn}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {signingIn ? '...' : t.nav.signIn}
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
            onRequireAuth={handleSignIn}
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
            onRequireAuth={handleSignIn}
          />
        )}

        {view === 'social' && (
          <SocialView
            profile={profile}
            lang={lang}
            onRequireAuth={handleSignIn}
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
            onSignIn={handleSignIn}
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
          onRequireAuth={handleSignIn}
          onNotify={notify}
        />
      )}

      {authError && (
        <div className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  {authError.title}
                </h3>
              </div>
              <button
                onClick={() => setAuthError(null)}
                aria-label="Yopish"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {authError.message}
            </p>

            {authError.isUnauthorizedDomain && authError.hostname && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                <div className="text-[11px] font-semibold text-slate-500">
                  Firebase Authorized domains’ga qo‘shiladigan domen:
                </div>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-mono text-slate-900 dark:text-white break-all">
                    {authError.hostname}
                  </code>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(authError.hostname).catch(() => {});
                      notify('Domen nusxalandi!');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-600 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Nusxalash
                  </button>
                </div>
                <a
                  href={authError.consoleAuthUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Firebase Console sozlamalarini ochish
                </a>
              </div>
            )}

            <div className="text-[11px] font-mono text-slate-400">
              Xatolik kodi: {authError.code}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                onClick={handleSignIn}
                disabled={signingIn}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Qayta urinish
              </button>
              {authError.canTryRedirect && !isRunningInIframe() && (
                <button
                  onClick={handleRedirectSignIn}
                  disabled={signingIn}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold disabled:opacity-60"
                >
                  Redirect orqali kirish
                </button>
              )}
              <a
                href={appHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Yangi oynada ochish
              </a>
            </div>
          </div>
        </div>
      )}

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
