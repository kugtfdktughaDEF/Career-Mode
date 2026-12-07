import { useEffect, useState } from 'react';
import { User } from 'lucide-react';

const DEFAULT_PORTRAIT_URL = '/src/assets/images/player_portrait_default_1796595803069.jpg';

interface PlayerPortraitProps {
  src?: string;
  name: string;
  jerseyNumber?: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
  lg: 'w-24 h-24',
  xl: 'w-32 h-32 sm:w-36 sm:h-36',
};

export function PlayerPortrait({
  src,
  name,
  jerseyNumber,
  size = 'lg',
}: PlayerPortraitProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const resolvedSrc = !imgError ? (src || DEFAULT_PORTRAIT_URL) : '';

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-md bg-[#0B0C0E] border border-white/10 ${SIZE_CLASSES[size]}`}
    >
      {resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={`${name} player portrait`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#181A1F] text-[#696F7D]">
          <User className="w-1/2 h-1/2 stroke-[1.5]" />
        </div>
      )}
      {typeof jerseyNumber === 'number' && size !== 'sm' && (
        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 text-[11px] font-mono-tabular font-semibold bg-[#0B0C0E]/90 text-white border border-white/10 rounded">
          #{jerseyNumber}
        </span>
      )}
    </div>
  );
}
