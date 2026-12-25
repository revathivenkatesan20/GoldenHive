import { useState } from 'react';
import { Package } from 'lucide-react';

interface MarketImageProps {
  src: string;
  alt: string;
  title: string;
  category?: string;
  className?: string;
}

function StudioProductArtwork({ id, alt }: { id: string; alt: string }) {
  switch (id) {
    case 'apples':
      return (
        <svg viewBox="0 0 400 300" role="img" aria-label={alt} className="h-full w-full">
          <defs>
            <linearGradient id="bg-apples" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F8F2E7" />
              <stop offset="100%" stopColor="#E6DAC4" />
            </linearGradient>
            <radialGradient id="apple-red" cx="35%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#F0684E" />
              <stop offset="55%" stopColor="#C8282B" />
              <stop offset="100%" stopColor="#851319" />
            </radialGradient>
          </defs>
          <rect width="400" height="300" fill="url(#bg-apples)" />
          <ellipse cx="200" cy="238" rx="125" ry="20" fill="#013230" fillOpacity="0.1" />
          <rect x="0" y="226" width="400" height="74" fill="#DDD0B8" fillOpacity="0.55" />
          {/* Back apple */}
          <circle cx="242" cy="156" r="56" fill="url(#apple-red)" opacity="0.92" />
          <path d="M242 104 C244 86 254 78 260 76" stroke="#5A3921" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M248 94 C266 76 286 80 288 94 C272 104 256 104 248 94 Z" fill="#3D7035" />
          {/* Hero apple */}
          <circle cx="170" cy="172" r="64" fill="url(#apple-red)" />
          <ellipse cx="148" cy="146" rx="16" ry="22" fill="#FFFFFF" fillOpacity="0.18" transform="rotate(-18 148 146)" />
          <path d="M170 112 C168 92 178 82 184 78" stroke="#5A3921" strokeWidth="7" fill="none" strokeLinecap="round" />
          <path d="M172 98 C152 78 128 84 128 100 C146 112 162 110 172 98 Z" fill="#4A823F" />
        </svg>
      );

    case 'toor-dal':
      return (
        <svg viewBox="0 0 400 300" role="img" aria-label={alt} className="h-full w-full">
          <defs>
            <linearGradient id="bg-dal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F5ECE0" />
              <stop offset="100%" stopColor="#E3D3B8" />
            </linearGradient>
          </defs>
          <rect width="400" height="300" fill="url(#bg-dal)" />
          <rect x="0" y="220" width="400" height="80" fill="#D4C0A1" fillOpacity="0.55" />
          <ellipse cx="200" cy="222" rx="108" ry="18" fill="#013230" fillOpacity="0.12" />
          {/* Heap of golden split peas */}
          <path d="M108 158 Q200 84 292 158 Z" fill="#DFA22A" />
          <g fill="#F0BC44">
            <circle cx="152" cy="142" r="5" /><circle cx="176" cy="128" r="5" />
            <circle cx="202" cy="120" r="5" /><circle cx="226" cy="132" r="5" />
            <circle cx="246" cy="144" r="5" /><circle cx="188" cy="146" r="5" />
            <circle cx="218" cy="148" r="5" /><circle cx="164" cy="150" r="4" />
          </g>
          {/* Ceramic bowl */}
          <path d="M98 156 Q98 228 200 228 Q302 228 302 156 Z" fill="#FAF6EE" stroke="#013230" strokeOpacity="0.14" strokeWidth="3" />
          <ellipse cx="200" cy="156" rx="102" ry="16" fill="none" stroke="#013230" strokeOpacity="0.18" strokeWidth="3" />
          <path d="M114 190 Q200 212 286 190" stroke="#013230" strokeWidth="5" fill="none" opacity="0.2" />
          {/* Wooden scoop */}
          <rect x="262" y="102" width="14" height="72" rx="6" fill="#8C5B32" transform="rotate(28 262 102)" />
        </svg>
      );

    case 'rolled-oats':
      return (
        <svg viewBox="0 0 400 300" role="img" aria-label={alt} className="h-full w-full">
          <rect width="400" height="300" fill="#F2EAD9" />
          <rect x="0" y="226" width="400" height="74" fill="#DDD0B6" fillOpacity="0.65" />
          <ellipse cx="182" cy="226" rx="82" ry="14" fill="#013230" fillOpacity="0.12" />
          {/* Kraft stand-up pantry pouch */}
          <path d="M118 68 L244 68 L256 226 L106 226 Z" fill="#C79F70" />
          <path d="M118 68 L244 68 L244 92 L118 92 Z" fill="#B28857" />
          <rect x="128" y="114" width="106" height="78" rx="6" fill="#FAF6EE" />
          <rect x="128" y="114" width="106" height="16" rx="4" fill="#013230" />
          <circle cx="181" cy="160" r="18" fill="#E6D5B8" />
          <path d="M181 142 C188 152 188 168 181 178 C174 168 174 152 181 142 Z" fill="#B58338" />
          {/* Side ceramic dish of oats */}
          <path d="M236 196 Q236 234 288 234 Q340 234 340 196 Z" fill="#013230" />
          <ellipse cx="288" cy="196" rx="52" ry="14" fill="#E8D8BC" />
          <g fill="#C9A875">
            <ellipse cx="268" cy="195" rx="8" ry="4" transform="rotate(-15 268 195)" />
            <ellipse cx="290" cy="192" rx="9" ry="4" transform="rotate(12 290 192)" />
            <ellipse cx="310" cy="196" rx="7" ry="4" />
            <ellipse cx="278" cy="200" rx="8" ry="3.5" transform="rotate(8 278 200)" />
          </g>
        </svg>
      );

    case 'butter':
      return (
        <svg viewBox="0 0 400 300" role="img" aria-label={alt} className="h-full w-full">
          <rect width="400" height="300" fill="#F7F1E5" />
          <rect x="0" y="218" width="400" height="82" fill="#E5D7BE" fillOpacity="0.6" />
          {/* Warm wooden serving board */}
          <rect x="64" y="182" width="272" height="28" rx="8" fill="#A97848" />
          <rect x="64" y="200" width="272" height="14" rx="5" fill="#8C6036" />
          {/* Parchment sheet */}
          <path d="M98 184 L132 152 L288 152 L310 184 Z" fill="#FFFFFF" fillOpacity="0.88" />
          {/* Golden butter block */}
          <polygon points="132,126 254,126 254,174 132,174" fill="#F4CE5E" />
          <polygon points="132,126 168,100 282,100 254,126" fill="#FAE088" />
          <polygon points="254,126 282,100 282,148 254,174" fill="#E0B63F" />
          {/* Sliced front pat */}
          <polygon points="104,148 124,148 124,178 104,178" fill="#F7D56A" />
          <polygon points="104,148 118,136 138,136 124,148" fill="#FBE69B" />
          {/* Flaky sea salt crystals */}
          <g fill="#FFFFFF" opacity="0.92">
            <rect x="176" y="108" width="6" height="5" rx="1" />
            <rect x="206" y="114" width="5" height="5" rx="1" />
            <rect x="234" y="106" width="6" height="4" rx="1" />
          </g>
        </svg>
      );

    case 'waffle-towel':
      return (
        <svg viewBox="0 0 400 300" role="img" aria-label={alt} className="h-full w-full">
          <defs>
            <pattern id="waffle-tex" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#EDE3D2" />
              <rect x="2" y="2" width="8" height="8" rx="1.5" fill="#DFD1BA" />
            </pattern>
            <pattern id="waffle-teal" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#0B4743" />
              <rect x="2" y="2" width="8" height="8" rx="1.5" fill="#083532" />
            </pattern>
          </defs>
          <rect width="400" height="300" fill="#F5EFE4" />
          <rect x="0" y="226" width="400" height="74" fill="#DDD0BA" fillOpacity="0.6" />
          <ellipse cx="200" cy="228" rx="122" ry="18" fill="#013230" fillOpacity="0.12" />
          {/* Bottom deep teal folded towel */}
          <rect x="88" y="162" width="224" height="60" rx="16" fill="url(#waffle-teal)" />
          {/* Middle cream folded towel */}
          <rect x="98" y="112" width="204" height="56" rx="16" fill="url(#waffle-tex)" stroke="#CDBEAA" strokeWidth="2" />
          {/* Top orange-hemmed folded towel */}
          <rect x="112" y="72" width="176" height="46" rx="14" fill="url(#waffle-tex)" stroke="#CDBEAA" strokeWidth="2" />
          {/* Cotton ribbon tie */}
          <rect x="184" y="68" width="32" height="158" fill="#FF6A1F" fillOpacity="0.88" />
          <circle cx="200" cy="146" r="10" fill="#FAF6EE" />
        </svg>
      );

    case 'dish-gel':
    default:
      return (
        <svg viewBox="0 0 400 300" role="img" aria-label={alt} className="h-full w-full">
          <defs>
            <linearGradient id="amber-bottle" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#603009" />
              <stop offset="35%" stopColor="#A65E1A" />
              <stop offset="70%" stopColor="#7C410D" />
              <stop offset="100%" stopColor="#4A2305" />
            </linearGradient>
          </defs>
          <rect width="400" height="300" fill="#F2ECE0" />
          <rect x="0" y="226" width="400" height="74" fill="#DCD1BD" fillOpacity="0.65" />
          <ellipse cx="195" cy="228" rx="70" ry="14" fill="#013230" fillOpacity="0.14" />
          {/* Amber glass pump bottle */}
          <rect x="150" y="96" width="90" height="130" rx="22" fill="url(#amber-bottle)" />
          <rect x="179" y="72" width="32" height="28" rx="4" fill="#013230" />
          <rect x="188" y="54" width="14" height="22" fill="#013230" />
          <rect x="188" y="48" width="48" height="12" rx="6" fill="#013230" />
          {/* Minimal cream bottle label */}
          <rect x="160" y="132" width="70" height="66" rx="4" fill="#FAF6EE" />
          <rect x="160" y="132" width="70" height="12" fill="#FF6A1F" />
          <line x1="172" y1="158" x2="218" y2="158" stroke="#013230" strokeWidth="4" strokeLinecap="round" />
          <line x1="176" y1="172" x2="214" y2="172" stroke="#013230" strokeWidth="2.5" strokeOpacity="0.45" strokeLinecap="round" />
          {/* Citrus accent beside bottle */}
          <circle cx="272" cy="204" r="24" fill="#FF8C3B" />
          <circle cx="272" cy="204" r="19" fill="#FFB266" />
          <circle cx="272" cy="204" r="4" fill="#FAF6EE" />
        </svg>
      );
  }
}

export function MarketImage({ src, alt, title, category, className = '' }: MarketImageProps) {
  const [failed, setFailed] = useState(false);

  if (src && src.startsWith('studio://')) {
    const id = src.replace('studio://', '');
    return (
      <div className={`overflow-hidden bg-[#EDE4D3] ${className}`}>
        <StudioProductArtwork id={id} alt={alt} />
      </div>
    );
  }

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#013230] via-[#064A46] to-[#012422] p-5 text-center text-[#F3EBDD] ${className}`}
      >
        <Package className="h-7 w-7 text-[#FF6A1F]" strokeWidth={1.6} />
        <span className="mt-2.5 font-display text-sm font-semibold">{title}</span>
        {category && <span className="mt-1 text-xs text-[#F3EBDD]/75">{category}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`bg-[#E8DFCE] object-cover ${className}`}
    />
  );
}
