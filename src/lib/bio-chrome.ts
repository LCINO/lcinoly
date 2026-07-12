import { useSyncExternalStore } from "react";

// Shared state for hiding the global Navbar chrome on public bio pages.
let hidden = false;
const listeners = new Set<() => void>();

export function setBioHeaderHidden(value: boolean) {
  if (hidden === value) return;
  hidden = value;
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot() {
  return hidden;
}

export function useBioHeaderHidden() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
