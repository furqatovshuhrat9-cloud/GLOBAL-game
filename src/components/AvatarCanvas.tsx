import type { RefObject } from 'react';
import type { AvatarConfig } from '../types';

interface Props {
  config: AvatarConfig;
  size?: number;
  className?: string;
  svgRef?: RefObject<SVGSVGElement | null>;
}

const AURA_COLORS: Record<string, string> = {
  gold: '#F59E0B',
  cobalt: '#2563EB',
  emerald: '#10B981',
  rose: '#EC4899',
  violet: '#7C3AED',
  flame: '#F97316',
  rainbow: '#8B5CF6',
};

export function AvatarCanvas({ config, size = 140, className = '', svgRef }: Props) {
  const body = config.bodyType || 'blocky';
  const isGirl = body === 'girl';
  const isBoy = body === 'boy';
  const skin = config.skinColor || '#F6C9A5';
  const hair = config.hairColor || '#1E293B';
  const shirt = config.shirtColor || '#2563EB';
  const pants = config.pantsColor || '#1E3A8A';
  const shoes = config.shoesColor || '#0F172A';
  const hairStyle = config.hairStyle || 'short';
  const auraColor = AURA_COLORS[config.aura] || null;

  // Slightly slimmer waist/shoulders for girl, broader shoulders for boy, classic square for blocky
  const torsoX = isGirl ? 59 : isBoy ? 53 : 55;
  const torsoW = isGirl ? 42 : isBoy ? 54 : 50;
  const leftArmX = isGirl ? 42 : isBoy ? 34 : 36;
  const rightArmX = isGirl ? 103 : isBoy ? 110 : 108;
  const armW = isGirl ? 14 : 16;

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-2xl flex items-center justify-center overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0 ${className}`}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 160 160"
        width={size}
        height={size}
        role="img"
        aria-label="Avatar ko‘rinishi"
      >
        {auraColor && (
          <>
            {config.aura === 'rainbow' ? (
              <>
                <circle cx="80" cy="84" r="62" fill="none" stroke="#EC4899" strokeWidth="3" opacity="0.55" />
                <circle cx="80" cy="84" r="55" fill="none" stroke="#F59E0B" strokeWidth="3" strokeDasharray="10 6" opacity="0.7" />
                <circle cx="80" cy="84" r="48" fill="none" stroke="#3B82F6" strokeWidth="3" strokeDasharray="6 6" opacity="0.75" />
              </>
            ) : (
              <>
                <circle cx="80" cy="84" r="58" fill={auraColor} opacity="0.18" />
                <circle cx="80" cy="84" r="52" fill="none" stroke={auraColor} strokeWidth="2.8" strokeDasharray="8 6" opacity="0.75" />
              </>
            )}
          </>
        )}

        {/* Back Accessories */}
        {config.accessory === 'cape' && (
          <path d="M44 74 L116 74 L130 146 L30 146 Z" fill="#DC2626" stroke="#991B1B" strokeWidth="2" />
        )}
        {config.accessory === 'wings' && (
          <g fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.8">
            <path d="M56 80 C24 52 10 68 18 96 C26 112 42 106 56 98 Z" />
            <path d="M104 80 C136 52 150 68 142 96 C134 112 118 106 104 98 Z" />
          </g>
        )}
        {config.accessory === 'jetpack' && (
          <g>
            <rect x="38" y="76" width="16" height="32" rx="6" fill="#475569" stroke="#1E293B" strokeWidth="1.5" />
            <rect x="106" y="76" width="16" height="32" rx="6" fill="#475569" stroke="#1E293B" strokeWidth="1.5" />
            <path d="M41 108 L46 122 L51 108 Z" fill="#F97316" />
            <path d="M109 108 L114 122 L119 108 Z" fill="#F97316" />
          </g>
        )}
        {config.accessory === 'sword' && (
          <g transform="translate(80 80) rotate(-35)">
            <rect x="-4" y="-58" width="8" height="72" rx="2" fill="#CBD5E1" stroke="#475569" strokeWidth="1.5" />
            <rect x="-12" y="10" width="24" height="5" rx="2" fill="#F59E0B" />
            <rect x="-3" y="15" width="6" height="14" rx="2" fill="#1E293B" />
          </g>
        )}
        {config.accessory === 'backpack' && (
          <g>
            <rect x="40" y="78" width="80" height="30" rx="10" fill="#059669" stroke="#065F46" strokeWidth="2" />
          </g>
        )}

        {/* Long hair behind shoulders */}
        {(hairStyle === 'long' || hairStyle === 'bob') && config.hat !== 'astronaut' && (
          <path
            d={
              hairStyle === 'long'
                ? 'M50 42 C50 22 110 22 110 42 L113 102 C104 106 98 100 94 94 L66 94 C62 100 56 106 47 102 Z'
                : 'M50 42 C50 22 110 22 110 42 L111 72 C104 75 96 74 92 70 L68 70 C64 74 56 75 49 72 Z'
            }
            fill={hair}
          />
        )}
        {hairStyle === 'ponytail' && config.hat !== 'astronaut' && (
          <path d="M104 42 C122 36 130 56 120 78 C114 70 112 60 103 52 Z" fill={hair} />
        )}
        {hairStyle === 'bun' && config.hat !== 'astronaut' && (
          <circle cx="80" cy="20" r="13" fill={hair} />
        )}

        {/* Ground shadow */}
        <ellipse cx="80" cy="147" rx="34" ry="5.5" fill="#0F172A" opacity="0.14" />

        {/* Legs / Skirt / Pants */}
        {isGirl ? (
          <>
            <path d="M56 106 L104 106 L111 124 L49 124 Z" fill={pants} />
            <rect x="59" y="120" width="17" height="17" rx="3" fill={skin} />
            <rect x="84" y="120" width="17" height="17" rx="3" fill={skin} />
            <rect x="57" y="135" width="21" height="9" rx="4" fill={shoes} />
            <rect x="82" y="135" width="21" height="9" rx="4" fill={shoes} />
          </>
        ) : (
          <>
            <rect x="57" y="110" width="20" height="27" rx="4" fill={pants} />
            <rect x="83" y="110" width="20" height="27" rx="4" fill={pants} />
            <rect x="56" y="135" width="22" height="9" rx="4" fill={shoes} />
            <rect x="82" y="135" width="22" height="9" rx="4" fill={shoes} />
          </>
        )}

        {/* Arms */}
        <rect x={leftArmX} y="74" width={armW} height="34" rx="6" fill={skin} />
        <rect x={leftArmX} y="74" width={armW} height="15" rx="4" fill={shirt} />
        <rect x={rightArmX} y="74" width={armW} height="34" rx="6" fill={skin} />
        <rect x={rightArmX} y="74" width={armW} height="15" rx="4" fill={shirt} />

        {/* Torso / Shirt */}
        <rect x={torsoX} y="72" width={torsoW} height="38" rx="6" fill={shirt} />
        <rect x={torsoX + 11} y="82" width={torsoW - 22} height="16" rx="4" fill="#FFFFFF" opacity="0.18" />

        {/* Scarf */}
        {config.accessory === 'scarf' && (
          <g>
            <rect x="58" y="68" width="44" height="9" rx="4" fill="#E11D48" />
            <rect x="84" y="75" width="10" height="19" rx="3" fill="#BE123C" />
          </g>
        )}

        {/* Neck */}
        <rect x="72" y="65" width="16" height="8" fill={skin} />

        {/* Head */}
        <rect x="55" y="27" width="50" height="42" rx={isGirl ? 16 : 12} fill={skin} />

        {/* Hair Front */}
        {hairStyle !== 'bald' && config.hat !== 'wizard' && config.hat !== 'astronaut' && (
          <>
            {hairStyle === 'spiky' ? (
              <path d="M54 42 L57 22 L68 30 L76 16 L84 28 L94 18 L106 38 L105 43 C97 34 89 35 80 32 C70 35 61 34 54 42 Z" fill={hair} />
            ) : hairStyle === 'curly' ? (
              <g fill={hair}>
                <circle cx="62" cy="30" r="10" />
                <circle cx="74" cy="25" r="11" />
                <circle cx="88" cy="26" r="11" />
                <circle cx="99" cy="32" r="9" />
              </g>
            ) : (
              <path
                d="M54 44 C54 27 64 23 80 23 C96 23 106 27 106 44 L106 38 C100 32 90 34 80 31 C70 34 60 32 54 38 Z"
                fill={hair}
              />
            )}
          </>
        )}

        {/* Girl subtle eyelashes */}
        {isGirl && config.face !== 'cool' && (
          <g stroke="#0F172A" strokeWidth="1.6" strokeLinecap="round">
            <line x1="65" y1="43" x2="68" y2="45" />
            <line x1="95" y1="43" x2="92" y2="45" />
          </g>
        )}

        {/* Faces */}
        {config.face === 'cool' ? (
          <>
            <circle cx="70" cy="48" r="2.8" fill="#0F172A" />
            <circle cx="90" cy="48" r="2.8" fill="#0F172A" />
            <path d="M72 58 L88 55" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" />
          </>
        ) : config.face === 'happy' ? (
          <>
            <path d="M66 48 Q70 43 74 48" stroke="#0F172A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M86 48 Q90 43 94 48" stroke="#0F172A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M70 55 Q80 65 90 55" stroke="#0F172A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          </>
        ) : config.face === 'wink' ? (
          <>
            <circle cx="70" cy="47" r="3" fill="#0F172A" />
            <path d="M85 47 Q90 43 94 47" stroke="#0F172A" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <path d="M72 56 Q80 62 88 56" stroke="#0F172A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        ) : config.face === 'blush' ? (
          <>
            <ellipse cx="64" cy="54" rx="5" ry="2.8" fill="#F472B6" opacity="0.65" />
            <ellipse cx="96" cy="54" rx="5" ry="2.8" fill="#F472B6" opacity="0.65" />
            <circle cx="70" cy="47" r="2.9" fill="#0F172A" />
            <circle cx="90" cy="47" r="2.9" fill="#0F172A" />
            <path d="M74 56 Q80 62 86 56" stroke="#0F172A" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          </>
        ) : config.face === 'star' ? (
          <>
            <text x="65" y="51" fontSize="11" fill="#F59E0B" fontWeight="bold">★</text>
            <text x="85" y="51" fontSize="11" fill="#F59E0B" fontWeight="bold">★</text>
            <path d="M72 56 Q80 63 88 56" stroke="#0F172A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        ) : config.face === 'determined' ? (
          <>
            <path d="M64 42 L74 45" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M96 42 L86 45" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="70" cy="49" r="2.8" fill="#0F172A" />
            <circle cx="90" cy="49" r="2.8" fill="#0F172A" />
            <path d="M73 59 L87 57" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
          </>
        ) : config.face === 'surprised' ? (
          <>
            <circle cx="70" cy="46" r="3.4" fill="#0F172A" />
            <circle cx="90" cy="46" r="3.4" fill="#0F172A" />
            <circle cx="80" cy="58" r="4" fill="#0F172A" />
          </>
        ) : (
          <>
            <circle cx="70" cy="47" r="3" fill="#0F172A" />
            <circle cx="90" cy="47" r="3" fill="#0F172A" />
            <path d="M72 56 Q80 62 88 56" stroke="#0F172A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        )}

        {/* Face Accessories */}
        {config.accessory === 'mask' && (
          <path d="M56 50 L104 50 L101 66 Q80 71 59 66 Z" fill="#1E293B" />
        )}
        {config.accessory === 'visor' && (
          <rect x="60" y="41" width="40" height="12" rx="4" fill="#0284C7" opacity="0.88" stroke="#E0F2FE" strokeWidth="1.5" />
        )}
        {config.accessory === 'sunglasses' && (
          <g fill="#0F172A" stroke="#0F172A" strokeWidth="2">
            <rect x="61" y="42" width="16" height="10" rx="3" />
            <rect x="83" y="42" width="16" height="10" rx="3" />
            <line x1="77" y1="46" x2="83" y2="46" />
          </g>
        )}
        {config.accessory === 'glasses' && (
          <g fill="none" stroke="#1E293B" strokeWidth="2.4">
            <rect x="62" y="42" width="14" height="10" rx="2.5" fill="#FFFFFF" fillOpacity="0.25" />
            <rect x="84" y="42" width="14" height="10" rx="2.5" fill="#FFFFFF" fillOpacity="0.25" />
            <line x1="76" y1="47" x2="84" y2="47" />
          </g>
        )}

        {/* Hats */}
        {config.hat === 'crown' && (
          <path d="M58 29 L62 12 L72 22 L80 9 L88 22 L98 12 L102 29 Z" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
        )}
        {config.hat === 'tiara' && (
          <g>
            <path d="M62 29 L69 17 L80 23 L91 17 L98 29 Z" fill="#F9A8D4" stroke="#DB2777" strokeWidth="1.6" />
            <circle cx="80" cy="21" r="2.8" fill="#EC4899" />
          </g>
        )}
        {config.hat === 'cap' && (
          <g>
            <path d="M54 33 C54 20 66 16 80 16 C94 16 106 20 106 33 Z" fill="#2563EB" />
            <rect x="78" y="29" width="34" height="6" rx="3" fill="#1D4ED8" />
          </g>
        )}
        {config.hat === 'beanie' && (
          <g>
            <path d="M54 34 C54 14 106 14 106 34 Z" fill="#DC2626" />
            <rect x="52" y="30" width="56" height="7" rx="3.5" fill="#991B1B" />
            <circle cx="80" cy="14" r="5" fill="#FCA5A5" />
          </g>
        )}
        {config.hat === 'headphones' && (
          <g>
            <path d="M52 46 C52 16 108 16 108 46" fill="none" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
            <rect x="46" y="38" width="11" height="20" rx="4" fill="#2563EB" stroke="#0F172A" strokeWidth="2" />
            <rect x="103" y="38" width="11" height="20" rx="4" fill="#2563EB" stroke="#0F172A" strokeWidth="2" />
          </g>
        )}
        {config.hat === 'wizard' && (
          <g>
            <ellipse cx="80" cy="31" rx="33" ry="6" fill="#312E81" />
            <path d="M57 31 L80 4 L103 31 Z" fill="#4F46E5" stroke="#312E81" strokeWidth="2" />
            <circle cx="80" cy="20" r="3" fill="#FACC15" />
          </g>
        )}
        {config.hat === 'halo' && (
          <ellipse cx="80" cy="15" rx="22" ry="5.5" fill="none" stroke="#FACC15" strokeWidth="4" />
        )}
        {config.hat === 'viking' && (
          <g>
            <path d="M54 34 C54 16 106 16 106 34 Z" fill="#64748B" stroke="#334155" strokeWidth="2" />
            <path d="M56 26 Q38 18 42 8 Q52 18 60 22 Z" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1.5" />
            <path d="M104 26 Q122 18 118 8 Q108 18 100 22 Z" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1.5" />
          </g>
        )}
        {config.hat === 'bow' && (
          <g transform="translate(96 27) rotate(14)">
            <ellipse cx="-8" cy="0" rx="9" ry="6" fill="#F43F5E" />
            <ellipse cx="8" cy="0" rx="9" ry="6" fill="#F43F5E" />
            <circle cx="0" cy="0" r="4" fill="#BE123C" />
          </g>
        )}
        {config.hat === 'tophat' && (
          <g>
            <rect x="49" y="28" width="62" height="5" rx="2.5" fill="#0F172A" />
            <rect x="61" y="7" width="38" height="22" rx="3" fill="#1E293B" />
            <rect x="61" y="23" width="38" height="4" fill="#DC2626" />
          </g>
        )}
        {config.hat === 'ninja' && (
          <g>
            <rect x="54" y="31" width="52" height="8" rx="2" fill="#991B1B" />
            <rect x="70" y="32" width="20" height="6" rx="1.5" fill="#CBD5E1" />
          </g>
        )}
        {config.hat === 'astronaut' && (
          <g>
            <rect x="49" y="20" width="62" height="50" rx="22" fill="#38BDF8" fillOpacity="0.22" stroke="#E2E8F0" strokeWidth="4" />
          </g>
        )}
      </svg>
    </div>
  );
}
