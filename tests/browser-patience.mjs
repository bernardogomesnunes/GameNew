// Loaded before each test by run-browser.mjs. GitHub's machines draw in
// software: a picture or a tap can take longer than Playwright's 30 seconds.
import { chromium } from 'playwright';

const launch = chromium.launch.bind(chromium);
chromium.launch = async (...args) => {
  const browser = await launch(...args);
  for (const make of ['newPage', 'newContext']) {
    const plain = browser[make].bind(browser);
    browser[make] = async (...a) => { const made = await plain(...a); made.setDefaultTimeout(90_000); return made; };
  }
  return browser;
};
