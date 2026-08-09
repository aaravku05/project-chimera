import React from 'react';

interface BetaBadgeProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BetaBadge: React.FC<BetaBadgeProps> = ({ size = 'md', className = '' }) => {
  const sizeClasses = {
    sm: 'px-2 py-0.5 text-[9px]',
    md: 'px-2.5 py-0.5 text-[10px]',
    lg: 'px-3 py-1 text-xs',
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-mono font-black tracking-widest uppercase bg-gradient-to-r from-fuchsia-500/15 via-purple-500/15 to-indigo-500/15 border border-fuchsia-500/30 text-fuchsia-600 dark:text-fuchsia-300 shadow-sm backdrop-blur-md select-none shrink-0 ${sizeClasses} ${className}`}
    >
      <span className="relative flex h-1.5 w-1.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-fuchsia-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-fuchsia-500"></span>
      </span>
      <span>BETA v1.0.0</span>
    </span>
  );
};
