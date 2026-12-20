import { useEffect, useState } from 'react';

type Runtime = typeof import('./plot.js');
let runtime: Runtime | undefined;

// sigplot and its dependencies touch document and window at import time.
export async function loadRuntime() {
  runtime = await import('./plot.js');
  return runtime;
}

export function useRuntime() {
  const [loaded, setLoaded] = useState(runtime);
  useEffect(() => {
    if (loaded) return;
    let active = true;
    loadRuntime().then(
      (module) => {
        if (active) setLoaded(module);
      },
      (error) => {
        if (active)
          setLoaded(() => {
            throw error;
          });
      },
    );
    return () => {
      active = false;
    };
  }, [loaded]);
  return loaded;
}
