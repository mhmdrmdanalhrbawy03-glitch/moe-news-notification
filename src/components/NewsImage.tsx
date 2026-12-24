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

  useEffect(() => {
    setImgSrc(normalized || fallback);
  }, [normalized, fallback]);

  return (
    <img
      src={imgSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => {
        if (imgSrc !== fallback) {
          setImgSrc(fallback);
        }
      }}
      className={className}
    />
  );
}
