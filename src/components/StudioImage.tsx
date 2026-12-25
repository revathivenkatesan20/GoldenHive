import { useState } from 'react';
import { Building2, Box, Layers } from 'lucide-react';
import type { DisciplineCategory } from '../data/studio';

interface StudioImageProps {
  src: string;
  alt: string;
  title: string;
  category?: DisciplineCategory;
  className?: string;
}

function FallbackIcon({ category }: { category?: DisciplineCategory }) {
  if (category === 'Product') {
    return <Box className="h-7 w-7 text-[#4B5563]" strokeWidth={1.5} />;
  }
  if (category === 'Exhibition') {
    return <Layers className="h-7 w-7 text-[#4B5563]" strokeWidth={1.5} />;
  }
  return <Building2 className="h-7 w-7 text-[#4B5563]" strokeWidth={1.5} />;
}

export function StudioImage({ src, alt, title, category, className = '' }: StudioImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#ECEEF1] via-[#E5E8EC] to-[#DCE0E6] p-6 text-center ${className}`}
      >
        <FallbackIcon category={category} />
        <span className="mt-3 font-display text-sm font-semibold text-[#111315]">{title}</span>
        {category && <span className="mt-1 text-xs text-[#525866]">{category}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`bg-[#E7E9ED] object-cover ${className}`}
    />
  );
}
