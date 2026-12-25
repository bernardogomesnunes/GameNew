// Loaded before each test by run-browser.mjs. GitHub's machines draw in
// software: a picture or a tap can take longer than Playwright's 30 seconds.
import { chromium } from 'playwright';

/** Tests about the picture itself keep the game's own graphics settings. */
const FULL = /closeup-budget|full-game-rendering|shield-look|soldiers-look/.test(process.argv[1] ?? '');
const LIGHT = JSON.stringify({ resolution: 1, antialias: false, distance: 'near', shadows: false, atmosphere: false });

const launch = chromium.launch.bind(chromium);
chromium.launch = async (...args) => {
  const browser = await launch(...args);
  for (const make of ['newPage', 'newContext']) {
    const plain = browser[make].bind(browser);
    browser[make] = async (...a) => { const made = await plain(...a); made.setDefaultTimeout(90_000);
      if (!FULL) await made.addInitScript(([key, value]) => { try { if (!localStorage.getItem(key)) localStorage.setItem(key, value); } catch { /* no storage on this page */ } }, ['voxelgame:graphics', LIGHT]);
      return made;
    };
  }
  return browser;
};
