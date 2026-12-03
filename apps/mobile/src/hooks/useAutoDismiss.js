import { useEffect, useRef } from 'react';

/**
 * Calls `onDismiss` once `value` has been truthy for `delay` milliseconds and
 * clears the timer whenever the value changes or the component unmounts.
 */
export function useAutoDismiss(value, onDismiss, delay = 6000) {
  const dismissRef = useRef(onDismiss);

  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!value) return undefined;
    const timer = setTimeout(() => dismissRef.current?.(), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
}

export default useAutoDismiss;
