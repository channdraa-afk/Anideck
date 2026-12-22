import React from 'react';

interface TactileButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'emerald' | 'amber' | 'slate' | 'white';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

// Flat naked cinema buttons: crisp white primary CTA, frosted translucent secondary, zero chunky 3D lip
export const TactileButton: React.FC<TactileButtonProps> = ({
  variant = 'amber',
  size = 'md',
  children,
  onClick,
  disabled,
  className = '',
  ...props
}) => {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!disabled && onClick) {
      onClick(e);
    }
  };

  const variants = {
    amber:
      'bg-white hover:bg-[#E5E5E5] text-[#141414] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.65)]',
    white:
      'bg-white/15 hover:bg-white/25 text-[#F2F2F2] backdrop-blur-md',
    emerald:
      'bg-white/[0.08] hover:bg-white/[0.16] text-[#F2F2F2]',
    slate:
      'bg-transparent hover:bg-white/[0.1] text-[#D4D4D4] hover:text-white',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs font-extrabold rounded-md',
    md: 'px-5 py-2.5 text-xs sm:text-sm font-extrabold rounded-md',
    lg: 'px-6 py-3 text-sm sm:text-base font-black rounded-md',
  };

  return (
    <button
      {...props}
      disabled={disabled}
      onClick={handleClick}
      style={{
        transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms ease, background-color 150ms ease',
      }}
      className={`relative inline-flex items-center justify-center gap-2 cursor-pointer select-none hover:scale-[1.02] active:scale-[0.96] disabled:opacity-45 disabled:cursor-not-allowed disabled:transform-none ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
};
