import { PORTALS } from '../src/net/portal.js';

/**
 * LAUNCH-48: `vite build --mode poki` or `--mode crazygames` makes the build a
 * games site hosts itself, in dist-poki or dist-crazygames. Any other mode is
 * the game's own site, untouched.
 *
 * The files ask for each other by relative address, since the site puts them
 * in a folder of its own. The cloud address is emptied, so there is no
 * sign-in and no other server is asked for anything. What only a website
 * needs (share cards, the home screen app) is left out of the page.
 */
export function portalBuild(mode) {
  const portal = PORTALS[mode];
  if (!portal) return { name: 'portal-build' };
  return {
    name: 'portal-build',
    config: (asked = {}) => ({
      base: './',
      build: { outDir: asked.build?.outDir ?? `dist-${mode}` },
      define: {
        'import.meta.env.VITE_PORTAL': JSON.stringify(mode),
        'import.meta.env.VITE_NEON_URL': '""',
        'import.meta.env.VITE_TURNSTILE_SITE_KEY': '""',
      },
    }),
    transformIndexHtml: (html) => ({
      html: html
        .replace(/^\s*<meta (?:property="og:|name="twitter:)[^>]*>\n/gm, '')
        .replace(/^\s*<link rel="(?:manifest|apple-touch-icon)"[^>]*>\n/gm, ''),
      tags: [{ tag: 'script', attrs: { src: portal.script }, injectTo: 'head-prepend' }],
    }),
  };
}
