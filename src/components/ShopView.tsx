import { useMemo, useState } from 'react';
import { Check, Coins, Search, ShoppingBag } from 'lucide-react';
import { DEFAULT_AVATAR, SHOP_CATALOG, type ShopCatalogItem } from '../data/catalog';
import { TRANSLATIONS } from '../lib/i18n';
import { AvatarCanvas } from './AvatarCanvas';
import type { AvatarBodyType, LangCode, PrivateAccount, PublicProfile, ShopCategory } from '../types';

interface Props {
  profile: PublicProfile | null;
  account: PrivateAccount | null;
  ownedIds: Set<string>;
  lang: LangCode;
  onBuyItem: (item: ShopCatalogItem) => Promise<void>;
  onEquipItem: (item: ShopCatalogItem) => Promise<void>;
  onRequireAuth: () => void;
}

const CATS: { id: 'all' | ShopCategory; label: string }[] = [
  { id: 'all', label: 'Barchasi' },
  { id: 'hat', label: 'Bosh kiyim' },
  { id: 'hair', label: 'Soch' },
  { id: 'face', label: 'Yuz' },
  { id: 'accessory', label: 'Aksessuar' },
  { id: 'shirt', label: 'Kiyim' },
  { id: 'pants', label: 'Shim' },
  { id: 'shoes', label: 'Oyoq kiyim' },
  { id: 'aura', label: 'Aura' },
  { id: 'studio', label: 'Studiya' },
];

export function ShopView({ profile, account, ownedIds, lang, onBuyItem, onEquipItem, onRequireAuth }: Props) {
  const t = TRANSLATIONS[lang];
  const [cat, setCat] = useState<'all' | ShopCategory>('all');
  const [search, setSearch] = useState('');
  const [previewBody, setPreviewBody] = useState<AvatarBodyType>(profile?.avatarConfig?.bodyType || 'blocky');
  const [busyId, setBusyId] = useState<string | null>(null);

  const avatar = useMemo(
    () => ({ ...(profile?.avatarConfig || DEFAULT_AVATAR), bodyType: previewBody }),
    [profile?.avatarConfig, previewBody]
  );

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SHOP_CATALOG.filter((i) => {
      if (cat !== 'all' && i.category !== cat) return false;
      if (!q) return true;
      return i.name.toLowerCase().includes(q) || i.description.toLowerCase().includes(q);
    });
  }, [cat, search]);

  const isEquipped = (item: ShopCatalogItem) => {
    const cur = profile?.avatarConfig || DEFAULT_AVATAR;
    if (item.category === 'hat') return cur.hat === item.value;
    if (item.category === 'hair') return (cur.hairStyle || 'short') === item.value;
    if (item.category === 'face') return cur.face === item.value;
    if (item.category === 'accessory') return cur.accessory === item.value;
    if (item.category === 'aura') return cur.aura === item.value;
    if (item.category === 'shirt') return cur.shirtColor === item.value;
    if (item.category === 'pants') return cur.pantsColor === item.value;
    if (item.category === 'shoes') return (cur.shoesColor || '#0F172A') === item.value;
    return false;
  };

  const handleAction = async (item: ShopCatalogItem) => {
    if (!profile) {
      onRequireAuth();
      return;
    }
    setBusyId(item.id);
    try {
      if (ownedIds.has(item.id)) {
        if (item.category !== 'studio') await onEquipItem(item);
      } else {
        await onBuyItem(item);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="space-y-1">
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            {t.shop.title} ({SHOP_CATALOG.length})
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.shop.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
            {[
              { id: 'blocky' as const, label: t.shop.blocky },
              { id: 'boy' as const, label: t.shop.boy },
              { id: 'girl' as const, label: t.shop.girl },
            ].map((b) => (
              <button
                key={b.id}
                onClick={() => setPreviewBody(b.id)}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  previewBody === b.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
            <Coins className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <div>
              <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">{t.shop.balance}</div>
              <div className="font-display font-bold text-lg text-slate-900 dark:text-white tabular-nums leading-none">
                {(account?.forgeCoins ?? 0).toLocaleString('uz-UZ')} FC
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATS.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                cat === c.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="relative shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.shop.searchPlaceholder}
            className="w-full md:w-56 pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Items Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {items.map((item) => {
          const owned = ownedIds.has(item.id);
          const equipped = owned && isEquipped(item);
          const previewCfg =
            item.category === 'hat'
              ? { ...avatar, hat: item.value }
              : item.category === 'hair'
              ? { ...avatar, hairStyle: item.value }
              : item.category === 'face'
              ? { ...avatar, face: item.value }
              : item.category === 'accessory'
              ? { ...avatar, accessory: item.value }
              : item.category === 'aura'
              ? { ...avatar, aura: item.value }
              : item.category === 'shirt'
              ? { ...avatar, shirtColor: item.value }
              : item.category === 'pants'
              ? { ...avatar, pantsColor: item.value }
              : item.category === 'shoes'
              ? { ...avatar, shoesColor: item.value }
              : avatar;

          return (
            <div
              key={item.id}
              className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 gap-3.5"
            >
              <div className="flex items-center justify-center py-1">
                {item.category === 'studio' ? (
                  <div
                    className="w-[120px] h-[120px] rounded-2xl flex items-center justify-center text-white"
                    style={{ backgroundColor: item.previewColor }}
                  >
                    <ShoppingBag className="w-10 h-10" />
                  </div>
                ) : (
                  <AvatarCanvas config={previewCfg} size={120} />
                )}
              </div>

              <div className="space-y-1">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                  {item.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                  {item.description}
                </p>
              </div>

              <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                  {owned ? t.shop.owned : `${item.price} FC`}
                </span>
                <button
                  onClick={() => handleAction(item)}
                  disabled={busyId === item.id || (owned && item.category === 'studio')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-60 ${
                    equipped
                      ? 'bg-emerald-600 text-white'
                      : owned
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {equipped && <Check className="w-3.5 h-3.5" />}
                  {equipped
                    ? t.shop.equipped
                    : owned
                    ? item.category === 'studio'
                      ? t.shop.available
                      : t.shop.equip
                    : t.shop.buy}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
