import React from 'react';

interface SocialShuffleLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  showTagline?: boolean;
  variant?: 'light' | 'dark';
  className?: string;
}

export const SocialShuffleIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 36,
  className = ''
}) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`shrink-0 relative inline-flex items-center justify-center rounded-xl overflow-hidden ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
        aria-label="Social Shuffle Icon"
      >
        <path
          d="M 21.5 3.5 C 11.559 3.5 3.5 11.559 3.5 21.5 L 21.5 21.5 Z"
          fill="#E85D1A"
        />
        <circle cx="34.5" cy="12.5" r="8.5" fill="#2C8B68" />
        <circle cx="12.5" cy="34.5" r="8.5" fill="#8A4693" />
        <path
          d="M 26.5 44.5 C 36.441 44.5 44.5 36.441 44.5 26.5 L 26.5 26.5 Z"
          fill="#F4B63F"
        />
      </svg>
    </div>
  );
};

export const SocialShuffleLogo: React.FC<SocialShuffleLogoProps> = ({
  size = 'md',
  showWordmark = true,
  showTagline = false,
  variant = 'light',
  className = ''
}) => {
  const iconSizes = {
    xs: 22,
    sm: 30,
    md: 38,
    lg: 48,
    xl: 60
  };

  const wordmarkSizes = {
    xs: 'text-base',
    sm: 'text-xl sm:text-[22px]',
    md: 'text-2xl sm:text-[28px]',
    lg: 'text-3xl sm:text-4xl',
    xl: 'text-4xl sm:text-5xl'
  };

  const taglineSizes = {
    xs: 'text-[10px]',
    sm: 'text-[11px]',
    md: 'text-xs',
    lg: 'text-xs',
    xl: 'text-sm'
  };

  if (!showWordmark) {
    return <SocialShuffleIcon size={iconSizes[size]} className={className} />;
  }

  const textColor = variant === 'dark' ? 'text-[#FDFCF4]' : 'text-[#182A5C]';
  const subColor = variant === 'dark' ? 'text-[#CBD5E1]' : 'text-[#4A4C5C]';

  return (
    <div className={`group inline-flex items-center gap-2.5 select-none ${className}`}>
      <SocialShuffleIcon size={iconSizes[size]} className="group-hover-logo-hop" />
      <div className="flex flex-col justify-center leading-none">
        <span className={`font-brand-script ${wordmarkSizes[size]} ${textColor} tracking-normal leading-none transition-transform duration-200 group-hover:translate-x-0.5`}>
          Social Shuffle
        </span>
        {showTagline && (
          <span className={`${taglineSizes[size]} font-medium ${subColor} font-sans mt-1`}>
            Weekend Board Game Meetups · Pune
          </span>
        )}
      </div>
    </div>
  );
};
