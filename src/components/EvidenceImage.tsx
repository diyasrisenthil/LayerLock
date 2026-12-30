import React, { useState } from 'react';
import { Camera } from 'lucide-react';

interface EvidenceImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const EvidenceImage: React.FC<EvidenceImageProps> = ({
  src,
  alt,
  className = 'w-full h-48 object-cover',
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EBF2F2] text-[#0D3B3E] border border-[#D4E0E0] ${className}`}
      >
        <Camera className="w-6 h-6 mb-1.5 opacity-60" />
        <span className="text-xs font-medium px-3 text-center opacity-80">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
