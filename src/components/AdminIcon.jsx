// Interface glyphs for the admin: Lucide (ISC licence), fetched by the design kit's icons script into
// src/assets/admin-icons. Inline svg, so each glyph takes the colour of the text around it.
const files = import.meta.glob('../assets/admin-icons/*.svg', { query: '?raw', import: 'default', eager: true });
const icons = Object.fromEntries(Object.entries(files).map(([path, svg]) => [
  path.replace(/^.*\/ui-(.+)\.svg$/, '$1'),
  svg.replace(/<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
]));

export function AdminIcon({ name, size = 20, className = '' }) {
  const body = icons[name];
  if (!body) return null;
  return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} dangerouslySetInnerHTML={{ __html: body }} />;
}
