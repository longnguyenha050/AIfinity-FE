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
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3">
          <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-900">{title}</h3>
          {action && <div className="ml-auto">{action}</div>}
        </div>
      )}
      {children !== null ? <div className={clsx('p-4', bodyClassName)}>{children}</div> : null}
    </div>
  );
};
