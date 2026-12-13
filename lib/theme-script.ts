// Inline script that applies the saved colour theme before first paint.
// Kept in a server-safe module (no "use client") so layouts can inject it.
export function themeScript(): string {
  return `(function(){try{var t=localStorage.getItem('uh-theme');if(!t){t=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.classList.toggle('dark',t==='dark');}catch(e){}})();`;
}
