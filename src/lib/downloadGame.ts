import type { GameRecord } from '../types';

export function sanitizeExternalUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return u.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function buildStandaloneGameHtml(
  game: Pick<GameRecord, 'title' | 'authorName' | 'code' | 'sourceMode' | 'externalUrl'>
): string {
  const safeTitle = game.title.replace(/[<>&"]/g, (ch) =>
    ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : '&quot;'
  );

  const safeUrl = sanitizeExternalUrl(game.externalUrl);
  if (game.sourceMode === 'link' && safeUrl) {
    const escapedUrl = safeUrl.replace(/"/g, '&quot;');
    return `<!doctype html>
<html lang="uz">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} — BloxForge</title>
  <style>
    html,body{margin:0;height:100%;background:#0f172a;color:#f8fafc;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;box-sizing:border-box}
    .card{max-width:440px;background:#1e293b;border:1px solid #334155;border-radius:16px;padding:28px}
    a{display:inline-block;margin-top:16px;padding:12px 24px;border-radius:10px;background:#2563eb;color:#fff;text-decoration:none;font-weight:700}
    p{color:#cbd5e1;font-size:14px;word-break:break-all}
  </style>
</head>
<body>
  <div class="card">
    <h2>${safeTitle}</h2>
    <p>${escapedUrl}</p>
    <a href="${escapedUrl}" target="_blank" rel="noopener noreferrer">Ochish</a>
  </div>
</body>
</html>`;
  }

  const raw = (game.code || '').trim();
  const hasDoc = /^<!doctype/i.test(raw) || /<html[\s>]/i.test(raw);
  if (hasDoc) {
    return raw;
  }

  return `<!doctype html>
<html lang="uz">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <title>${safeTitle} — BloxForge</title>
  <style>
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #0f172a;
      color: #f8fafc;
      font-family: system-ui, -apple-system, sans-serif;
      touch-action: manipulation;
    }
  </style>
</head>
<body>
${raw}
</body>
</html>`;
}

export function downloadGameToDevice(
  game: Pick<GameRecord, 'title' | 'authorName' | 'code' | 'id' | 'sourceMode' | 'externalUrl'>
): void {
  const html = buildStandaloneGameHtml(game);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const slug =
    game.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || game.id;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${slug}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
