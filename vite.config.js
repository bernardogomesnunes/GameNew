import { defineConfig } from 'vite';
import { textScalePlugin } from './scripts/textScale.js';
import { localBattlePlugin } from './server/localBattleAI.js';
export default defineConfig({ plugins:[localBattlePlugin()], css:{postcss:{plugins:[textScalePlugin()]}} });
