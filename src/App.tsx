import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, ExternalLink } from 'lucide-react';
import { apiRequest, openRealtimeStream, setSessionToken } from './lib/api';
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

interface WorkspaceResponse {
  token?: string;
  profile: PublicProfile;
  account: PrivateAccount;
  myGames: GameRecord[];
  favorites: FavoriteGame[];
  purchasedGames: PurchasedGame[];
  inventory: InventoryItem[];
  transactions: CoinTransaction[];
  notifications: NotificationItem[];
}

function AppInner() {
  const [view, setView] = useState<AppView>('discover');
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
  const [toast, setToast] = useState<string | null>(null);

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

  const fetchPublicGames = useCallback(async () => {
    try {
      const res = await apiRequest<{ games: GameRecord[] }>('/api/games');
      setGames(res.games);
      setPlayingGame((curr) => {
        if (!curr) return null;
        return res.games.find((g) => g.id === curr.id) || curr;
      });
    } catch (err) {
      console.warn('Public games fetch error:', err);
    } finally {
      setLoadingGames(false);
    }
  }, []);

  useEffect(() => {
    void fetchPublicGames();
  }, [fetchPublicGames]);

  // Real-time SSE stream for global games & live developer notifications
  useEffect(() => {
    let active = true;
    let closeStream: (() => void) | null = null;
    void openRealtimeStream({
      games_updated: () => {
        void fetchPublicGames();
      },
      notification: (payload) => {
        const note = payload as NotificationItem;
        if (!note || !note.id) return;
        setNotifications((prev) =>
          prev.some((n) => n.id === note.id) ? prev : [note, ...prev]
        );
        notify(`Yangi xabar: ${note.title}`);
      },
    }).then((unsub) => {
      if (active) closeStream = unsub;
      else unsub();
    });
    return () => {
      active = false;
      closeStream?.();
    };
  }, [profile?.uid, fetchPublicGames, notify]);

  const applyWorkspace = (data: WorkspaceResponse) => {
    if (data.token) {
      setSessionToken(data.token);
    }
    setProfile(data.profile);
    setAccount(data.account);
    setMyGames(data.myGames);
    setFavorites(data.favorites);
    setPurchasedGames(data.purchasedGames);
    setInventory(data.inventory);
    setTransactions(data.transactions);
    setNotifications(data.notifications);
    if (data.account.themeMode) setTheme(data.account.themeMode);
    if (
      data.account.preferredLang === 'uz' ||
      data.account.preferredLang === 'en' ||
      data.account.preferredLang === 'ru'
    ) {
      setLang(data.account.preferredLang);
    }
  };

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
    setAuthModalOpen(true);
  };

  const handleQuickSignIn = async (displayName: string) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const data = await apiRequest<WorkspaceResponse>('/api/auth/quick', {
        method: 'POST',
        body: { displayName },
      });
      applyWorkspace(data);
      setAuthModalOpen(false);
      notify(`Xush kelibsiz, ${data.profile.displayName}! Endi baza va chat ochiq.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Kirishda xatolik');
    } finally {
      setSigningIn(false);
    }
  };

  const handleRegister = async (
    displayName: string,
    username: string,
    email: string,
    password: string
  ) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const data = await apiRequest<WorkspaceResponse>('/api/auth/register', {
        method: 'POST',
        body: { displayName, username, email, password },
      });
      applyWorkspace(data);
      setAuthModalOpen(false);
      notify(`Yangi global akkount ochildi: @${data.profile.username}`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Ro‘yxatdan o‘tishda xatolik');
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogin = async (identifier: string, password: string) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const data = await apiRequest<WorkspaceResponse>('/api/auth/login', {
        method: 'POST',
        body: { identifier, password },
      });
      applyWorkspace(data);
      setAuthModalOpen(false);
      notify(`Xush kelibsiz, ${data.profile.displayName}!`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login yoki parol noto‘g‘ri');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setSessionToken(null);
    setProfile(null);
    setAccount(null);
    setMyGames([]);
    setFavorites([]);
    setPurchasedGames([]);
    setInventory([]);
    setTransactions([]);
    setNotifications([]);
    setLikedIds(new Set());
    notify('Akkountdan chiqdingiz');
    setView('discover');
  };

  const handlePlayGame = async (game: GameRecord) => {
    setPlayingGame(game);
    if (profile) {
      apiRequest<{ liked: boolean }>(`/api/games/${game.id}/liked`)
        .then((r) => {
          setLikedIds((prev) => {
            const next = new Set(prev);
            if (r.liked) next.add(game.id);
            else next.delete(game.id);
            return next;
          });
        })
        .catch(() => {});
    }
    if (game.visibility === 'public') {
      apiRequest<{ game: GameRecord }>(`/api/games/${game.id}/play`, { method: 'POST' })
        .then((r) => {
          setGames((prev) => prev.map((g) => (g.id === game.id ? r.game : g)));
          setMyGames((prev) => prev.map((g) => (g.id === game.id ? r.game : g)));
          setPlayingGame((curr) => (curr && curr.id === game.id ? r.game : curr));
        })
        .catch(() => {});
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
    apiRequest<{ game: GameRecord; profile: PublicProfile | null }>(
      `/api/games/${game.id}/download`,
      { method: 'POST' }
    )
      .then((r) => {
        if (r.profile) setProfile(r.profile);
        setGames((prev) => prev.map((g) => (g.id === game.id ? r.game : g)));
        setPlayingGame((curr) => (curr && curr.id === game.id ? r.game : curr));
      })
      .catch(() => {});
  };

  const handleToggleLike = async (game: GameRecord) => {
    if (!profile) {
      handleOpenAuth();
      return;
    }
    if (game.visibility !== 'public') {
      notify('Faqat ommaviy loyihalarga like bosish mumkin');
      return;
    }
    try {
      const r = await apiRequest<{ liked: boolean; likesCount: number }>(
        `/api/games/${game.id}/like`,
        { method: 'POST' }
      );
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (r.liked) next.add(game.id);
        else next.delete(game.id);
        return next;
      });
      setGames((prev) => prev.map((g) => (g.id === game.id ? { ...g, likesCount: r.likesCount } : g)));
      setMyGames((prev) => prev.map((g) => (g.id === game.id ? { ...g, likesCount: r.likesCount } : g)));
      setPlayingGame((curr) =>
        curr && curr.id === game.id ? { ...curr, likesCount: r.likesCount } : curr
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const handleToggleFavorite = async (game: GameRecord) => {
    if (!profile) {
      handleOpenAuth();
      return;
    }
    try {
      const r = await apiRequest<{ favorited: boolean; favorites: FavoriteGame[] }>(
        `/api/games/${game.id}/favorite`,
        { method: 'POST' }
      );
      setFavorites(r.favorites);
      notify(r.favorited ? 'Sevimlilarga saqlandi!' : 'Sevimlilardan olib tashlandi');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik');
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
    if (!profile || !account) {
      handleOpenAuth();
      return;
    }
    try {
      if (draft.editingId) {
        const res = await apiRequest<{ game: GameRecord }>(`/api/games/${draft.editingId}`, {
          method: 'PATCH',
          body: draft,
        });
        setMyGames((prev) => prev.map((g) => (g.id === res.game.id ? res.game : g)));
        notify(`"${res.game.title}" yangilandi (v${res.game.version})!`);
      } else {
        const res = await apiRequest<{
          game: GameRecord;
          reward: number;
          account: PrivateAccount;
          profile: PublicProfile;
          transaction: CoinTransaction;
        }>('/api/games', {
          method: 'POST',
          body: draft,
        });
        setMyGames((prev) => [res.game, ...prev]);
        setAccount(res.account);
        setProfile(res.profile);
        setTransactions((prev) => [res.transaction, ...prev]);
        notify(
          res.game.visibility === 'public'
            ? `"${res.game.title}" chop etildi — butun dunyoga darhol ko‘rinadi! (+${res.reward} FC)`
            : `"${res.game.title}" shaxsiy sifatida saqlandi! (+${res.reward} FC)`
        );
      }
      await fetchPublicGames();
      setStudioInitialGame(null);
      setView('discover');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Chop etishda xatolik');
    }
  };

  const handleSaveProfile = async (patch: Partial<PublicProfile>) => {
    if (!profile) return;
    try {
      const res = await apiRequest<{ profile: PublicProfile }>('/api/me/profile', {
        method: 'PATCH',
        body: patch,
      });
      setProfile(res.profile);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Profilni saqlashda xatolik');
    }
  };

  const handleSaveAccount = async (patch: Partial<PrivateAccount>) => {
    if (!account) return;
    try {
      const res = await apiRequest<{ account: PrivateAccount }>('/api/me/account', {
        method: 'PATCH',
        body: patch,
      });
      setAccount(res.account);
      notify('Sozlamalar saqlandi');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sozlamalarni saqlashda xatolik');
    }
  };

  const handleClaimDaily = async () => {
    if (!account || !canClaimDaily) return;
    try {
      const res = await apiRequest<{
        account: PrivateAccount;
        profile: PublicProfile;
        transaction: CoinTransaction;
      }>('/api/me/daily', { method: 'POST' });
      setAccount(res.account);
      setProfile(res.profile);
      setTransactions((prev) => [res.transaction, ...prev]);
      notify('Kunlik mukofot: +100 ForgeCoins qo‘shildi!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const handleBuyItem = async (item: ShopCatalogItem) => {
    if (!account || !profile) {
      handleOpenAuth();
      return;
    }
    try {
      const res = await apiRequest<{
        account: PrivateAccount;
        profile: PublicProfile;
        item: InventoryItem;
        transaction: CoinTransaction;
      }>('/api/me/shop/buy', {
        method: 'POST',
        body: {
          itemId: item.id,
          name: item.name,
          category: item.category,
          price: item.price,
        },
      });
      setAccount(res.account);
      setProfile(res.profile);
      setInventory((prev) => [res.item, ...prev]);
      setTransactions((prev) => [res.transaction, ...prev]);
      notify(`"${item.name}" inventaringizga qo‘shildi!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xarid xatoligi');
    }
  };

  const handleBuyGame = async (game: GameRecord) => {
    if (!account || !profile) {
      handleOpenAuth();
      return;
    }
    const price = game.price ?? 0;
    if (price === 0 || game.authorId === profile.uid || purchasedIds.has(game.id)) return;
    try {
      const res = await apiRequest<{
        account: PrivateAccount;
        profile: PublicProfile;
        purchase: PurchasedGame;
        transaction: CoinTransaction;
      }>(`/api/games/${game.id}/buy`, { method: 'POST' });
      setAccount(res.account);
      setProfile(res.profile);
      setPurchasedGames((prev) => [res.purchase, ...prev]);
      setTransactions((prev) => [res.transaction, ...prev]);
      notify(`"${game.title}" muvaffaqiyatli sotib olindi! Endi kod va yuklash ochiq.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xarid xatoligi');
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
      const res = await apiRequest<{ game: GameRecord }>(`/api/games/${game.id}`, {
        method: 'PATCH',
        body: { visibility: nextVis, bumpVersion: false },
      });
      setMyGames((prev) => prev.map((g) => (g.id === game.id ? res.game : g)));
      await fetchPublicGames();
      notify(nextVis === 'public' ? 'Ommaviy qilindi — hamma ko‘radi!' : 'Yashirildi (faqat siz)');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const handleDeleteGame = async (game: GameRecord) => {
    try {
      const res = await apiRequest<{ ok: boolean; profile: PublicProfile }>(
        `/api/games/${game.id}`,
        { method: 'DELETE' }
      );
      setMyGames((prev) => prev.filter((g) => g.id !== game.id));
      setGames((prev) => prev.filter((g) => g.id !== game.id));
      if (res.profile) setProfile(res.profile);
      if (playingGame?.id === game.id) setPlayingGame(null);
      if (studioInitialGame?.id === game.id) {
        setStudioInitialGame(null);
        if (view === 'studio') setView('profile');
      }
      notify(`"${game.title}" o‘chirildi`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'O‘chirishda xatolik');
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await apiRequest(`/api/me/notifications/${id}/read`, { method: 'POST' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch {
      // ignore
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await apiRequest('/api/me/notifications/read-all', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      notify('Barcha xabarlar o‘qildi deb belgilandi');
    } catch {
      // ignore
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await apiRequest(`/api/me/notifications/${id}`, { method: 'DELETE' });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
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
        onClose={() => setAuthModalOpen(false)}
        onClearError={() => setAuthError(null)}
        onQuickSignIn={handleQuickSignIn}
        onRegister={handleRegister}
        onLogin={handleLogin}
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
