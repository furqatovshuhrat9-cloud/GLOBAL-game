import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Bell,
  Coins,
  Download,
  Edit3,
  Gift,
  Globe,
  ImageDown,
  Lock,
  LogOut,
  Play,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { BADGE_CATALOG, GENRE_META, SHOP_CATALOG } from '../data/catalog';
import { WORLD_COUNTRIES } from '../data/countries';
import { downloadGameCover, downloadSvgElementAsPng } from '../lib/downloadCover';
import { GENRE_LABELS, TRANSLATIONS } from '../lib/i18n';
import { AvatarCanvas } from './AvatarCanvas';
import type {
  AvatarBodyType,
  AvatarConfig,
  CoinTransaction,
  FavoriteGame,
  GameRecord,
  InventoryItem,
  LangCode,
  MessagePrivacy,
  NotificationItem,
  PrivacyLevel,
  PrivateAccount,
  PublicProfile,
  PurchasedGame,
  ShopCategory,
} from '../types';

interface Props {
  profile: PublicProfile | null;
  account: PrivateAccount | null;
  allGames: GameRecord[];
  myGames: GameRecord[];
  purchasedGames: PurchasedGame[];
  favorites: FavoriteGame[];
  inventory: InventoryItem[];
  transactions: CoinTransaction[];
  notifications: NotificationItem[];
  ownedIds: Set<string>;
  canClaimDaily: boolean;
  onClaimDaily: () => Promise<void>;
  onSaveProfile: (patch: Partial<PublicProfile>) => Promise<void>;
  onSaveAccount: (patch: Partial<PrivateAccount>) => Promise<void>;
  onToggleTheme: (mode: 'light' | 'dark') => void;
  lang: LangCode;
  onChangeLang: (code: LangCode) => void;
  onPlayGame: (game: GameRecord) => void;
  onEditGame: (game: GameRecord) => void;
  onDownloadGame: (game: GameRecord) => void;
  onToggleGameVisibility: (game: GameRecord) => Promise<void>;
  onDeleteGame: (game: GameRecord) => Promise<void>;
  onMarkNotificationRead: (id: string) => Promise<void>;
  onMarkAllNotificationsRead?: () => Promise<void>;
  onDeleteNotification: (id: string) => Promise<void>;
  initialTab?: 'inbox' | null;
  onConsumeInitialTab?: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenShop: () => void;
  onNotify: (msg: string) => void;
}

type ProfileTab = 'overview' | 'avatar' | 'creations' | 'wallet' | 'inbox' | 'settings';

const SKIN_COLORS = [
  '#FFE5D0',
  '#FDE2C8',
  '#F6C9A5',
  '#E8B48A',
  '#E0A97A',
  '#C68642',
  '#A5693A',
  '#8D5524',
  '#6B3E26',
  '#CBD5E1',
];
const HAIR_COLORS = [
  '#0F172A',
  '#3B2314',
  '#7C2D12',
  '#B45309',
  '#EAB308',
  '#DC2626',
  '#EC4899',
  '#7C3AED',
  '#2563EB',
  '#E2E8F0',
];
const SHIRT_COLORS = [
  '#2563EB',
  '#059669',
  '#DC2626',
  '#D97706',
  '#EC4899',
  '#7C3AED',
  '#0284C7',
  '#0F172A',
  '#F8FAFC',
  '#4F46E5',
];
const PANTS_COLORS = [
  '#1E3A8A',
  '#0F172A',
  '#334155',
  '#14532D',
  '#7F1D1D',
  '#DB2777',
  '#4C1D95',
  '#92400E',
  '#64748B',
  '#E2E8F0',
];
const SHOES_COLORS = [
  '#0F172A',
  '#DC2626',
  '#2563EB',
  '#F59E0B',
  '#059669',
  '#EC4899',
  '#F8FAFC',
  '#475569',
];

const CATEGORY_LABELS: Record<ShopCategory, string> = {
  hat: 'Bosh kiyim',
  hair: 'Soch turmagi',
  face: 'Yuz ifodasi',
  shirt: 'Kiyim',
  pants: 'Shim / Yubka',
  shoes: 'Oyoq kiyim',
  accessory: 'Aksessuar',
  aura: 'Aura',
  studio: 'Studiya',
};

const BODY_TYPES: { id: AvatarBodyType; label: string }[] = [
  { id: 'blocky', label: 'Kubik' },
  { id: 'boy', label: 'O‘g‘il bola' },
  { id: 'girl', label: 'Qiz bola' },
];

export function ProfileView({
  profile,
  account,
  allGames,
  myGames,
  purchasedGames,
  favorites,
  inventory,
  transactions,
  notifications,
  ownedIds,
  canClaimDaily,
  onClaimDaily,
  onSaveProfile,
  onSaveAccount,
  onToggleTheme,
  lang,
  onChangeLang,
  onPlayGame,
  onEditGame,
  onDownloadGame,
  onToggleGameVisibility,
  onDeleteGame,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onDeleteNotification,
  initialTab,
  onConsumeInitialTab,
  onSignIn,
  onSignOut,
  onOpenShop,
  onNotify,
}: Props) {
  const t = TRANSLATIONS[lang];
  const gLabels = GENRE_LABELS[lang];
  const [tab, setTab] = useState<ProfileTab>(initialTab || 'overview');
  const [avatarDraft, setAvatarDraft] = useState<AvatarConfig | null>(profile?.avatarConfig || null);
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [statusMessage, setStatusMessage] = useState(profile?.statusMessage || '');
  const [country, setCountry] = useState(profile?.country || 'O‘zbekiston');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const avatarSvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
      onConsumeInitialTab?.();
    }
  }, [initialTab, onConsumeInitialTab]);

  useEffect(() => {
    if (!profile) return;
    setAvatarDraft({
      bodyType: profile.avatarConfig.bodyType || 'blocky',
      skinColor: profile.avatarConfig.skinColor || '#F6C9A5',
      hairColor: profile.avatarConfig.hairColor || '#1E293B',
      hairStyle: profile.avatarConfig.hairStyle || 'short',
      shirtColor: profile.avatarConfig.shirtColor || '#2563EB',
      pantsColor: profile.avatarConfig.pantsColor || '#1E3A8A',
      shoesColor: profile.avatarConfig.shoesColor || '#0F172A',
      hat: profile.avatarConfig.hat || 'none',
      accessory: profile.avatarConfig.accessory || 'none',
      aura: profile.avatarConfig.aura || 'none',
      face: profile.avatarConfig.face || 'smile',
    });
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setBio(profile.bio);
    setStatusMessage(profile.statusMessage || '');
    setCountry(profile.country || 'O‘zbekiston');
  }, [profile]);

  if (!profile || !account) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-600 text-white flex items-center justify-center font-display font-bold text-2xl">
          BF
        </div>
        <div className="space-y-2">
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            {t.profile.signInTitle}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            {t.profile.signInDesc}
          </p>
        </div>
        <button
          onClick={onSignIn}
          className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
        >
          {t.profile.signInBtn}
        </button>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const xpIntoLevel = profile.xp % 200;
  const xpPct = Math.min(100, Math.round((xpIntoLevel / 200) * 100));

  const saveAvatar = async () => {
    if (!avatarDraft) return;
    setSaving(true);
    try {
      await onSaveProfile({ avatarConfig: avatarDraft });
      onNotify('Avatar ko‘rinishi saqlandi!');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadAvatar = () => {
    const ok = downloadSvgElementAsPng(avatarSvgRef.current, `${profile.username}-avatar`);
    if (ok) {
      onNotify('Avataringiz PNG rasm sifatida yuklab olindi!');
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim().replace(/[^a-zA-Z0-9_]/g, '');
    if (cleanUser.length < 3 || cleanUser.length > 24) {
      onNotify('Nik kamida 3 ta lotin harfi yoki raqamdan iborat bo‘lsin');
      return;
    }
    if (displayName.trim().length < 1) {
      onNotify('Ism bo‘sh bo‘lishi mumkin emas');
      return;
    }
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim().slice(0, 40),
        username: cleanUser,
        bio: bio.trim().slice(0, 240),
        statusMessage: statusMessage.trim().slice(0, 100),
        country: country.trim().slice(0, 40),
      });
      onNotify('Profil ma’lumotlari yangilandi');
    } finally {
      setSaving(false);
    }
  };

  const ownedHats = SHOP_CATALOG.filter((i) => i.category === 'hat' && ownedIds.has(i.id));
  const ownedHair = SHOP_CATALOG.filter((i) => i.category === 'hair' && ownedIds.has(i.id));
  const ownedFaces = SHOP_CATALOG.filter((i) => i.category === 'face' && ownedIds.has(i.id));
  const ownedAccs = SHOP_CATALOG.filter((i) => i.category === 'accessory' && ownedIds.has(i.id));
  const ownedAuras = SHOP_CATALOG.filter((i) => i.category === 'aura' && ownedIds.has(i.id));

  const TABS: { id: ProfileTab; label: string }[] = [
    { id: 'overview', label: t.profile.tabOverview },
    { id: 'avatar', label: t.profile.tabAvatar },
    { id: 'creations', label: `${t.profile.tabCreations} (${myGames.length})` },
    { id: 'wallet', label: t.profile.tabWallet },
    { id: 'inbox', label: unreadCount ? `${t.profile.tabInbox} (${unreadCount})` : t.profile.tabInbox },
    { id: 'settings', label: t.profile.tabSettings },
  ];

  return (
    <div className="space-y-6">
      {/* Profile Hero Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center gap-6">
        <AvatarCanvas config={profile.avatarConfig} size={120} />

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white truncate">
              {profile.displayName}
            </h1>
            <span className="text-sm text-slate-500">@{profile.username}</span>
            <span className="text-xs text-slate-400">· {profile.country || 'O‘zbekiston'}</span>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            {profile.statusMessage || profile.bio || 'O‘yin yaratish va o‘ynashni yaxshi ko‘raman!'}
          </p>

          <div className="max-w-sm space-y-1 pt-1">
            <div className="flex justify-between text-xs font-medium text-slate-500">
              <span>Daraja {profile.level}</span>
              <span className="tabular-nums">{xpIntoLevel} / 200 XP</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${xpPct}%` }} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap md:flex-col items-stretch gap-2 shrink-0">
          <button
            onClick={onClaimDaily}
            disabled={!canClaimDaily}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold whitespace-nowrap transition-colors"
          >
            <Gift className="w-4 h-4" />
            {canClaimDaily ? t.profile.dailyBonus : t.profile.dailyClaimed}
          </button>
          <button
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.profile.signOut}
          </button>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === t.id
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="p-5">
              <div className="text-xs text-slate-500">ForgeCoins</div>
              <div className="mt-1 font-display font-bold text-2xl text-amber-600 dark:text-amber-400 tabular-nums">
                {account.forgeCoins.toLocaleString('uz-UZ')}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Yaratgan o‘yinlarim</div>
              <div className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white tabular-nums">
                {myGames.length}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Do‘stlar</div>
              <div className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white tabular-nums">
                {profile.friendsCount}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Nishonlar</div>
              <div className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white tabular-nums">
                {profile.badges.length} / {BADGE_CATALOG.length}
              </div>
            </div>
          </div>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Yutuq nishonlari
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {BADGE_CATALOG.map((b) => {
                const unlocked = profile.badges.includes(b.id);
                return (
                  <div
                    key={b.id}
                    className={`flex items-center gap-3.5 p-3.5 rounded-xl border ${
                      unlocked
                        ? 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50'
                        : 'border-dashed border-slate-200 dark:border-slate-800 opacity-50'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: unlocked ? b.color : '#64748B' }}
                    >
                      <Award className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white">{b.title}</div>
                      <div className="text-xs text-slate-500 truncate">{b.description}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* AVATAR EDITOR */}
      {tab === 'avatar' && avatarDraft && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="lg:col-span-4 flex flex-col items-center gap-4">
            <AvatarCanvas config={avatarDraft} size={230} svgRef={avatarSvgRef} />

            {/* Body Type Switcher */}
            <div className="w-full space-y-1.5">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 text-center">
                Tana turi
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {BODY_TYPES.map((bt) => (
                  <button
                    key={bt.id}
                    type="button"
                    onClick={() => setAvatarDraft({ ...avatarDraft, bodyType: bt.id })}
                    className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      (avatarDraft.bodyType || 'blocky') === bt.id
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {bt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 w-full">
              <button
                onClick={saveAvatar}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                {saving ? 'Saqlanmoqda...' : 'Avatarni saqlash'}
              </button>
              <button
                onClick={onOpenShop}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Do‘kon
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadAvatar}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ImageDown className="w-4 h-4" />
              Avatarni PNG yuklab olish
            </button>
          </div>

          <div className="lg:col-span-8 space-y-5">
            {[
              { label: 'Teri rangi', key: 'skinColor' as const, colors: SKIN_COLORS },
              { label: 'Soch rangi', key: 'hairColor' as const, colors: HAIR_COLORS },
              { label: 'Kiyim rangi', key: 'shirtColor' as const, colors: SHIRT_COLORS },
              { label: 'Shim / Yubka rangi', key: 'pantsColor' as const, colors: PANTS_COLORS },
              { label: 'Oyoq kiyim rangi', key: 'shoesColor' as const, colors: SHOES_COLORS },
            ].map((group) => (
              <div key={group.key} className="space-y-2">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {group.label}
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.colors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAvatarDraft({ ...avatarDraft, [group.key]: c })}
                      aria-label={c}
                      style={{ backgroundColor: c }}
                      className={`w-8 h-8 rounded-lg border-2 transition-transform ${
                        (avatarDraft[group.key] || '') === c
                          ? 'border-blue-600 scale-110 ring-2 ring-blue-500/30'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>
            ))}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Soch turmagi
                </label>
                <select
                  value={avatarDraft.hairStyle || 'short'}
                  onChange={(e) => setAvatarDraft({ ...avatarDraft, hairStyle: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="short">Kalta soch (Bepul)</option>
                  <option value="bald">Sochsiz (Bepul)</option>
                  {ownedHair.map((h) => (
                    <option key={h.id} value={h.value}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Yuz ifodasi
                </label>
                <select
                  value={avatarDraft.face || 'smile'}
                  onChange={(e) => setAvatarDraft({ ...avatarDraft, face: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="smile">Tabassum (Bepul)</option>
                  <option value="happy">Xursand (Bepul)</option>
                  <option value="cool">Jiddiy (Bepul)</option>
                  {ownedFaces.map((f) => (
                    <option key={f.id} value={f.value}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Bosh kiyim
                </label>
                <select
                  value={avatarDraft.hat || 'none'}
                  onChange={(e) => setAvatarDraft({ ...avatarDraft, hat: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="none">Yo‘q</option>
                  {ownedHats.map((h) => (
                    <option key={h.id} value={h.value}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Aksessuar / Orqa
                </label>
                <select
                  value={avatarDraft.accessory || 'none'}
                  onChange={(e) => setAvatarDraft({ ...avatarDraft, accessory: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="none">Yo‘q</option>
                  {ownedAccs.map((a) => (
                    <option key={a.id} value={a.value}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Aura
                </label>
                <select
                  value={avatarDraft.aura || 'none'}
                  onChange={(e) => setAvatarDraft({ ...avatarDraft, aura: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="none">Yo‘q</option>
                  {ownedAuras.map((a) => (
                    <option key={a.id} value={a.value}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MY CREATIONS, PURCHASED & FAVORITES */}
      {tab === 'creations' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Men yaratgan o‘yinlar
            </h2>
            {myGames.length === 0 ? (
              <p className="text-sm text-slate-500">
                Hali o‘yin yaratmagansiz. Kod Studiyasiga o‘tib birinchi o‘yiningizni chop eting!
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {myGames.map((g) => (
                  <div key={g.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-display font-bold text-base text-slate-900 dark:text-white">
                        {g.title}
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                        <span>{gLabels[g.genre] || GENRE_META[g.genre]?.label}</span>
                        <span>·</span>
                        <span>{g.visibility === 'public' ? 'Ommaviy' : 'Shaxsiy'}</span>
                        <span>·</span>
                        <span>{(g.price ?? 0) === 0 ? 'Bepul' : `${g.price} FC`}</span>
                        {typeof g.qualityScore === 'number' && (
                          <>
                            <span>·</span>
                            <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                              Sifat {g.qualityScore}/100
                            </span>
                          </>
                        )}
                        <span>·</span>
                        <span className="tabular-nums">{g.playsCount} o‘yin</span>
                        <span>·</span>
                        <span className="tabular-nums">v{g.version}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => onPlayGame(g)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        O‘ynash
                      </button>
                      <button
                        onClick={() => onEditGame(g)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Kod
                      </button>
                      <button
                        onClick={async () => {
                          await downloadGameCover(g);
                          onNotify('Muqova kompyuterga yuklab olindi!');
                        }}
                        title="Muqovani yuklab olish"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        <ImageDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDownloadGame(g)}
                        title="O‘yinni yuklab olish"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onToggleGameVisibility(g)}
                        title="Ommaviy / Shaxsiy"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        {g.visibility === 'public' ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      </button>
                      {confirmDeleteId === g.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={async () => {
                              await onDeleteGame(g);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                          >
                            Ha, o‘chirish
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-500"
                          >
                            Yo‘q
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(g.id)}
                          title="O‘chirish"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-amber-500" />
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                Sotib olingan o‘yinlar ({purchasedGames.length})
              </h2>
            </div>
            {purchasedGames.length === 0 ? (
              <p className="text-sm text-slate-500">Hali ForgeCoins bilan o‘yin sotib olmagansiz.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {purchasedGames.map((pg) => {
                  const found =
                    allGames.find((g) => g.id === pg.gameId) ||
                    myGames.find((g) => g.id === pg.gameId);
                  return (
                    <div
                      key={pg.gameId}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {pg.title}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {pg.authorName} · <span className="tabular-nums">{pg.price} FC</span>
                        </div>
                      </div>
                      {found && (
                        <button
                          onClick={() => onPlayGame(found)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold shrink-0"
                        >
                          O‘ynash
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Sevimli o‘yinlarim
            </h2>
            {favorites.length === 0 ? (
              <p className="text-sm text-slate-500">Hali saqlangan sevimli o‘yinlaringiz yo‘q.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {favorites.map((f) => {
                  const found =
                    allGames.find((g) => g.id === f.gameId) ||
                    myGames.find((g) => g.id === f.gameId);
                  return (
                    <div
                      key={f.gameId}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {f.title}
                        </div>
                        <div className="text-xs text-slate-500 truncate">{f.authorName}</div>
                      </div>
                      {found && (
                        <button
                          onClick={() => onPlayGame(found)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold shrink-0"
                        >
                          O‘ynash
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* WALLET & INVENTORY */}
      {tab === 'wallet' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                Inventar ({inventory.length})
              </h2>
              <button onClick={onOpenShop} className="text-xs font-semibold text-blue-600 hover:underline">
                Do‘konga o‘tish
              </button>
            </div>
            {inventory.length === 0 ? (
              <p className="text-sm text-slate-500">Inventaringiz bo‘sh. Do‘kondan avatar buyumlarini oling!</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {inventory.map((it) => (
                  <div key={it.itemId} className="py-3 flex items-center justify-between text-sm">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{it.name}</div>
                      <div className="text-xs text-slate-500">
                        {CATEGORY_LABELS[it.category] || it.category}
                      </div>
                    </div>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">{it.price} FC</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                Hamyon tarixi
              </h2>
              <span className="inline-flex items-center gap-1 text-sm font-bold text-amber-600 tabular-nums">
                <Coins className="w-4 h-4" />
                {account.forgeCoins} FC
              </span>
            </div>
            {transactions.length === 0 ? (
              <p className="text-sm text-slate-500">Hali operatsiyalar yo‘q.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((tx) => (
                  <div key={tx.id} className="py-3 flex items-center justify-between text-sm gap-2">
                    <span className="text-slate-700 dark:text-slate-300 truncate">{tx.description}</span>
                    <span
                      className={`font-mono font-semibold text-xs tabular-nums shrink-0 ${
                        tx.amount >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} FC
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* INBOX / NOTIFICATIONS */}
      {tab === 'inbox' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Bildirishnomalar {unreadCount > 0 ? `(${unreadCount})` : ''}
            </h2>
            {unreadCount > 0 && onMarkAllNotificationsRead && (
              <button
                onClick={onMarkAllNotificationsRead}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Hammasini o‘qildi
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-500 space-y-2">
              <Bell className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-700" />
              <p>Yangi bildirishnomalar yo‘q.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.map((n) => {
                const catLabel =
                  n.category === 'game'
                    ? 'Fikr / O‘yin'
                    : n.category === 'reward'
                    ? 'Xarid / Mukofot'
                    : n.category === 'social'
                    ? 'Do‘st / Chat'
                    : 'Tizim';
                return (
                  <div
                    key={n.id}
                    className={`py-3.5 px-3 -mx-3 rounded-xl flex items-start justify-between gap-4 ${
                      !n.read ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        {!n.read && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />}
                        <div
                          className={`text-sm truncate ${
                            n.read
                              ? 'font-medium text-slate-600 dark:text-slate-400'
                              : 'font-bold text-slate-900 dark:text-white'
                          }`}
                        >
                          {n.title}
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {n.body}
                      </p>
                      <span className="inline-block text-[10px] font-semibold text-slate-400">
                        {catLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!n.read && (
                        <button
                          onClick={() => onMarkNotificationRead(n.id)}
                          className="text-xs font-semibold text-blue-600 hover:underline whitespace-nowrap"
                        >
                          O‘qildi
                        </button>
                      )}
                      <button
                        onClick={() => onDeleteNotification(n.id)}
                        aria-label="O‘chirish"
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SETTINGS & PRIVACY */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={saveSettings}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Profil ma’lumotlari
            </h2>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Ko‘rinadigan ism</label>
              <input
                type="text"
                value={displayName}
                maxLength={40}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Nik (@username)</label>
              <input
                type="text"
                value={username}
                maxLength={24}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Holat matni (Status)</label>
              <input
                type="text"
                value={statusMessage}
                maxLength={100}
                onChange={(e) => setStatusMessage(e.target.value)}
                placeholder="Masalan: Yangi Obby o‘yinini yaratyapman!"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">O‘zim haqimda</label>
              <textarea
                rows={3}
                value={bio}
                maxLength={240}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white resize-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {t.profile.country}
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              >
                {!WORLD_COUNTRIES.includes(country) && country && (
                  <option value={country}>{country}</option>
                )}
                {WORLD_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {t.profile.saveChanges}
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                Maxfiylik va xavfsizlik
              </h2>
            </div>

            <div className="text-xs text-slate-500 pb-3 border-b border-slate-100 dark:border-slate-800">
              Email (faqat sizga ko‘rinadi): <strong className="text-slate-900 dark:text-white">{account.email}</strong>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-700 dark:text-slate-300">Profil ko‘rinishi</span>
                <select
                  value={account.privacyProfile}
                  onChange={(e) => onSaveAccount({ privacyProfile: e.target.value as PrivacyLevel })}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="public">Hamma uchun</option>
                  <option value="friends">Faqat do‘stlar</option>
                  <option value="private">Faqat men</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-700 dark:text-slate-300">Xabarlar</span>
                <select
                  value={account.privacyMessages}
                  onChange={(e) => onSaveAccount({ privacyMessages: e.target.value as MessagePrivacy })}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="everyone">Hamma</option>
                  <option value="friends">Do‘stlar</option>
                  <option value="nobody">Hech kim</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-700 dark:text-slate-300">Inventar ko‘rinishi</span>
                <select
                  value={account.privacyInventory}
                  onChange={(e) => onSaveAccount({ privacyInventory: e.target.value as PrivacyLevel })}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="public">Hamma uchun</option>
                  <option value="friends">Do‘stlar</option>
                  <option value="private">Yopiq</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-700 dark:text-slate-300">{t.profile.theme}</span>
                <select
                  value={account.themeMode}
                  onChange={(e) => {
                    const mode = e.target.value as 'light' | 'dark';
                    onToggleTheme(mode);
                    onSaveAccount({ themeMode: mode });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="light">{t.profile.light}</option>
                  <option value="dark">{t.profile.dark}</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-700 dark:text-slate-300">{t.profile.language}</span>
                <select
                  value={lang}
                  onChange={(e) => {
                    const nextLang = e.target.value as LangCode;
                    onChangeLang(nextLang);
                    onSaveAccount({ preferredLang: nextLang });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="uz">O‘zbekcha</option>
                  <option value="en">English</option>
                  <option value="ru">Русский</option>
                </select>
              </div>
              <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 cursor-pointer">
                <span className="text-sm text-slate-700 dark:text-slate-300">Ota-ona nazorati (Xavfsiz rejim)</span>
                <input
                  type="checkbox"
                  checked={account.parentalMode}
                  onChange={(e) => onSaveAccount({ parentalMode: e.target.checked })}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-sm text-slate-700 dark:text-slate-300">Tovush effektlari</span>
                <input
                  type="checkbox"
                  checked={account.soundEnabled}
                  onChange={(e) => onSaveAccount({ soundEnabled: e.target.checked })}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
