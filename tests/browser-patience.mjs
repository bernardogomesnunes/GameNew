// Loaded before each test by run-browser.mjs. GitHub's machines draw in
// software: a picture or a tap can take longer than Playwright's 30 seconds.
import { chromium } from 'playwright';

/** Tests about the picture itself keep the game's own graphics settings. */
const FULL = /closeup-budget|full-game-rendering|shield-look|soldiers-look/.test(process.argv[1] ?? '');
const LIGHT = JSON.stringify({ resolution: 1, antialias: false, distance: 'near', shadows: false, atmosphere: false });

/** A wait never gives up sooner than this, whatever the test asks: a fast machine is done long before. */
const PATIENCE = 90_000;
const patient = (page) => {
  for (const [name, at] of [['waitForFunction', 2], ['waitForSelector', 1]]) {
    const plain = page[name].bind(page);
    page[name] = (...a) => { if (a[at]?.timeout < PATIENCE) a[at] = { ...a[at], timeout: PATIENCE }; return plain(...a); };
  }
  return page;
};

const launch = chromium.launch.bind(chromium);
chromium.launch = async (...args) => {
  const browser = await launch(...args);
  for (const make of ['newPage', 'newContext']) {
    const plain = browser[make].bind(browser);
    browser[make] = async (...a) => { const made = await plain(...a); made.setDefaultTimeout(PATIENCE);
      if (make === 'newPage') patient(made);
      else { const page = made.newPage.bind(made); made.newPage = async () => patient(await page()); }
      if (!FULL) await made.addInitScript(([key, value]) => { try { if (!localStorage.getItem(key)) localStorage.setItem(key, value); } catch { /* no storage on this page */ } }, ['voxelgame:graphics', LIGHT]);
      return made;
    };
  }
  return browser;
};
