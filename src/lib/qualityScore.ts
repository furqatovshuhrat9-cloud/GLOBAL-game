import { sanitizeExternalUrl } from './downloadGame';
import type { SourceMode } from '../types';

export interface QualityCheck {
  label: string;
  passed: boolean;
  points: number;
}

export interface QualityEvaluation {
  score: number;
  tier: string;
  baseCoins: number;
  quantityBonus: number;
  totalCoins: number;
  checks: QualityCheck[];
}

export function evaluateGameQuality(params: {
  title: string;
  description: string;
  controlsHint: string;
  code: string;
  sourceMode?: SourceMode;
  externalUrl?: string;
  mobileReady: boolean;
  hasCustomCover: boolean;
  publishedGamesCount: number;
}): QualityEvaluation {
  const c = params.code || '';
  const isLink = params.sourceMode === 'link';
  const validUrl = Boolean(sanitizeExternalUrl(params.externalUrl));

  const checks: QualityCheck[] = isLink
    ? [
        {
          label: 'To‘g‘ri HTTPS/HTTP havola',
          passed: validUrl,
          points: 35,
        },
        {
          label: 'Nom (3+ belgi)',
          passed: params.title.trim().length >= 3,
          points: 15,
        },
        {
          label: 'Batafsil tavsif (20+ belgi)',
          passed: params.description.trim().length >= 20,
          points: 20,
        },
        {
          label: 'Boshqaruv yoki foydalanish izohi',
          passed: params.controlsHint.trim().length >= 5,
          points: 15,
        },
        {
          label: 'Mobil moslik',
          passed: params.mobileReady,
          points: 5,
        },
        {
          label: 'Shaxsiy muqova yuklangan',
          passed: params.hasCustomCover,
          points: 10,
        },
      ]
    : [
        {
          label: 'Kod hajmi (400+ belgi)',
          passed: c.length >= 400,
          points: 15,
        },
        {
          label: 'Chuqur mantiq (1500+ belgi)',
          passed: c.length >= 1500,
          points: 15,
        },
        {
          label: 'Canvas yoki SVG grafika',
          passed: /<canvas|<svg|getContext/i.test(c),
          points: 15,
        },
        {
          label: 'Animatsiya sikli (requestAnimationFrame / setInterval)',
          passed: /requestAnimationFrame|setInterval/i.test(c),
          points: 15,
        },
        {
          label: 'Boshqaruv hodisalari (klaviatura / pointer / click)',
          passed: /addEventListener|onclick|onpointerdown|keydown|touchstart/i.test(c),
          points: 15,
        },
        {
          label: 'Ovoz yoki reyting ko‘prigi (AudioContext / BLOXFORGE_SCORE)',
          passed: /AudioContext|BLOXFORGE_SCORE/i.test(c),
          points: 10,
        },
        {
          label: 'To‘liq tavsif va boshqaruv eslatmasi',
          passed:
            params.title.trim().length >= 3 &&
            params.description.trim().length >= 20 &&
            params.controlsHint.trim().length >= 5,
          points: 10,
        },
        {
          label: 'Mobil moslik yoki shaxsiy muqova',
          passed: params.mobileReady || params.hasCustomCover,
          points: 5,
        },
      ];

  const score = Math.min(
    100,
    checks.reduce((sum, ch) => sum + (ch.passed ? ch.points : 0), 0)
  );

  const tier =
    score >= 85 ? 'Usta' : score >= 65 ? 'A’lo' : score >= 40 ? 'Yaxshi' : 'Boshlang‘ich';

  const baseCoins = Math.round(20 + score * 2.8);
  const quantityBonus = Math.min(200, params.publishedGamesCount * 25);
  const totalCoins = Math.min(500, baseCoins + quantityBonus);

  return { score, tier, baseCoins, quantityBonus, totalCoins, checks };
}
