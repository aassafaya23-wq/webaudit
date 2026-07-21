const puppeteerCore = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

function findChromeExecutable() {
  const cacheDir = path.join(require('os').homedir(), '.cache', 'puppeteer', 'chrome');
  if (!fs.existsSync(cacheDir)) {
    throw new Error(
      "Chrome introuvable dans ~/.cache/puppeteer/chrome. Lancer 'npx puppeteer browsers install chrome'."
    );
  }
  const versions = fs.readdirSync(cacheDir);
  const latest = versions.sort().reverse()[0];
  const candidates = [
    path.join(cacheDir, latest, 'chrome-linux64', 'chrome'),
    path.join(cacheDir, latest, 'chrome-linux', 'chrome'),
    path.join(cacheDir, latest, 'chrome-win64', 'chrome.exe'),
    path.join(cacheDir, latest, 'chrome-win', 'chrome.exe'),
    path.join(cacheDir, latest, 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error('Executable Chrome introuvable sous ' + cacheDir + '/' + latest);
  return found;
}

module.exports = {
  launch(options) {
    options = options || {};
    return puppeteerCore.launch(Object.assign({ executablePath: findChromeExecutable() }, options));
  },
};