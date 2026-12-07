import { useState } from 'react';

export interface AutofillLockProps {
  readOnly?: boolean;
  onFocus?: () => void;
  onPointerDown?: () => void;
  onKeyDown?: () => void;
}

/** Keeps an input readOnly until user interaction when anti-autofill mode is enabled. */
export function useAutofillLock(enabled: boolean): AutofillLockProps {
  const [unlocked, setUnlocked] = useState(false);

  if (!enabled) {
    return {};
  }

  const unlock = () => {
    setUnlocked(true);
  };

  return {
    readOnly: !unlocked,
    onFocus: unlock,
    onPointerDown: unlock,
    onKeyDown: unlock,
  };
}
