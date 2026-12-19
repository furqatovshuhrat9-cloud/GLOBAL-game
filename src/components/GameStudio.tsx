import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Coins,
  Download,
  ExternalLink,
  Gamepad2,
  Globe,
  ImageDown,
  Link2,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import { COVER_OPTIONS, GENRE_META } from '../data/catalog';
import {
  buildStandaloneGameHtml,
  downloadGameToDevice,
  sanitizeExternalUrl,
} from '../lib/downloadGame';
import { compressImageToDataUrl, downloadGameCover } from '../lib/downloadCover';
import { GENRE_LABELS, TRANSLATIONS } from '../lib/i18n';
import { evaluateGameQuality } from '../lib/qualityScore';
import { GameCover } from './GameCover';
import type {
  ContentType,
  GameGenre,
  GameRecord,
  LangCode,
  PublicProfile,
  SourceMode,
} from '../types';

const EMPTY_GAME_CODE = `<!doctype html>
<html lang="uz">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<title>Mening O‘yinim</title>
<style>
  html,body{margin:0;height:100%;background:#0f172a;color:#f8fafc;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center}
</style>
</head>
<body>
  <canvas id="game"></canvas>
  <script>
    // O‘yiningiz yoki saytingiz kodini shu yerga yozing
  </script>
</body>
</html>`;

interface Props {
  profile: PublicProfile | null;
  initialGame: GameRecord | null;
  publishedGamesCount: number;
  lang: LangCode;
  onPublish: (draft: {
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
  }) => Promise<void>;
  onDeleteGame: (game: GameRecord) => Promise<void>;
  onRequireAuth: () => void;
  onNotify: (msg: string) => void;
}

export function GameStudio({
  profile,
  initialGame,
  publishedGamesCount,
  lang,
  onPublish,
  onDeleteGame,
  onRequireAuth,
  onNotify,
}: Props) {
  const t = TRANSLATIONS[lang];
  const gLabels = GENRE_LABELS[lang];
  const isOwnerEditing =
    Boolean(initialGame) && Boolean(profile) && initialGame?.authorId === profile?.uid;

  const [title, setTitle] = useState(
    initialGame ? (isOwnerEditing ? initialGame.title : `${initialGame.title} (Remiks)`) : ''
  );
  const [description, setDescription] = useState(initialGame?.description || '');
  const [genre, setGenre] = useState<GameGenre>(initialGame?.genre || 'arcade');
  const [itemType, setItemType] = useState<ContentType>(initialGame?.itemType || 'game');
  const [sourceMode, setSourceMode] = useState<SourceMode>(initialGame?.sourceMode || 'code');
  const [externalUrl, setExternalUrl] = useState<string>(initialGame?.externalUrl || '');
  const [coverKey, setCoverKey] = useState(initialGame?.coverKey || 'runner');
  const [coverDataUrl, setCoverDataUrl] = useState<string>(initialGame?.coverDataUrl || '');
  const [controlsHint, setControlsHint] = useState(initialGame?.controlsHint || '');
  const [visibility, setVisibility] = useState<'public' | 'private'>(
    initialGame?.visibility || 'public'
  );
  const [mobileReady, setMobileReady] = useState(initialGame?.mobileReady ?? true);
  const [price, setPrice] = useState<number>(initialGame?.price ?? 0);
  const [code, setCode] = useState(initialGame?.code || EMPTY_GAME_CODE);
  const [previewCode, setPreviewCode] = useState(initialGame?.code || EMPTY_GAME_CODE);
  const [previewMode, setPreviewMode] = useState<'mobile' | 'tablet' | 'desktop'>('mobile');
  const [expanded, setExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!initialGame) return;
    const ownerEdit = Boolean(profile) && initialGame.authorId === profile?.uid;
    setTitle(ownerEdit ? initialGame.title : `${initialGame.title} (Remiks)`);
    setDescription(initialGame.description);
    setGenre(initialGame.genre);
    setItemType(initialGame.itemType || (initialGame.genre === 'website' ? 'website' : 'game'));
    setSourceMode(initialGame.sourceMode || 'code');
    setExternalUrl(initialGame.externalUrl || '');
    setCoverKey(initialGame.coverKey);
    setCoverDataUrl(initialGame.coverDataUrl || '');
    setControlsHint(initialGame.controlsHint);
    setVisibility(initialGame.visibility);
    setMobileReady(initialGame.mobileReady);
    setPrice(initialGame.price ?? 0);
    setCode(initialGame.code || EMPTY_GAME_CODE);
    setPreviewCode(initialGame.code || EMPTY_GAME_CODE);
    setConfirmDelete(false);
    setRunKey((k) => k + 1);
  }, [initialGame, profile]);

  const safeLinkUrl = useMemo(() => sanitizeExternalUrl(externalUrl), [externalUrl]);

  const quality = useMemo(
    () =>
      evaluateGameQuality({
        title,
        description,
        controlsHint,
        code,
        sourceMode,
        externalUrl,
        mobileReady,
        hasCustomCover: Boolean(coverDataUrl),
        publishedGamesCount,
      }),
    [title, description, controlsHint, code, sourceMode, externalUrl, mobileReady, coverDataUrl, publishedGamesCount]
  );

  const srcDoc = useMemo(
    () =>
      buildStandaloneGameHtml({
        title: title || 'Mening O‘yinim',
        authorName: profile?.displayName || 'Muallif',
        code: previewCode,
        sourceMode,
        externalUrl: safeLinkUrl,
      }),
    [title, profile?.displayName, previewCode, sourceMode, safeLinkUrl]
  );

  const [blobUrl, setBlobUrl] = useState<string>('');
  useEffect(() => {
    if (sourceMode === 'link') {
      setBlobUrl(safeLinkUrl);
      return;
    }
    const blob = new Blob([srcDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [srcDoc, sourceMode, safeLinkUrl]);

  const handleRun = () => {
    setPreviewCode(code);
    setRunKey((k) => k + 1);
    onNotify('Qayta ishga tushirildi');
  };

  const handleResetEditor = () => {
    setCode(EMPTY_GAME_CODE);
    setPreviewCode(EMPTY_GAME_CODE);
    setExternalUrl('');
    setRunKey((k) => k + 1);
    onNotify('Muharrir tozalandi');
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setCoverDataUrl(dataUrl);
      onNotify('Shaxsiy muqova yuklandi!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Muqova yuklashda xatolik');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadCover = async () => {
    const accentColor = COVER_OPTIONS.find((c) => c.key === coverKey)?.accent || '#2563EB';
    await downloadGameCover({
      title: title.trim() || 'BloxForge',
      coverKey,
      coverDataUrl: coverDataUrl || undefined,
      accentColor,
    });
    onNotify('Muqova kompyuterga yuklab olindi!');
  };

  const handleDownload = () => {
    downloadGameToDevice({
      id: 'studio_item',
      title: title.trim() || 'mening-loyiham',
      authorName: profile?.displayName || 'BloxForge',
      code,
      sourceMode,
      externalUrl: safeLinkUrl,
    });
    onNotify('HTML fayl yuklab olindi');
  };

  const handleToggleFullscreen = async () => {
    const el = previewContainerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setExpanded(false);
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
        setExpanded(true);
      } else {
        setExpanded((v) => !v);
      }
    } catch {
      setExpanded((v) => !v);
    }
  };

  const handlePublishClick = async () => {
    if (!profile) {
      onRequireAuth();
      return;
    }
    if (title.trim().length < 2) {
      onNotify('Nom kamida 2 ta belgi bo‘lsin');
      return;
    }
    if (sourceMode === 'link') {
      if (!safeLinkUrl) {
        onNotify('To‘g‘ri havola kiriting (https://... yoki http://...)');
        return;
      }
    } else if (code.trim().length < 20) {
      onNotify('Kod juda qisqa (kamida 20 ta belgi)');
      return;
    }
    const accentColor = COVER_OPTIONS.find((c) => c.key === coverKey)?.accent || '#2563EB';
    const cleanPrice = Math.max(0, Math.min(5000, Math.floor(Number(price) || 0)));
    const finalCode =
      sourceMode === 'link'
        ? `<!-- External link: ${safeLinkUrl} -->`.slice(0, 520)
        : code.slice(0, 180000);

    setPublishing(true);
    try {
      await onPublish({
        editingId: isOwnerEditing ? initialGame?.id : undefined,
        title: title.trim().slice(0, 64),
        description: description.trim().slice(0, 400),
        genre,
        itemType,
        sourceMode,
        externalUrl: sourceMode === 'link' ? safeLinkUrl.slice(0, 500) : '',
        coverKey,
        coverDataUrl: coverDataUrl || undefined,
        accentColor,
        controlsHint: controlsHint.trim().slice(0, 160),
        visibility,
        mobileReady,
        price: cleanPrice,
        qualityScore: quality.score,
        rewardCoins: quality.totalCoins,
        code: finalCode,
      });
    } finally {
      setPublishing(false);
    }
  };

  const accentColor = COVER_OPTIONS.find((c) => c.key === coverKey)?.accent || '#2563EB';

  return (
    <div className="space-y-5">
      {/* Studio Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
        <div className="space-y-0.5">
          <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
            {t.studio.title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.studio.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleResetEditor}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold whitespace-nowrap"
          >
            {t.studio.clear}
          </button>

          {isOwnerEditing && initialGame && (
            confirmDelete ? (
              <button
                onClick={async () => {
                  await onDeleteGame(initialGame);
                  setConfirmDelete(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.studio.confirmDelete}
              </button>
            ) : (
              <button
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 text-xs font-semibold whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.studio.delete}
              </button>
            )
          )}

          <button
            onClick={handleRun}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            {t.studio.run}
          </button>

          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {t.studio.downloadHtml}
          </button>

          <button
            onClick={handlePublishClick}
            disabled={publishing}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {publishing
              ? t.studio.saving
              : isOwnerEditing
              ? t.studio.update
              : t.studio.publish}
          </button>
        </div>
      </div>

      {/* Type & Source Mode Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            {t.studio.contentType}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setItemType('game');
                if (genre === 'website') setGenre('arcade');
              }}
              className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                itemType === 'game'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
              {t.catalog.typeGame}
            </button>
            <button
              type="button"
              onClick={() => {
                setItemType('website');
                setGenre('website');
              }}
              className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                itemType === 'website'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Globe className="w-4 h-4" />
              {t.catalog.typeWebsite}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            {t.studio.sourceMode}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSourceMode('code')}
              className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                sourceMode === 'code'
                  ? 'bg-blue-600 text-white border-transparent'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Code2 className="w-4 h-4" />
              {t.studio.modeCode}
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('link')}
              className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                sourceMode === 'link'
                  ? 'bg-blue-600 text-white border-transparent'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Link2 className="w-4 h-4" />
              {t.studio.modeLink}
            </button>
          </div>
        </div>
      </div>

      {/* Metadata + Cover Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
        <div className="lg:col-span-3 flex flex-col gap-2">
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
            <GameCover
              coverKey={coverKey}
              coverDataUrl={coverDataUrl || undefined}
              accentColor={accentColor}
              title={title || 'Muqova'}
            />
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadCover}
            className="hidden"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Upload className="w-3.5 h-3.5" />
              {t.studio.uploadCover}
            </button>
            <button
              type="button"
              onClick={handleDownloadCover}
              className="inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ImageDown className="w-3.5 h-3.5" />
              {t.studio.saveCover}
            </button>
          </div>
        </div>

        <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t.studio.name}
            </label>
            <input
              type="text"
              value={title}
              maxLength={64}
              placeholder={itemType === 'website' ? 'Masalan: Mening saytim' : 'Masalan: Kosmik poyga'}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t.studio.genre}
            </label>
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value as GameGenre)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            >
              {(Object.keys(GENRE_META) as GameGenre[]).map((g) => (
                <option key={g} value={g}>
                  {gLabels[g] || GENRE_META[g].label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t.studio.presetCover}
            </label>
            <select
              value={coverKey}
              onChange={(e) => {
                setCoverKey(e.target.value);
                setCoverDataUrl('');
              }}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            >
              {COVER_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t.studio.priceLabel}
            </label>
            <input
              type="number"
              min={0}
              max={5000}
              value={price}
              onChange={(e) => setPrice(Math.max(0, Math.min(5000, Number(e.target.value) || 0)))}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t.studio.controlsHint}
            </label>
            <input
              type="text"
              value={controlsHint}
              maxLength={160}
              placeholder="Strelkalar / Sensor"
              onChange={(e) => setControlsHint(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t.studio.visibility}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisibility(visibility === 'public' ? 'private' : 'public')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800"
              >
                {visibility === 'public' ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                {visibility === 'public' ? 'Ommaviy (hamma ko‘radi)' : 'Shaxsiy (faqat men)'}
              </button>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={mobileReady}
                  onChange={(e) => setMobileReady(e.target.checked)}
                  className="rounded accent-blue-600"
                />
                {t.studio.mobile}
              </label>
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t.studio.description}
            </label>
            <input
              type="text"
              value={description}
              maxLength={400}
              placeholder="Loyiha haqida qisqacha yozing..."
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Live Quality & Reward Calculator */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-display font-bold text-slate-900 dark:text-white">
              {t.studio.qualityTitle}: {quality.score}/100 ({quality.tier})
            </div>
            <div className="text-xs text-slate-500">
              {quality.baseCoins} FC · +{quality.quantityBonus} FC ({publishedGamesCount})
            </div>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm font-bold tabular-nums">
            <Coins className="w-4 h-4" />
            +{quality.totalCoins} FC
          </div>
        </div>
        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-emerald-600 transition-all duration-200"
            style={{ width: `${quality.score}%` }}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
          {quality.checks.map((ch) => (
            <div
              key={ch.label}
              className={`flex items-center gap-1.5 ${
                ch.passed ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-slate-400'
              }`}
            >
              <Check className={`w-3.5 h-3.5 shrink-0 ${ch.passed ? 'opacity-100' : 'opacity-30'}`} />
              <span className="truncate">{ch.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Editor / Link Input + Live Result Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {sourceMode === 'link' ? (
          <div className="xl:col-span-6 flex flex-col justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-display font-bold text-lg text-slate-900 dark:text-white">
                <Link2 className="w-5 h-5 text-blue-600" />
                {t.studio.externalUrl}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                O‘yin yoki veb-saytingiz havolasini kiriting (faqat HTTPS/HTTP). Ba’zi saytlar xavfsizlik sababli oyna ichida ko‘rinmasligi mumkin — foydalanuvchilar ularni yangi oynada ochishlari mumkin.
              </p>
            </div>
            <input
              type="url"
              value={externalUrl}
              maxLength={500}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-white"
            />
            {externalUrl.trim() && !safeLinkUrl && (
              <div className="text-xs font-semibold text-rose-600">
                Faqat https:// yoki http:// bilan boshlanadigan to‘g‘ri havola kiriting.
              </div>
            )}
            {safeLinkUrl && (
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href={safeLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  <ExternalLink className="w-4 h-4" />
                  {t.studio.newWindow}
                </a>
                <span className="text-xs text-emerald-600 font-semibold">Havola tayyor</span>
              </div>
            )}
          </div>
        ) : (
          <div className="xl:col-span-6 flex flex-col bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden min-h-[540px]">
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800 text-xs text-slate-400">
              <span className="font-mono font-medium text-slate-200">index.html</span>
              <span className="tabular-nums">{code.length.toLocaleString('uz-UZ')} / 180 000</span>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              aria-label="Kod muharriri"
              className="flex-1 w-full p-4 bg-slate-950 text-slate-100 font-mono text-[13px] leading-relaxed resize-none focus:outline-none"
            />
          </div>
        )}

        <div
          ref={previewContainerRef}
          className={`flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden min-h-[540px] ${
            expanded ? 'fixed inset-2 z-50' : 'xl:col-span-6'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {t.studio.liveResult}
            </span>
            <div className="flex items-center gap-1">
              {[
                { id: 'mobile' as const, label: t.studio.phone, icon: Smartphone },
                { id: 'tablet' as const, label: t.studio.tablet, icon: Tablet },
                { id: 'desktop' as const, label: t.studio.wide, icon: Monitor },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setPreviewMode(m.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold ${
                    previewMode === m.id
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <m.icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{m.label}</span>
                </button>
              ))}
              <button
                onClick={handleToggleFullscreen}
                title={t.studio.fullscreen}
                className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              {blobUrl && (
                <a
                  href={blobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={t.studio.newWindow}
                  className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                onClick={handleRun}
                title={t.studio.run}
                className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 bg-slate-950 p-4 flex items-center justify-center overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                previewMode === 'mobile'
                  ? 'w-[340px] max-w-full rounded-[28px] border-[6px] border-slate-800 overflow-hidden'
                  : previewMode === 'tablet'
                  ? 'w-[680px] max-w-full rounded-[20px] border-[6px] border-slate-800 overflow-hidden'
                  : 'w-full rounded-xl overflow-hidden'
              }`}
            >
              {sourceMode === 'link' ? (
                safeLinkUrl ? (
                  <iframe
                    key={`${runKey}-${safeLinkUrl}`}
                    title="Havola ko‘rinishi"
                    src={safeLinkUrl}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    className="w-full h-full min-h-[450px] border-0 bg-white"
                  />
                ) : (
                  <div className="w-full h-full min-h-[450px] flex items-center justify-center text-xs text-slate-400 p-6 text-center">
                    {t.studio.externalUrl}
                  </div>
                )
              ) : (
                <iframe
                  key={runKey}
                  title="Studiya jonli ko‘rinishi"
                  srcDoc={srcDoc}
                  sandbox="allow-scripts allow-pointer-lock"
                  className="w-full h-full min-h-[450px] border-0 bg-slate-900"
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
