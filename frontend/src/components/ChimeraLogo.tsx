import React from 'react';
import { BetaBadge } from './BetaBadge';

interface ChimeraLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  subtitle?: string;
  className?: string;
  showBetaBadge?: boolean;
  onClick?: () => void;
}

export const ChimeraLogo: React.FC<ChimeraLogoProps> = ({ 
  size = 'md', 
  subtitle = 'COGNITION ENGINE', 
  className = '',
  showBetaBadge = true,
  onClick
}) => {
  const sizeConfig = {
    sm: {
      dot: 'w-2.5 h-2.5',
      title: 'text-sm font-black tracking-wider',
      subtitle: 'text-[8px] tracking-[0.22em]',
      gap: 'gap-2',
      pl: 'pl-[18px]',
      badgeSize: 'sm' as const
    },
    md: {
      dot: 'w-3.5 h-3.5',
      title: 'text-lg md:text-xl font-black tracking-wide',
      subtitle: 'text-[9px] md:text-[10px] tracking-[0.25em]',
      gap: 'gap-2.5',
      pl: 'pl-[24px]',
      badgeSize: 'sm' as const
    },
    lg: {
      dot: 'w-4.5 h-4.5',
      title: 'text-2xl md:text-3xl font-black tracking-wide',
      subtitle: 'text-[10px] md:text-xs tracking-[0.28em]',
      gap: 'gap-3',
      pl: 'pl-[30px]',
      badgeSize: 'md' as const
    },
    xl: {
      dot: 'w-6 h-6',
      title: 'text-4xl md:text-5xl font-black tracking-wide',
      subtitle: 'text-xs md:text-sm tracking-[0.3em]',
      gap: 'gap-3.5',
      pl: 'pl-[38px]',
      badgeSize: 'lg' as const
    }
  }[size];

  return (
    <div 
      onClick={onClick} 
      className={`flex flex-col select-none ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      <div className={`flex items-center ${sizeConfig.gap}`}>
        {/* Perfectly Circular Glowing Dot Mark (Untouched) */}
        <span 
          className={`${sizeConfig.dot} rounded-full bg-gradient-to-tr from-fuchsia-500 via-purple-500 to-indigo-500 flex-shrink-0 animate-pulse drop-shadow-[0_0_8px_rgba(217,70,239,0.75)] dark:drop-shadow-[0_0_14px_rgba(217,70,239,0.95)]`} 
        />
        
        {/* Theme-Adaptive Brand Title */}
        <h1 className={`${sizeConfig.title} text-zinc-900 dark:text-zinc-100 uppercase font-sans font-black leading-none tracking-tight`}>
          CHIMERA
        </h1>

        {/* Beta v1.0.0 Tag */}
        {showBetaBadge && (
          <BetaBadge size={sizeConfig.badgeSize} />
        )}
      </div>

      {/* Monospace Subtitle */}
      {subtitle && (
        <span className={`${sizeConfig.subtitle} font-mono font-extrabold uppercase text-indigo-600 dark:text-indigo-300/90 mt-1.5 ${sizeConfig.pl}`}>
          {subtitle}
        </span>
      )}
    </div>
  );
};
