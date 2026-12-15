import { useEffect, useRef } from 'react';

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
