import React from 'react';
import { clsx } from 'clsx';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'success' | 'danger' | 'outline' | 'ghost';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  className,
  disabled,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 rounded-md disabled:opacity-50 disabled:cursor-not-allowed select-none border text-sm';
  
  const variants = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white border-transparent shadow-subtle active:bg-blue-800',
    secondary: 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 shadow-subtle',
    success: 'bg-emerald-600 hover:bg-emerald-700 text-white border-transparent shadow-subtle',
    danger: 'bg-white hover:bg-rose-50 text-rose-600 border-rose-200',
    outline: 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200',
    ghost: 'bg-transparent hover:bg-slate-100 text-slate-600 border-transparent',
  };

  const sizes = {
    xs: 'h-7 text-[11px] px-2 gap-1',
    sm: 'h-8 text-xs px-2.5 gap-1.5',
    md: 'h-9 text-sm px-3.5 gap-2',
    lg: 'h-10 text-sm px-4 gap-2',
  };

  return (
    <button
      className={clsx(baseStyles, variants[variant], sizes[size], className)}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
      {children}
    </button>
  );
};
