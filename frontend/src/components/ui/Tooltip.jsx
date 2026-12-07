import { useState } from 'react';
import { cn } from '../../utils/cn.js';

export function Tooltip({ content, children, position = 'top', className }) {
  const [visible, setVisible] = useState(false);

  if (!content) return children;

  const positionClasses = {
    top: 'bottom-full start-1/2 -translate-x-1/2 rtl:translate-x-1/2 mb-2',
    bottom: 'top-full start-1/2 -translate-x-1/2 rtl:translate-x-1/2 mt-2',
    end: 'start-full top-1/2 -translate-y-1/2 ms-2',
    start: 'end-full top-1/2 -translate-y-1/2 me-2',
  };

  return (
    <div
      className={cn('relative inline-flex', className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <span
          role="tooltip"
          className={cn(
            'pointer-events-none absolute z-50 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-xs font-medium text-surface shadow-sm',
            positionClasses[position] || positionClasses.top
          )}
        >
          {content}
        </span>
      )}
    </div>
  );
}
