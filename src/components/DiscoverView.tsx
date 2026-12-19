import { useMemo, useState } from 'react';
import { Check, Coins, Download, ExternalLink, Globe, Heart, ImageDown, Play, Plus, Search } from 'lucide-react';
import { GENRE_META, HERO_BANNER_IMAGE } from '../data/catalog';
import { downloadGameCover } from '../lib/downloadCover';
import { GENRE_LABELS, TRANSLATIONS } from '../lib/i18n';
import { GameCover } from './GameCover';
import { PWAInstallButton } from './PWAInstallButton';
import type { ContentType, GameGenre, GameRecord, LangCode, PublicProfile } from '../types';

interface Props {
  games: GameRecord[];
  profile: PublicProfile | null;
  favoriteIds: Set<string>;
  purchasedIds: Set<string>;
  lang: LangCode;
  onPlay: (game: GameRecord) => void;
  onBuyGame: (game: GameRecord) => Promise<void>;
  onDownload: (game: GameRecord) => void;
  onOpenStudio: () => void;
  loadingGames: boolean;
}

const ALL_GENRES = Object.keys(GENRE_META) as GameGenre[];

export function DiscoverView({
  games,
  profile,
  favoriteIds,
  purchasedIds,
  lang,
  onPlay,
  onBuyGame,
  onDownload,
  onOpenStudio,
  loadingGames,
}: Props) {
  const t = TRANSLATIONS[lang];
  const gLabels = GENRE_LABELS[lang];
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState<'all' | GameGenre>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ContentType>('all');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'newest' | 'downloads' | 'favorites'>('popular');
  const [heroError, setHeroError] = useState(false);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const totalPlays = games.reduce((sum, g) => sum + g.playsCount, 0);
    const totalDownloads = games.reduce((sum, g) => sum + g.downloadsCount, 0);
    const authors = new Set(games.map((g) => g.authorId)).size;
    return {
      gamesCount: games.length,
      totalPlays,
      totalDownloads,
      authors,
    };
  }, [games]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = games.filter((g) => {
      const gType: ContentType = g.itemType || (g.genre === 'website' ? 'website' : 'game');
      const gPrice = g.price ?? 0;
      if (typeFilter !== 'all' && gType !== typeFilter) return false;
      if (priceFilter === 'free' && gPrice > 0) return false;
      if (priceFilter === 'paid' && gPrice === 0) return false;
      if (genre !== 'all' && g.genre !== genre) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.authorName.toLowerCase().includes(q) ||
        g.authorHandle.toLowerCase().includes(q)
      );
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'popular') return b.playsCount - a.playsCount;
      if (sortBy === 'downloads') return b.downloadsCount - a.downloadsCount;
      if (sortBy === 'favorites') {
        const aFav = favoriteIds.has(a.id) ? 1 : 0;
        const bFav = favoriteIds.has(b.id) ? 1 : 0;
        return bFav - aFav || b.likesCount - a.likesCount;
      }
      const getMs = (val: unknown): number => {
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
      };
      return getMs(b.createdAt) - getMs(a.createdAt) || b.version - a.version;
    });
    return list;
  }, [games, search, genre, typeFilter, priceFilter, sortBy, favoriteIds]);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden bg-slate-900 min-h-[340px] flex items-end">
        {!heroError ? (
          <img
            src={HERO_BANNER_IMAGE}
            alt="BloxForge global o‘yinlar dunyosi"
            referrerPolicy="no-referrer"
            onError={() => setHeroError(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-blue-700 via-blue-900 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/15" />

        <div className="relative z-10 w-full p-6 sm:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <h1 className="font-display font-bold text-white text-balance text-[clamp(2rem,4vw,3.1rem)] leading-[1.08] tracking-tight">
              {t.hero.title}
            </h1>
            <p className="text-slate-200 text-sm sm:text-base leading-relaxed max-w-xl">
              {t.hero.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={onOpenStudio}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {t.hero.createBtn}
            </button>
            <a
              href="#katalog"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/15 text-white text-sm font-semibold hover:bg-white/25 backdrop-blur-sm transition-colors whitespace-nowrap shrink-0"
            >
              {t.hero.browseBtn}
            </a>
            <PWAInstallButton />
          </div>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.stats.items}</div>
          <div className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white tabular-nums">
            {stats.gamesCount.toLocaleString('uz-UZ')}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.stats.plays}</div>
          <div className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white tabular-nums">
            {stats.totalPlays.toLocaleString('uz-UZ')}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.stats.downloads}</div>
          <div className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white tabular-nums">
            {stats.totalDownloads.toLocaleString('uz-UZ')}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.stats.creators}</div>
          <div className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white tabular-nums">
            {stats.authors.toLocaleString('uz-UZ')}
          </div>
        </div>
      </section>

      {/* Catalog Toolbar */}
      <section id="katalog" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white tracking-tight">
              {t.catalog.title}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {t.catalog.subtitle}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.catalog.searchPlaceholder}
                className="w-full sm:w-64 pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Saralash"
              className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
            >
              <option value="popular">{t.catalog.sortPopular}</option>
              <option value="downloads">{t.catalog.sortDownloads}</option>
              <option value="newest">{t.catalog.sortNewest}</option>
              <option value="favorites">{t.catalog.sortFavorites}</option>
            </select>
          </div>
        </div>

        {/* Content type & price filter (All / Games / Websites + Free / Paid) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all' as const, label: t.catalog.all },
              { id: 'game' as const, label: t.catalog.gamesOnly },
              { id: 'website' as const, label: t.catalog.websitesOnly },
            ].map((tf) => (
              <button
                key={tf.id}
                onClick={() => setTypeFilter(tf.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  typeFilter === tf.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
            {[
              { id: 'all' as const, label: t.catalog.all },
              { id: 'free' as const, label: t.catalog.free },
              { id: 'paid' as const, label: 'Pullik' },
            ].map((pf) => (
              <button
                key={pf.id}
                onClick={() => setPriceFilter(pf.id)}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  priceFilter === pf.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {pf.label}
              </button>
            ))}
          </div>
        </div>

        {/* Genre segmented filter bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            onClick={() => setGenre('all')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              genre === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.catalog.all}
          </button>
          {ALL_GENRES.map((gid) => {
            const active = genre === gid;
            return (
              <button
                key={gid}
                onClick={() => setGenre(gid)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {gLabels[gid] || GENRE_META[gid].label}
              </button>
            );
          })}
        </div>

        {/* Grid */}
        {loadingGames && games.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-80 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
            <h3 className="font-display font-semibold text-lg text-slate-900 dark:text-white">
              {games.length === 0 ? t.catalog.emptyTitle : t.catalog.noMatchesTitle}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {games.length === 0 ? t.catalog.emptySubtitle : t.catalog.noMatchesSubtitle}
            </p>
            <button
              onClick={onOpenStudio}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
            >
              {t.catalog.openStudio}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((game) => {
              const isSite = (game.itemType || (game.genre === 'website' ? 'website' : 'game')) === 'website';
              const isLink = game.sourceMode === 'link';
              const price = game.price ?? 0;
              const isOwner = Boolean(profile && game.authorId === profile.uid);
              const isPurchased = purchasedIds.has(game.id);
              return (
                <article
                  key={game.id}
                  className="group flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <button
                    onClick={() => onPlay(game)}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800 text-left"
                  >
                    <GameCover
                      coverKey={game.coverKey}
                      coverDataUrl={game.coverDataUrl}
                      accentColor={game.accentColor}
                      title={game.title}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>

                  <div className="p-4 flex flex-col flex-1 gap-3">
                    <div className="space-y-1">
                      <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white truncate">
                        {game.title}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        <span>{isSite ? t.catalog.typeWebsite : t.catalog.typeGame}</span>
                        <span aria-hidden="true">·</span>
                        <span>{gLabels[game.genre] || GENRE_META[game.genre]?.label || game.genre}</span>
                        {isLink && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{t.catalog.modeLink}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className={price > 0 ? 'text-amber-600 dark:text-amber-400 font-medium' : ''}>
                          {price === 0 ? t.catalog.free : `${t.catalog.buyTag}: ${price} FC`}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {game.description}
                    </p>

                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="truncate font-medium">@{game.authorHandle}</span>
                      <div className="flex items-center gap-3 shrink-0 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Play className="w-3 h-3" />
                          {game.playsCount.toLocaleString('uz-UZ')}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3 h-3" />
                          {game.likesCount.toLocaleString('uz-UZ')}
                        </span>
                      </div>
                    </div>

                    <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      {price > 0 && (
                        isPurchased && !isOwner ? (
                          <div className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            <Check className="w-3.5 h-3.5" />
                            {t.player.owned}
                          </div>
                        ) : isOwner ? (
                          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                            Sizniki · {t.catalog.buyTag}: {price} FC
                          </div>
                        ) : (
                          <button
                            disabled={buyingId === game.id}
                            onClick={async () => {
                              setBuyingId(game.id);
                              try {
                                await onBuyGame(game);
                              } finally {
                                setBuyingId(null);
                              }
                            }}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold transition-colors disabled:opacity-60 tabular-nums"
                          >
                            <Coins className="w-3.5 h-3.5" />
                            {buyingId === game.id ? '...' : `${t.catalog.buyTag} · ${price} FC`}
                          </button>
                        )
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <button
                          onClick={() => onPlay(game)}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                        >
                          {isSite ? (
                            <Globe className="w-4 h-4" />
                          ) : isLink ? (
                            <ExternalLink className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4 fill-current" />
                          )}
                          {isSite ? t.catalog.openSite : t.catalog.playFree}
                        </button>
                        <button
                          onClick={() => downloadGameCover(game)}
                          title="Muqovani kompyuterga yuklab olish"
                          aria-label={`${game.title} muqovasini yuklab olish`}
                          className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                        >
                          <ImageDown className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDownload(game)}
                          title="Yuklab olish"
                          aria-label={`${game.title} yuklab olish`}
                          className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
