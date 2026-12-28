import { useEffect, useState } from 'react';
import { getFallbackImage, normalizeAssetPath } from '../lib/newsUtils';

interface NewsImageProps {
  src?: string;
  alt: string;
  category: string;
  className?: string;
}

export function NewsImage({ src, alt, category, className = '' }: NewsImageProps) {
  const fallback = getFallbackImage(category);
  const normalized = normalizeAssetPath(src);
  const [imgSrc, setImgSrc] = useState<string>(normalized || fallback);
  const [triedProxy, setTriedProxy] = useState<boolean>(false);

  useEffect(() => {
    setImgSrc(normalized || fallback);
    setTriedProxy(false);
  }, [normalized, fallback]);

  const handleError = () => {
    if (
      !triedProxy &&
      normalized &&
      /^https:\/\//i.test(normalized) &&
      !normalized.includes('/api/og-image')
    ) {
      setTriedProxy(true);
      setImgSrc(`/api/og-image?url=${encodeURIComponent(normalized)}`);
      return;
    }
    if (imgSrc !== fallback) {
      setImgSrc(fallback);
    }
  };

  return (
    <img
      src={imgSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={handleError}
      className={className}
    />
  );
}
