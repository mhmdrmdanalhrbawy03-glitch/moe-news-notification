import { useEffect, useState } from 'react';
import { getFallbackImage } from '../lib/newsUtils';

interface NewsImageProps {
  src?: string;
  alt: string;
  category: string;
  className?: string;
}

export function NewsImage({ src, alt, category, className = '' }: NewsImageProps) {
  const fallback = getFallbackImage(category);
  const [imgSrc, setImgSrc] = useState<string>(src && src.trim() ? src : fallback);

  useEffect(() => {
    setImgSrc(src && src.trim() ? src : fallback);
  }, [src, fallback]);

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
