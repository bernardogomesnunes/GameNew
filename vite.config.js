import { defineConfig } from 'vite';
import { textScalePlugin } from './scripts/textScale.js';
import { portalBuild } from './scripts/portalBuild.js';
import { languages } from './scripts/lang/plugin.js';
import { localBattlePlugin } from './server/localBattleAI.js';
// three.js changes a few times a year and the game changes daily: in a file of
// its own it stays in the browser's cache from one version to the next (LAUNCH-23).
export default defineConfig(({ mode }) => ({ plugins:[languages(), localBattlePlugin(), portalBuild(mode)],
  css: { postcss: { plugins: [textScalePlugin()] } },
  build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]build/ }] } } } } }));
