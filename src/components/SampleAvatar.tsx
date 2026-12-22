import type { SamplePictureId } from '../constants/samplePictures';
import { getInitials } from '../utils/companionLogic';

interface SampleAvatarProps {
  pictureId: SamplePictureId | null;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SampleAvatarProps['size']>, string> = {
  sm: 'h-10 w-10 text-sm',
  md: 'h-16 w-16 text-lg',
  lg: 'h-20 w-20 text-xl',
};

export function SampleAvatar({
  pictureId,
  name = '',
  size = 'md',
  className = '',
}: SampleAvatarProps) {
  const dim = SIZE_CLASSES[size];

  if (!pictureId) {
    const initials = getInitials(name);
    return (
      <div
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center rounded-2xl bg-[var(--color-surface-subtle)] font-semibold text-[var(--color-ink-muted)] ${dim} ${className}`}
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`relative shrink-0 overflow-hidden rounded-2xl ${dim} ${className}`}
    >
      {pictureId === 'dusk' && (
        <svg viewBox="0 0 80 80" className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <rect width="80" height="80" fill="#214E4A" />
          <rect x="10" y="10" width="60" height="44" rx="4" fill="#3D766F" />
          <circle cx="52" cy="26" r="9" fill="#DCE8E5" opacity="0.85" />
          <circle cx="34" cy="39" r="11" fill="#102927" />
          <path d="M14 80 C16 58 26 52 34 52 C42 52 52 58 54 80 Z" fill="#102927" />
        </svg>
      )}
      {pictureId === 'terrace' && (
        <svg viewBox="0 0 80 80" className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <rect width="80" height="80" fill="#DCE2DF" />
          <circle cx="58" cy="22" r="12" fill="#FFFFFF" opacity="0.7" />
          <path d="M0 54 L80 46 L80 80 L0 80 Z" fill="#BAC5C0" />
          <circle cx="38" cy="36" r="11" fill="#334340" />
          <path d="M20 80 C22 57 30 50 38 50 C47 50 55 57 57 80 Z" fill="#334340" />
        </svg>
      )}
      {pictureId === 'pine' && (
        <svg viewBox="0 0 80 80" className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <rect width="80" height="80" fill="#E3EAE7" />
          <circle cx="22" cy="30" r="18" fill="#89ABA3" opacity="0.55" />
          <circle cx="62" cy="24" r="22" fill="#638B82" opacity="0.45" />
          <circle cx="40" cy="37" r="11" fill="#1D5B54" />
          <path d="M21 80 C23 58 31 51 40 51 C49 51 57 58 59 80 Z" fill="#1D5B54" />
        </svg>
      )}
      {pictureId === 'ink' && (
        <svg viewBox="0 0 80 80" className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <rect width="80" height="80" fill="#F1F3F2" />
          <circle cx="40" cy="34" r="13" fill="none" stroke="#161B1A" strokeWidth="2.5" />
          <path
            d="M17 78 C20 58 29 51 40 51 C51 51 60 58 63 78"
            fill="none"
            stroke="#161B1A"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M31 28 C34 23 44 21 50 26"
            fill="none"
            stroke="#525E5B"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
}
