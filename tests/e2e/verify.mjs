import { chromium } from 'file:///C:/Users/Blink/Documents/Aether%20Codex/Aether-Codex/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8789';
const SCREENSHOT_DIR =
  process.env.SCREENSHOT_DIR ||
  'C:\\Users\\Blink\\.gemini\\antigravity\\brain\\5a33aecb-9812-4d42-b149-fadfdc54a340';
const CHROME_PATH =
  process.env.CHROME_PATH ||
  path.join(
    process.env.LOCALAPPDATA || '',
    'ms-playwright',
    'chromium-1234',
    'chrome-win64',
    'chrome.exe'
  );

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const results = {
  checks: [],
  screenshots: [],
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
};

function record(name, ok, detail = '') {
  results.checks.push({ name, ok, detail });
  const tag = ok ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${name}${detail ? ` — ${detail}` : ''}`);
}

async function shot(page, filename, fullPage = false) {
  const fullPath = path.join(SCREENSHOT_DIR, filename);
  await page.screenshot({ path: fullPath, fullPage });
  results.screenshots.push(fullPath);
  console.log(`[SHOT] ${fullPath}`);
  return fullPath;
}

async function waitForHealth(timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/v1/health`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

function attachErrorListeners(page, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      results.consoleErrors.push({ label, text: msg.text() });
    }
  });
  page.on('pageerror', (err) => {
    results.pageErrors.push({ label, text: err.message });
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('/favicon')) {
      results.failedRequests.push({
        label,
        status: res.status(),
        url: res.url(),
      });
    }
  });
}

async function waitFonts(page) {
  try {
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    });
  } catch {
    // ignore
  }
}

async function main() {
  const healthy = await waitForHealth(15000);
  record('Worker /v1/health reachable', healthy, BASE_URL);
  if (!healthy) {
    process.exitCode = 1;
    return;
  }

  const launchOpts = { headless: true };
  if (fs.existsSync(CHROME_PATH)) {
    launchOpts.executablePath = CHROME_PATH;
  }

  const browser = await chromium.launch(launchOpts);

  try {
    // =========================================================================
    // 1. Desktop 1440x900 flow
    // =========================================================================
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'no-preference',
    });
    const page = await context.newPage();
    attachErrorListeners(page, 'desktop');

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await waitFonts(page);
    await page.waitForTimeout(300);

    // 1a. AuthGate rendering
    const authTab = page.getByRole('tab', { name: /sign in/i });
    const hasAuthGate = await authTab.isVisible().catch(() => false);
    record('AuthGate renders for unauthenticated user', hasAuthGate);
    await shot(page, '01_auth_gate.png', false);

    // 1b. Sign in with seeded dev account
    await page.locator('input[type="email"]').fill('dev@aether.local');
    await page.locator('input[type="password"]').fill('aether-dev-2026');
    await page.locator('button[type="submit"]').click();

    await page.waitForSelector('nav[aria-label="Primary navigation"]', { timeout: 10000 });
    await page.waitForLoadState('networkidle');
    await waitFonts(page);
    await page.waitForTimeout(600);

    const themeOnLoad = await page.evaluate(() =>
      document.documentElement.getAttribute('data-theme')
    );
    record('Signed in to Command Deck', true, `data-theme=${themeOnLoad}`);

    // Make sure we start in obsidian dark & deck mode
    if (themeOnLoad !== 'obsidian') {
      await page.evaluate(() => {
        document.documentElement.setAttribute('data-theme', 'obsidian');
        localStorage.setItem('aether-nexus-theme', 'obsidian');
      });
      await page.waitForTimeout(200);
    }

    const deckOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    record('Command Deck no horizontal overflow (1440x900)', !deckOverflow);

    await shot(page, '02_command_deck_dark.png', false);
    await shot(page, '02b_command_deck_full.png', true);

    // Check core apps visible on Command Deck
    const bodyText = await page.innerText('body');
    const coreAppsPresent = ['Codex', 'Archive', 'Chronicle', 'Tracker'].every((n) =>
      bodyText.includes(n)
    );
    record('All 4 core apps rendered on Command Deck', coreAppsPresent);

    // Check fonts loaded
    const loadedFonts = await page.evaluate(() => {
      const f = [];
      for (const font of document.fonts) {
        if (font.status === 'loaded' && !f.includes(font.family)) {
          f.push(font.family);
        }
      }
      return f;
    });
    record('Google Fonts loaded', loadedFonts.length > 0, loadedFonts.join(', '));

    // 1c. Constellation Map toggle & node inspector
    const constTab = page
      .getByRole('tab', { name: /constellation/i })
      .or(page.getByRole('button', { name: /constellation/i }))
      .first();
    await constTab.click();
    await page.waitForSelector('[aria-label="Interactive Aether Nexus constellation map"]', {
      timeout: 5000,
    });
    await page.waitForTimeout(500);

    const nodeCount = await page
      .locator('[aria-label="Interactive Aether Nexus constellation map"] [role="button"]')
      .count();
    record('Constellation Map renders interactive SVG nodes', nodeCount >= 6, `nodes=${nodeCount}`);

    // Click Silver Palace node to highlight cross-app links + open inspector
    const spNode = page
      .locator('[aria-label="Interactive Aether Nexus constellation map"] [role="button"]')
      .filter({ hasText: /silver palace/i })
      .first();
    const spFallback = page.locator(
      '[aria-label="Interactive Aether Nexus constellation map"] [role="button"][aria-label*="Silver Palace" i]'
    );
    if ((await spFallback.count()) > 0) {
      await spFallback.first().click();
    } else if ((await spNode.count()) > 0) {
      await spNode.click();
    } else {
      await page
        .locator('[aria-label="Interactive Aether Nexus constellation map"] [role="button"]')
        .nth(2)
        .click();
    }
    await page.waitForTimeout(400);

    const inspectorText = await page
      .locator('[aria-label="Selected node inspector"]')
      .innerText()
      .catch(() => '');
    record(
      'Constellation node click updates inspector',
      inspectorText.length > 10,
      inspectorText.split('\n')[0] || 'empty'
    );
    await shot(page, '03_constellation_map_dark.png', false);

    // Switch back to Deck view
    const deckTab = page
      .getByRole('tab', { name: /deck/i })
      .or(page.getByRole('button', { name: /deck/i }))
      .first();
    await deckTab.click();
    await page.waitForTimeout(300);

    // 1d. Ctrl+K Command Palette
    await page.keyboard.press('Control+k');
    await page.waitForSelector('[role="dialog"][aria-label="Command palette"]', {
      timeout: 5000,
    });
    const searchInput = page.locator('[aria-label="Search ecosystem and commands"]');
    await searchInput.fill('endfield');
    await page.waitForTimeout(600);
    const paletteOptions = await page
      .locator('[role="dialog"][aria-label="Command palette"] [role="option"]')
      .count();
    record('Ctrl+K Command Palette searches "endfield"', paletteOptions >= 1, `options=${paletteOptions}`);
    await shot(page, '04_command_palette.png', false);

    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    const paletteClosed =
      (await page.locator('[role="dialog"][aria-label="Command palette"]').count()) === 0;
    record('Command Palette closes on Escape', paletteClosed);

    // 1e. 9-dot AppSwitcher popover
    await page.locator('button[aria-label="Open Aether app switcher"]').click();
    await page.waitForSelector('[role="menu"][aria-label="Aether ecosystem applications"]', {
      timeout: 4000,
    });
    await page.waitForTimeout(200);
    const switcherText = await page
      .locator('[role="menu"][aria-label="Aether ecosystem applications"]')
      .innerText();
    const switcherHasAll =
      ['Codex', 'Archive', 'Chronicle', 'Tracker'].every((n) => switcherText.includes(n)) &&
      /sp map/i.test(switcherText);
    record('9-dot AppSwitcher shows core apps + SP Map satellite', switcherHasAll);
    await shot(page, '04b_app_switcher.png', false);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // 1f. Games index (/games) and Game Dossier (/games/endfield)
    await page.goto(`${BASE_URL}/games`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const gamesText = await page.innerText('main');
    record(
      '/games index renders linked games',
      gamesText.includes('Endfield') && gamesText.includes('Silver Palace')
    );

    await page.goto(`${BASE_URL}/games/endfield`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const dossierText = await page.innerText('main');
    const hasDossierSections =
      /gacha|pity/i.test(dossierText) &&
      /playtime/i.test(dossierText) &&
      /guide/i.test(dossierText) &&
      /codex/i.test(dossierText);
    record('/games/endfield dossier renders all fused sections', hasDossierSections);
    await shot(page, '05_game_dossier_endfield.png', false);
    await shot(page, '05b_game_dossier_full.png', true);

    // Check /games/silver-palace too
    await page.goto(`${BASE_URL}/games/silver-palace`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const spDossierText = await page.innerText('main');
    record(
      '/games/silver-palace dossier renders',
      spDossierText.includes('Silver Palace')
    );

    // 1g. Calendar (/calendar) + filter pills
    await page.goto(`${BASE_URL}/calendar`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const calGroup = page.locator('[aria-label="Filter calendar source"]');
    await calGroup.getByRole('button', { name: /archive/i }).click();
    await page.waitForTimeout(200);
    await calGroup.getByRole('button', { name: /codex/i }).click();
    await page.waitForTimeout(200);
    await calGroup.getByRole('button', { name: /^all/i }).click();
    await page.waitForTimeout(200);
    const calText = await page.innerText('main');
    record('/calendar renders and filter pills work', calText.length > 40);
    await shot(page, '06_calendar.png', false);

    // 1h. Status (/status)
    await page.goto(`${BASE_URL}/status`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const statusText = await page.innerText('main');
    const hasStatusCards =
      /codex/i.test(statusText) &&
      /archive/i.test(statusText) &&
      /chronicle/i.test(statusText) &&
      /tracker/i.test(statusText) &&
      /nexus/i.test(statusText);
    record('/status renders all health rows/cards', hasStatusCards);
    await shot(page, '07_status.png', false);

    // 1i. Settings (/settings) — switch to arctic-frost light theme + test Privacy Blur
    await page.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);

    // Switch to Arctic Frost light theme
    const frostBtn = page.getByRole('button', { name: /arctic frost/i }).first();
    await frostBtn.click();
    await page.waitForTimeout(400);
    const activeThemeAfterClick = await page.evaluate(() =>
      document.documentElement.getAttribute('data-theme')
    );
    const bodyBgFrost = await page.evaluate(() =>
      getComputedStyle(document.body).backgroundColor
    );
    const bodyColorFrost = await page.evaluate(() =>
      getComputedStyle(document.body).color
    );
    record(
      'Settings switches theme to arctic-frost (light)',
      activeThemeAfterClick === 'arctic-frost',
      `theme=${activeThemeAfterClick} bg=${bodyBgFrost} color=${bodyColorFrost}`
    );

    // Toggle Privacy Blur via TopBar button
    const blurBtn = page.locator('button[aria-label="Enable privacy blur"]');
    if ((await blurBtn.count()) > 0) {
      await blurBtn.click();
      await page.waitForTimeout(200);
    }
    const privacyActive = await page.evaluate(() =>
      document.documentElement.classList.contains('aether-privacy-active')
    );
    record('Privacy blur toggle applies .aether-privacy-active', privacyActive);

    await shot(page, '08_settings_arctic_frost.png', false);

    // Screenshot Command Deck in arctic-frost + privacy blur off so light theme contrast is inspected broadly
    const unblurBtn = page.locator('button[aria-label="Disable privacy blur"]');
    if ((await unblurBtn.count()) > 0) {
      await unblurBtn.click();
      await page.waitForTimeout(200);
    }
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await shot(page, '08b_command_deck_arctic_frost.png', false);

    // Test midnight-galaxy switch & verify, then restore obsidian
    await page.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: /midnight galaxy/i }).first().click();
    await page.waitForTimeout(300);
    const mgTheme = await page.evaluate(() =>
      document.documentElement.getAttribute('data-theme')
    );
    record('Settings switches theme to midnight-galaxy', mgTheme === 'midnight-galaxy');

    // Restore obsidian default so persisted dev preferences stay on default dark
    await page.getByRole('button', { name: /obsidian/i }).first().click();
    await page.waitForTimeout(400);

    await context.close();

    // =========================================================================
    // 2. Mobile 390x844 flow
    // =========================================================================
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const mPage = await mobileCtx.newPage();
    attachErrorListeners(mPage, 'mobile');

    await mPage.goto(BASE_URL, { waitUntil: 'networkidle' });
    await waitFonts(mPage);
    await mPage.waitForTimeout(300);

    // Sign in on mobile
    await mPage.locator('input[type="email"]').fill('dev@aether.local');
    await mPage.locator('input[type="password"]').fill('aether-dev-2026');
    await mPage.locator('button[type="submit"]').click();
    await mPage.waitForSelector('nav[aria-label="Mobile navigation"]', { timeout: 10000 });
    await mPage.waitForLoadState('networkidle');
    await waitFonts(mPage);
    await mPage.waitForTimeout(600);

    const mobileOverflowHome = await mPage.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    const mobileScrollInfo = await mPage.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    record(
      'Mobile Command Deck no horizontal overflow (390x844)',
      !mobileOverflowHome,
      `scrollWidth=${mobileScrollInfo.scrollWidth} clientWidth=${mobileScrollInfo.clientWidth}`
    );

    // Verify bottom nav touch target heights >= 44px
    const bottomNavHeights = await mPage.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="Mobile navigation"]');
      if (!nav) return [];
      return Array.from(nav.querySelectorAll('a, button')).map((el) =>
        Math.round(el.getBoundingClientRect().height)
      );
    });
    const allTargets44 = bottomNavHeights.length > 0 && bottomNavHeights.every((h) => h >= 44);
    record(
      'Mobile bottom nav touch targets >= 44px',
      allTargets44,
      `heights=[${bottomNavHeights.join(',')}]`
    );

    await shot(mPage, '09_mobile_command_deck.png', false);

    // Test mobile drawer open & close
    await mPage.locator('button[aria-label="Open navigation menu"]').click();
    await mPage.waitForSelector('[role="dialog"][aria-label="Navigation menu"]', {
      timeout: 4000,
    });
    await mPage.waitForTimeout(250);
    await shot(mPage, '09b_mobile_drawer.png', false);
    await mPage.locator('button[aria-label="Close navigation menu"]').click();
    await mPage.waitForTimeout(250);

    // Check overflow on other routes on mobile
    for (const route of ['/games/endfield', '/calendar', '/status', '/settings']) {
      await mPage.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
      await mPage.waitForTimeout(350);
      const ov = await mPage.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      record(
        `Mobile ${route} no horizontal overflow`,
        !ov.overflow,
        `scrollWidth=${ov.scrollWidth} clientWidth=${ov.clientWidth}`
      );
    }

    await mobileCtx.close();
  } finally {
    await browser.close();
  }

  console.log('\n=== SUMMARY ===');
  const failedChecks = results.checks.filter((c) => !c.ok);
  console.log(`Checks: ${results.checks.length - failedChecks.length}/${results.checks.length} passed`);
  console.log(`Console errors: ${results.consoleErrors.length}`);
  console.log(`Page errors: ${results.pageErrors.length}`);
  console.log(`HTTP >=400 responses: ${results.failedRequests.length}`);
  if (results.consoleErrors.length) console.log('CONSOLE ERRORS:', JSON.stringify(results.consoleErrors, null, 2));
  if (results.pageErrors.length) console.log('PAGE ERRORS:', JSON.stringify(results.pageErrors, null, 2));
  if (results.failedRequests.length) console.log('FAILED REQUESTS:', JSON.stringify(results.failedRequests, null, 2));

  fs.writeFileSync(
    path.join(SCREENSHOT_DIR, 'qa_report.json'),
    JSON.stringify(results, null, 2)
  );

  if (failedChecks.length || results.consoleErrors.length || results.pageErrors.length) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
