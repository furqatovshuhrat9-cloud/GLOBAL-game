import { COVER_IMAGES } from '../data/catalog';
import type { GameRecord } from '../types';

export async function compressImageToDataUrl(file: File, maxW = 640, maxH = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Faylni o‘qib bo‘lmadi'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Rasm noto‘g‘ri formatda'));
      img.onload = () => {
        const scale = Math.min(maxW / img.width, maxH / img.height, 1);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas ishga tushmadi'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const out = canvas.toDataURL('image/jpeg', 0.78);
        if (out.length > 130000) {
          resolve(canvas.toDataURL('image/jpeg', 0.58));
        } else {
          resolve(out);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function triggerDownload(url: string, filename: string, revoke = false): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (revoke) {
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  }
}

export async function downloadGameCover(
  game: Pick<GameRecord, 'title' | 'coverKey' | 'coverDataUrl' | 'accentColor'>
): Promise<void> {
  const slug =
    game.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'muqova';

  // 1. Uploaded custom cover data URL
  if (game.coverDataUrl && game.coverDataUrl.startsWith('data:image/')) {
    triggerDownload(game.coverDataUrl, `${slug}-muqova.jpg`);
    return;
  }

  // 2. Built-in generated cover artwork -> draw to canvas for reliable PNG export
  const imgSrc = COVER_IMAGES[game.coverKey];
  if (imgSrc) {
    try {
      const res = await fetch(imgSrc);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      triggerDownload(objUrl, `${slug}-muqova.jpg`, true);
      return;
    } catch {
      triggerDownload(imgSrc, `${slug}-muqova.jpg`);
      return;
    }
  }

  // 3. Procedural vector cover rendered onto high-res PNG canvas
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, game.accentColor || '#2563EB');
  grad.addColorStop(1, '#0F172A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  for (let x = 0; x < canvas.width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.arc(980, 720, 180, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 84px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.title.slice(0, 28) || 'BloxForge', canvas.width / 2, canvas.height / 2);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `${slug}-muqova.png`, true);
  }, 'image/png');
}

export function downloadSvgElementAsPng(svgEl: SVGSVGElement | null, filename: string): boolean {
  if (!svgEl) return false;
  const xml = new XMLSerializer().serializeToString(svgEl);
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(0, 0, 512, 512);
      ctx.drawImage(img, 0, 0, 512, 512);
      canvas.toBlob((blob) => {
        if (blob) {
          const pngUrl = URL.createObjectURL(blob);
          triggerDownload(pngUrl, `${filename}.png`, true);
        }
      }, 'image/png');
    }
    URL.revokeObjectURL(url);
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
  return true;
}
