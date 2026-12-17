// Marks the page as JS-driven before first paint, so entrance motion can start hidden and
// reveal itself. Kept as a file, not an inline script, so the Content-Security-Policy can
// allow scripts from this site only.
document.documentElement.classList.add('m-enter', 'mo-js');
setTimeout(() => document.documentElement.classList.add('m-enter-done'), 700);
setTimeout(() => document.documentElement.classList.add('mo-safe'), 2500);
