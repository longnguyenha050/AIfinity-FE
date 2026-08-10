import React from 'react';
import { clsx } from 'clsx';

interface PanelProps {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export const Panel: React.FC<PanelProps> = ({
  title,
  action,
  children,
  className,
  bodyClassName,
}) => {
  return (
    <div className={clsx('bg-white border border-slate-200 rounded-lg shadow-subtle', className)}>
      {title && (
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">{title}</h3>
          {action && <div>{action}</div>}
        </div>
      )}
      <div className={clsx('p-4', bodyClassName)}>{children}</div>
    </div>
  );
};
