// The styles are written in px and leave the build in rem, so the one size on <html> (src/index.css, "the page
// grows with a big window") scales type, spacing, photos and buttons together. 1rem is 16px up to 1600 wide.
// Left as they are: lines of 2px and less, addresses in url(), and anything written PX.
// Screen widths in @media become em (1024px is 64em), so someone who reads with bigger browser text gets the
// layout that has room for it. Write them as em in window.matchMedia too.
const NUMBER = /url\([^)]*\)|"[^"]*"|'[^']*'|(?<![\w.#-])(-?\d*\.?\d+)px\b/g;
export const toRem = (value) => value.replace(NUMBER, (all, n) => (n === undefined || Math.abs(n) <= 2 ? all : `${+(n / 16).toFixed(5)}rem`));

export const toEm = (params) => params.replace(/(\d*\.?\d+)px\b/g, (all, n) => `${+(n / 16).toFixed(5)}em`);

export default function scale() {
  return {
    postcssPlugin: 'scale',
    OnceExit(root) {
      root.walkDecls((decl) => { if (decl.value.includes('px') && decl.parent.name !== 'font-face') decl.value = toRem(decl.value); });
      root.walkAtRules('media', (rule) => { rule.params = toEm(rule.params); });
    }
  };
}
scale.postcss = true;
