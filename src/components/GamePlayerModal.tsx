import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Code2,
  Coins,
  Download,
  ExternalLink,
  Heart,
  ImageDown,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCcw,
  Send,
  Smartphone,
  Tablet,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, makeSafeId, OperationType } from '../lib/firebase';
import { buildStandaloneGameHtml, sanitizeExternalUrl } from '../lib/downloadGame';
import { downloadGameCover } from '../lib/downloadCover';
import { GENRE_META } from '../data/catalog';
import { GENRE_LABELS, TRANSLATIONS } from '../lib/i18n';
import type { GameComment, GameRecord, GameScore, LangCode, PublicProfile } from '../types';

interface Props {
  game: GameRecord;
  profile: PublicProfile | null;
  userCoins: number;
  lang: LangCode;
  isLiked: boolean;
  isFavorited: boolean;
  isPurchased: boolean;
  onClose: () => void;
  onToggleLike: (game: GameRecord) => void;
  onToggleFavorite: (game: GameRecord) => void;
  onBuyGame: (game: GameRecord) => Promise<void>;
  onDeleteGame: (game: GameRecord) => Promise<void>;
  onDownload: (game: GameRecord) => void;
  onRemix: (game: GameRecord) => void;
  onRequireAuth: () => void;
  onNotify: (msg: string) => void;
}

export function GamePlayerModal({
  game,
  profile,
  userCoins,
  lang,
  isLiked,
  isFavorited,
  isPurchased,
  onClose,
  onToggleLike,
  onToggleFavorite,
  onBuyGame,
  onDeleteGame,
  onDownload,
  onRemix,
  onRequireAuth,
  onNotify,
}: Props) {
  const t = TRANSLATIONS[lang];
  const gLabels = GENRE_LABELS[lang];
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [tab, setTab] = useState<'comments' | 'leaderboard' | 'about'>('comments');
  const [comments, setComments] = useState<GameComment[]>([]);
  const [scores, setScores] = useState<GameScore[]>([]);
  const [commentText, setCommentText] = useState('');
  const [rating, setRating] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [buying, setBuying] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const isOwner = Boolean(profile && game.authorId === profile.uid);
  const isLink = game.sourceMode === 'link';
  const isSite = (game.itemType || (game.genre === 'website' ? 'website' : 'game')) === 'website';
  const safeExternalUrl = useMemo(() => sanitizeExternalUrl(game.externalUrl), [game.externalUrl]);
  const price = game.price ?? 0;
  // Playing is FREE for everyone; owning (download + source code/remix) requires buying if price > 0
  const hasOwnership = price === 0 || isOwner || isPurchased;

  const srcDoc = useMemo(() => buildStandaloneGameHtml(game), [game]);

  const [blobUrl, setBlobUrl] = useState('');
  useEffect(() => {
    if (isLink && safeExternalUrl) {
      setBlobUrl(safeExternalUrl);
      return;
    }
    const blob = new Blob([srcDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [srcDoc, isLink, safeExternalUrl]);

  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      const data = event.data as { type?: string; score?: unknown } | null;
      if (!data || data.type !== 'BLOXFORGE_SCORE') return;
      const numeric = Number(data.score);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 999999999) return;
      onNotify(`Natija qayd etildi: ${Math.floor(numeric)} ball`);

      if (!profile) return;
      try {
        await setDoc(doc(db, 'games', game.id, 'scores', profile.uid), {
          userId: profile.uid,
          displayName: profile.displayName,
          handle: profile.username,
          score: Math.floor(numeric),
          updatedAt: serverTimestamp(),
        });
        setScores((prev) => {
          const rest = prev.filter((s) => s.userId !== profile.uid);
          const next = [
            ...rest,
            {
              id: profile.uid,
              userId: profile.uid,
              displayName: profile.displayName,
              handle: profile.username,
              score: Math.floor(numeric),
            },
          ];
          return next.sort((a, b) => b.score - a.score).slice(0, 20);
        });
      } catch (err) {
        console.warn('Score sync skipped:', err);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [game.id, profile, onNotify]);

  useEffect(() => {
    const cQ = query(
      collection(db, 'games', game.id, 'comments'),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const unsubComments = onSnapshot(
      cQ,
      (snap) => {
        setComments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GameComment, 'id'>) })));
      },
      (err) => {
        console.warn('Comments live listener skipped:', err);
      }
    );

    const loadScores = async () => {
      try {
        const sQ = query(
          collection(db, 'games', game.id, 'scores'),
          orderBy('score', 'desc'),
          limit(20)
        );
        const sSnap = await getDocs(sQ);
        setScores(sSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GameScore, 'id'>) })));
      } catch (err) {
        console.warn('Scores read skipped:', err);
      }
    };
    loadScores();

    return () => unsubComments();
  }, [game.id]);

  const handleToggleFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        setIsFullscreen((v) => !v);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    const clean = commentText.trim();
    if (!clean) return;
    setSubmitting(true);
    const cid = makeSafeId('cmt');
    const path = `games/${game.id}/comments`;
    try {
      await setDoc(doc(db, path, cid), {
        authorId: profile.uid,
        authorName: profile.displayName.slice(0, 40),
        authorHandle: profile.username.slice(0, 24),
        text: clean.slice(0, 300),
        rating,
        createdAt: serverTimestamp(),
      });

      // Notify game owner when another user leaves feedback/comment
      let notifiedOwner = false;
      let notifyFailed = false;
      if (game.authorId && game.authorId !== profile.uid) {
        try {
          await setDoc(doc(db, 'users', game.authorId, 'notifications', makeSafeId('nt')), {
            title: `${game.title.slice(0, 48)}: yangi fikr (${rating}/5)`.slice(0, 80),
            body: `${profile.displayName} (@${profile.username}): ${clean}`.slice(0, 200),
            category: 'game',
            read: false,
            createdAt: serverTimestamp(),
          });
          notifiedOwner = true;
        } catch (nErr) {
          console.error('Owner comment notification failed:', nErr);
          notifyFailed = true;
        }
      }

      setCommentText('');
      if (notifiedOwner) {
        onNotify('Fikringiz saqlandi va muallifga xabar yuborildi!');
      } else if (notifyFailed) {
        onNotify('Fikr saqlandi, lekin muallifga xabar yuborib bo‘lmadi.');
      } else {
        onNotify('O‘z loyihangizga fikr qoldirildi (boshqalar yozsa sizga bildirishnoma keladi).');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `${path}/${cid}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5">
      <div className="w-full max-w-6xl h-[93vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white truncate">
              {game.title}
            </h2>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {isSite ? t.catalog.typeWebsite : t.catalog.typeGame} ·{' '}
              {gLabels[game.genre] || GENRE_META[game.genre]?.label} · @{game.authorHandle} ·{' '}
              <span className="tabular-nums">{game.playsCount.toLocaleString('uz-UZ')}</span> {t.catalog.playsWord}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {[
              { id: 'mobile' as const, label: t.studio.phone, icon: Smartphone },
              { id: 'tablet' as const, label: t.studio.tablet, icon: Tablet },
              { id: 'desktop' as const, label: t.studio.wide, icon: Monitor },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setDevice(m.id)}
                title={m.label}
                className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  device === m.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <m.icon className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">{m.label}</span>
              </button>
            ))}

            <button
              onClick={handleToggleFullscreen}
              title={t.studio.fullscreen}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {blobUrl && (
              <a
                href={blobUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={t.player.openExternal}
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            <button
              onClick={async () => {
                await downloadGameCover(game);
                onNotify('Muqova kompyuterga yuklab olindi!');
              }}
              title="Muqovani kompyuterga yuklab olish"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ImageDown className="w-4 h-4" />
            </button>

            <button
              onClick={() => setRunKey((k) => k + 1)}
              title={t.studio.run}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {hasOwnership && (
              <button
                onClick={() => onDownload(game)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">{t.player.download}</span>
              </button>
            )}

            <button
              onClick={onClose}
              aria-label="Yopish"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Play Area — ALWAYS FREE TO PLAY */}
          <div
            ref={stageRef}
            className={`lg:col-span-8 bg-slate-950 flex flex-col items-center justify-center p-3 overflow-hidden ${
              isFullscreen ? 'fixed inset-0 z-[60]' : ''
            }`}
          >
            {isFullscreen && (
              <button
                onClick={handleToggleFullscreen}
                className="fixed top-4 right-4 z-[70] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/90 text-white text-xs font-semibold border border-slate-700"
              >
                <Minimize2 className="w-4 h-4" />
                Yopish
              </button>
            )}

            <div
              className={`h-full transition-all duration-200 flex flex-col ${
                isFullscreen || device === 'desktop'
                  ? 'w-full rounded-xl overflow-hidden'
                  : device === 'tablet'
                  ? 'w-[720px] max-w-full rounded-[22px] border-[6px] border-slate-800 overflow-hidden'
                  : 'w-[360px] max-w-full rounded-[28px] border-[6px] border-slate-800 overflow-hidden'
              }`}
            >
              {isLink && safeExternalUrl ? (
                <>
                  <div className="bg-slate-900 px-3 py-1.5 border-b border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-300 shrink-0">
                    <span className="truncate font-mono">{safeExternalUrl}</span>
                    <a
                      href={safeExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {t.player.openExternal}
                    </a>
                  </div>
                  <iframe
                    key={runKey}
                    title={game.title}
                    src={safeExternalUrl}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    className="w-full flex-1 border-0 bg-white"
                  />
                </>
              ) : (
                <iframe
                  key={runKey}
                  title={game.title}
                  srcDoc={srcDoc}
                  sandbox="allow-scripts allow-pointer-lock"
                  className="w-full h-full border-0 bg-slate-900"
                />
              )}
            </div>
          </div>

          {/* Right Panel */}
          <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
              {/* Purchase Banner for paid games (playing is free, buying unlocks ownership/code/download) */}
              {price > 0 && !hasOwnership && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2">
                  <p className="text-[11px] text-amber-800 dark:text-amber-200 leading-snug">
                    {t.player.freePlayNote} ({userCoins.toLocaleString('uz-UZ')} FC)
                  </p>
                  <button
                    disabled={buying}
                    onClick={async () => {
                      if (!profile) {
                        onRequireAuth();
                        return;
                      }
                      setBuying(true);
                      try {
                        await onBuyGame(game);
                      } finally {
                        setBuying(false);
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold disabled:opacity-60"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    {buying ? '...' : `${t.player.buyOwnership} — ${price} FC`}
                  </button>
                </div>
              )}

              {price > 0 && isPurchased && !isOwner && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <Check className="w-4 h-4" />
                  {t.player.owned}
                </div>
              )}

              {price > 0 && isOwner && (
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  Bu sizning loyihangiz. Boshqa foydalanuvchilarga bu yerda{' '}
                  <strong className="text-amber-600 dark:text-amber-400">
                    {t.catalog.buyTag} — {price} FC
                  </strong>{' '}
                  tugmasi ko‘rinadi.
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => onToggleLike(game)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    isLiked
                      ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                  <span className="tabular-nums">{game.likesCount.toLocaleString('uz-UZ')}</span>
                </button>
                <button
                  onClick={() => onToggleFavorite(game)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    isFavorited
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${isFavorited ? 'fill-current' : ''}`} />
                  {isFavorited ? t.player.saved : t.player.save}
                </button>
                {hasOwnership && (
                  <button
                    onClick={() => onRemix(game)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Code2 className="w-4 h-4" />
                    {t.player.code}
                  </button>
                )}
              </div>

              {isOwner &&
                (confirmDelete ? (
                  <button
                    onClick={async () => {
                      await onDeleteGame(game);
                      onClose();
                    }}
                    className="w-full py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                  >
                    {t.player.confirmDeleteMine}
                  </button>
                ) : (
                  <button
                    onClick={() => setConfirmDelete(true)}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t.player.deleteMine}
                  </button>
                ))}
            </div>

            <div className="flex border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
              {[
                { id: 'comments', label: t.player.comments },
                { id: 'leaderboard', label: t.player.leaderboard },
                { id: 'about', label: t.player.about },
              ].map((tb) => (
                <button
                  key={tb.id}
                  onClick={() => setTab(tb.id as typeof tab)}
                  className={`flex-1 py-2.5 border-b-2 transition-colors ${
                    tab === tb.id
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tb.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {tab === 'about' && (
                <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
                  <p className="leading-relaxed">{game.description || '—'}</p>
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">{t.player.type}</span>
                      <span className="font-medium text-slate-900 dark:text-white">
                        {isSite ? t.catalog.typeWebsite : t.catalog.typeGame} ·{' '}
                        {isLink ? t.catalog.modeLink : t.studio.modeCode}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">{t.player.controls}</span>
                      <span className="font-medium text-slate-900 dark:text-white text-right max-w-[60%]">
                        {game.controlsHint || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">{t.player.price}</span>
                      <span className="font-medium text-amber-600 dark:text-amber-400 tabular-nums">
                        {price === 0 ? t.catalog.free : `${price} FC`}
                      </span>
                    </div>
                    {typeof game.qualityScore === 'number' && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">{t.player.quality}</span>
                        <span className="font-medium text-emerald-600 tabular-nums">
                          {game.qualityScore} / 100
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-slate-500">{t.player.downloads}</span>
                      <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                        {game.downloadsCount.toLocaleString('uz-UZ')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">{t.player.version}</span>
                      <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                        v{game.version}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'leaderboard' && (
                <div className="space-y-2">
                  {scores.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-500 space-y-2">
                      <Trophy className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-700" />
                      <p>{t.player.noScores}</p>
                    </div>
                  ) : (
                    scores.map((s, idx) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-slate-800 text-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 text-xs font-bold text-slate-400 tabular-nums">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {s.displayName}
                            </div>
                            <div className="text-xs text-slate-500 truncate">@{s.handle}</div>
                          </div>
                        </div>
                        <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                          {s.score.toLocaleString('uz-UZ')}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'comments' && (
                <div className="space-y-4">
                  <form onSubmit={handlePostComment} className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{t.player.rating}</span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setRating(n)}
                            className={`w-6 h-6 rounded text-xs font-bold ${
                              n <= rating
                                ? 'bg-amber-500 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        maxLength={300}
                        placeholder={t.player.commentPlaceholder}
                        className="flex-1 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </form>

                  <div className="space-y-3">
                    {comments.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-6">
                        {t.player.noComments}
                      </p>
                    ) : (
                      comments.map((c) => (
                        <div
                          key={c.id}
                          className="pb-3 border-b border-slate-100 dark:border-slate-800 space-y-1"
                        >
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {c.authorName}{' '}
                              <span className="font-normal text-slate-500">@{c.authorHandle}</span>
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-semibold text-amber-600 tabular-nums">{c.rating}/5</span>
                              {profile && c.authorId === profile.uid && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await deleteDoc(doc(db, 'games', game.id, 'comments', c.id));
                                      setComments((prev) => prev.filter((item) => item.id !== c.id));
                                      onNotify('Izoh o‘chirildi');
                                    } catch (err) {
                                      handleFirestoreError(
                                        err,
                                        OperationType.DELETE,
                                        `games/${game.id}/comments/${c.id}`
                                      );
                                    }
                                  }}
                                  className="text-slate-400 hover:text-rose-600"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {c.text}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
