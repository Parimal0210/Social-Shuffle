import { useEffect, RefObject } from 'react';

/**
 * Triggers onClose when Escape is pressed while the overlay is open.
 */
export function useEscapeKey(isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);
}

/**
 * Collapses popovers, dropdowns, and floating menus on outside click,
 * lost focus (focusout / window blur), or Escape key.
 */
export function useDropdownDismiss(
  ref: RefObject<HTMLElement | null>,
  isOpen: boolean,
  onClose: () => void
) {
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsidePointer = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleFocusOut = (e: FocusEvent) => {
      const nextFocus = e.relatedTarget as Node | null;
      if (ref.current && (!nextFocus || !ref.current.contains(nextFocus))) {
        // Delay slightly so click events inside the menu fire before closing
        setTimeout(() => {
          if (ref.current && !ref.current.contains(document.activeElement)) {
            onClose();
          }
        }, 0);
      }
    };

    const handleWindowBlur = () => {
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleOutsidePointer);
    document.addEventListener('touchstart', handleOutsidePointer);
    document.addEventListener('focusout', handleFocusOut);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleOutsidePointer);
      document.removeEventListener('touchstart', handleOutsidePointer);
      document.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [ref, isOpen, onClose]);
}
