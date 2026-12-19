import { useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import { COVER_IMAGES } from '../data/catalog';

interface Props {
  coverKey: string;
  coverDataUrl?: string;
  accentColor: string;
  title: string;
  className?: string;
}

export function GameCover({ coverKey, coverDataUrl, accentColor, title, className = '' }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  const src =
    coverDataUrl && coverDataUrl.startsWith('data:image/')
      ? coverDataUrl
      : COVER_IMAGES[coverKey];

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={title}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full relative flex items-center justify-center overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(135deg, ${accentColor} 0%, #0F172A 100%)`,
      }}
    >
      <svg
        viewBox="0 0 320 240"
        className="absolute inset-0 w-full h-full opacity-25"
        aria-hidden="true"
      >
        <defs>
          <pattern id={`g-${coverKey}`} width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#FFFFFF" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="320" height="240" fill={`url(#g-${coverKey})`} />
        <rect x="44" y="42" width="68" height="68" rx="14" transform="rotate(-12 78 76)" fill="#FFFFFF" opacity="0.22" />
        <circle cx="250" cy="176" r="46" fill="#FFFFFF" opacity="0.18" />
      </svg>
      <div className="relative z-10 flex flex-col items-center gap-2 text-white px-4 text-center">
        <Gamepad2 className="w-9 h-9 opacity-90" />
        <span className="font-display font-semibold text-base tracking-tight line-clamp-2">
          {title}
        </span>
      </div>
    </div>
  );
}
