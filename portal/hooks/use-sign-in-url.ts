"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

function currentPath() {
  return location.pathname + location.search + location.hash;
}

export function useSignInUrl() {
  const path = useSyncExternalStore(subscribe, currentPath, () => "/");
  return "/signin-with-chatgpt?return_to=" + encodeURIComponent(path);
}
