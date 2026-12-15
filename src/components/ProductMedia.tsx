import { useEffect, useState } from 'react';
import {
  Cpu,
  Laptop,
  SatelliteDish,
  Smartphone,
  Tablet,
  Watch,
} from 'lucide-react';
import {
  extractFirestoreImageId,
  getCachedProductImage,
  getProductImageDataUrl,
} from '../services/catalogService';
import { ProductVisualKey } from '../types/catalog';

interface ProductMediaProps {
  imageUrl?: string;
  visualKey?: ProductVisualKey;
  name: string;
  brand?: string;
  className?: string;
}

function StudioSvgArtwork({
  visualKey = 'iphone',
  brand,
}: {
  visualKey?: ProductVisualKey;
  brand?: string;
}) {
  if (visualKey === 'thermal') {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#17171B] via-[#111114] to-[#0B0B0D] p-3 sm:p-6">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(245,183,0,0.12),transparent_55%)]" />
        <svg viewBox="0 0 180 140" className="relative h-20 w-28 sm:h-32 sm:w-40" fill="none" aria-hidden="true">
          {/* Matte stainless insulated bottle */}
          <rect x="64" y="16" width="52" height="12" rx="4" fill="#27272A" stroke="#52525B" strokeWidth="1.5" />
          <rect x="70" y="28" width="40" height="8" fill="#18181B" stroke="#F5B700" strokeWidth="1.2" />
          <rect x="58" y="36" width="64" height="88" rx="12" fill="#18181B" stroke="#3F3F46" strokeWidth="1.8" />
          {/* Laser engraved emblem */}
          <rect x="76" y="54" width="28" height="30" rx="7" stroke="#F5B700" strokeWidth="1.4" strokeDasharray="2 2" />
          <text
            x="90"
            y="72"
            textAnchor="middle"
            fill="#F5F5F7"
            fontSize="8"
            fontWeight="700"
            letterSpacing="1.6"
          >
            DANK
          </text>
          <text
            x="90"
            y="98"
            textAnchor="middle"
            fill="#A1A1AA"
            fontSize="6.5"
            letterSpacing="1.2"
          >
            LASER EDITION
          </text>
        </svg>
        <span className="relative mt-1 max-w-full truncate font-mono text-[10px] tracking-wider text-amber-400/90 sm:mt-2 sm:text-[11px]">
          {brand || '@dankpersonaliza'}
        </span>
      </div>
    );
  }

  if (visualKey === 'audio') {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#17171B] via-[#121216] to-[#0B0B0D] p-3 sm:p-6">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(245,183,0,0.12),transparent_55%)]" />
        <svg viewBox="0 0 180 140" className="relative h-20 w-28 sm:h-32 sm:w-40" fill="none" aria-hidden="true">
          {/* Charging case */}
          <rect x="44" y="42" width="92" height="68" rx="22" fill="#1F1F24" stroke="#52525B" strokeWidth="1.8" />
          <path d="M44 64H136" stroke="#3F3F46" strokeWidth="1.5" />
          <rect x="78" y="59" width="24" height="4" rx="2" fill="#F5B700" />
          {/* Earbuds */}
          <circle cx="72" cy="42" r="13" fill="#27272A" stroke="#D4D4D8" strokeWidth="1.5" />
          <circle cx="108" cy="42" r="13" fill="#27272A" stroke="#D4D4D8" strokeWidth="1.5" />
          <circle cx="72" cy="42" r="4" fill="#F5B700" />
          <circle cx="108" cy="42" r="4" fill="#F5B700" />
          <circle cx="90" cy="84" r="2.5" fill="#34D399" />
        </svg>
        <span className="relative mt-1 max-w-full truncate font-mono text-[10px] tracking-wider text-zinc-400 sm:mt-2 sm:text-[11px]">
          {brand || 'Áudio Original'}
        </span>
      </div>
    );
  }

  const Icon =
    visualKey === 'xiaomi'
      ? Smartphone
      : visualKey === 'ipad'
        ? Tablet
        : visualKey === 'smartwatch'
          ? Watch
          : visualKey === 'starlink'
            ? SatelliteDish
            : visualKey === 'accessory'
              ? Cpu
              : Laptop;

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#18181C] via-[#121215] to-[#0B0B0D] p-3 sm:p-6">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(245,183,0,0.1),transparent_60%)]" />
      <div className="relative flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-zinc-900/90 text-amber-400 sm:h-16 sm:w-16 sm:rounded-2xl">
        <Icon className="h-6 w-6 sm:h-8 sm:w-8" />
      </div>
      <span className="relative mt-2 max-w-full truncate font-mono text-[10px] text-zinc-400 sm:mt-3 sm:text-xs">
        {brand || 'DANK Imports'}
      </span>
    </div>
  );
}

export function ProductMedia({
  imageUrl,
  visualKey,
  name,
  brand,
  className = '',
}: ProductMediaProps) {
  const firestoreImageId = extractFirestoreImageId(imageUrl);
  const cachedDataUrl = firestoreImageId
    ? getCachedProductImage(firestoreImageId)
    : null;

  const [resolvedUrl, setResolvedUrl] = useState<string>(
    firestoreImageId ? cachedDataUrl ?? '' : imageUrl ?? ''
  );
  const [loadingRemote, setLoadingRemote] = useState<boolean>(
    Boolean(firestoreImageId && !cachedDataUrl)
  );
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);

    if (!firestoreImageId) {
      setResolvedUrl(imageUrl ?? '');
      setLoadingRemote(false);
      return;
    }

    const hit = getCachedProductImage(firestoreImageId);
    if (hit) {
      setResolvedUrl(hit);
      setLoadingRemote(false);
      return;
    }

    let cancelled = false;
    setLoadingRemote(true);
    setResolvedUrl('');

    getProductImageDataUrl(firestoreImageId)
      .then((dataUrl) => {
        if (cancelled) return;
        setResolvedUrl(dataUrl ?? '');
        setLoadingRemote(false);
      })
      .catch(() => {
        if (cancelled) return;
        setResolvedUrl('');
        setLoadingRemote(false);
      });

    return () => {
      cancelled = true;
    };
  }, [imageUrl, firestoreImageId]);

  if (loadingRemote) {
    return (
      <div className={`animate-pulse bg-[#18181D] ${className}`} />
    );
  }

  const showImage = Boolean(resolvedUrl && resolvedUrl.trim().length > 0 && !imgFailed);

  if (!showImage) {
    return (
      <div className={`overflow-hidden bg-[#141418] ${className}`}>
        <StudioSvgArtwork visualKey={visualKey} brand={brand} />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#141418] ${className}`}>
      <img
        src={resolvedUrl}
        alt={name}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
    </div>
  );
}
