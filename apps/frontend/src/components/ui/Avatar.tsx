'use client';

import { useState, type ImgHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

export interface AvatarProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  avatarUrl?: string | null;
  name?: string | null;
  email?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export function getInitials(name?: string | null, email?: string | null): string {
  if (name && name.trim()) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return (parts[0][0] || 'U').toUpperCase();
    }
    if (parts.length >= 2) {
      return ((parts[0][0] || '') + (parts[parts.length - 1][0] || '')).toUpperCase();
    }
  }

  if (email && email.trim()) {
    return (email.trim()[0] || 'U').toUpperCase();
  }

  return 'U';
}

export function Avatar({
  className,
  name,
  email,
  size = 'md',
  src,
  avatarUrl,
  ...props
}: AvatarProps): JSX.Element {
  const [error, setError] = useState(false);

  const imageSrc = avatarUrl || src;
  const hasImage = Boolean(imageSrc) && !error;

  const sizeClasses = {
    xs: 'h-7 w-7 text-[10px]',
    sm: 'h-9 w-9 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-12 w-12 text-base',
    xl: 'h-16 w-16 text-lg',
  }[size];

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center rounded-full overflow-hidden select-none',
        'bg-gradient-to-br from-[#7c3aed] to-[#3b82f6] text-white font-bold shadow-sm',
        'border border-white/20 dark:border-white/10',
        sizeClasses,
        className
      )}
    >
      {hasImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageSrc!}
          alt={props.alt ?? (name || 'User Avatar')}
          className="h-full w-full object-cover animate-fade-in"
          onError={() => setError(true)}
          {...props}
        />
      ) : (
        <span className="tracking-wider uppercase select-none">{getInitials(name, email)}</span>
      )}
    </div>
  );
}

