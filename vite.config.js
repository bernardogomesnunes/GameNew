import { defineConfig } from 'vite';
import { localBattlePlugin } from './server/localBattleAI.js';
// three.js changes a few times a year and the game changes daily: in a file of
// its own it stays in the browser's cache from one version to the next (LAUNCH-23).
export default defineConfig({ plugins:[localBattlePlugin()],
  build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]build/ }] } } } } });
