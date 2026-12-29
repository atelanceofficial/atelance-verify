/*
 * An ordinary Firefox for the browser test: FIREFOX_PATH=/path/to/firefox node tests/browser-smoke.cjs
 *
 * It is the browser people use and not a build of Playwright, so it is driven through WebDriver BiDi. That can do less.
 * The parts below are left out. They choose folders, print, use the developer tools, go beyond the page with
 * the keyboard, change a setting of the system while the page is open, or need a graphics card.
 */
const { firefox } = require("playwright");

exports.LEFT_OUT = ["folders", "given", "keyboard", "motion", "print", "reports", "sample", "seal", "security"];

/** Settings of the system can only be made at the start. So every combination has a browser of its own. */
exports.start = (executablePath) => {
  const running = new Map();
  const browser = (settings) => {
    const key = JSON.stringify(settings);
    if (!running.has(key)) running.set(key, firefox.launch({ channel: "moz-firefox", executablePath, firefoxUserPrefs: settings, env: { ...process.env, LC_ALL: "C.UTF-8" } }));
    return running.get(key);
  };
  return {
    async newContext({ reducedMotion, forcedColors, contrast, permissions, ...options } = {}) {
      return (await browser({ "ui.prefersReducedMotion": Number(reducedMotion === "reduce"), "browser.display.document_color_use": forcedColors === "active" ? 2 : 0 })).newContext(options);
    },
    close: async () => { for (const own of running.values()) await (await own).close(); },
  };
};
