import { useEffect } from 'react';

/**
 * While `open` is true: lock page scroll and close on Escape.
 * `html { scrollbar-gutter: stable }` (index.css) keeps the layout from
 * shifting when the scrollbar disappears.
 */
export function useModalBehavior(open, onClose) {
  useEffect(() => {
    if (!open) return undefined;

    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);
}
