const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const path = require('node:path');
const stylesheet = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8');
const mobileRules = stylesheet.match(/@media \(max-width: 560px\)\s*\{([\s\S]*?)\n\}/)?.[1] || '';
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const dollarSvg = fs.readFileSync(path.join(__dirname, 'assets', 'symbols', 'poker-chips.svg'), 'utf8');

test('Supabase adapter loads before the game script while preserving game logic order', () => {
    const gameLogicScript = html.indexOf('<script src="game-logic.js"></script>');
    const supabaseScript = html.indexOf('<script src="supabase-client.js"></script>');
    const gameScript = html.indexOf('<script src="script.js"></script>');
    assert.ok(gameLogicScript >= 0 && supabaseScript > gameLogicScript && gameScript > supabaseScript);
});

test('account panel has labelled registration and login forms without replacing game controls', () => {
    const authPanel = html.match(/<section[^>]*id="auth-panel"[^>]*>[\s\S]*?<\/section>/)?.[0] || '';
    assert.ok(authPanel, 'account panel must exist');
    assert.match(authPanel, /id="register-form"/);
    assert.match(authPanel, /id="login-form"/);
    assert.match(authPanel, /for="register-username"/);
    assert.match(authPanel, /for="register-email"/);
    assert.match(authPanel, /for="register-password"/);
    assert.match(authPanel, /for="login-email"/);
    assert.match(authPanel, /for="login-password"/);
    assert.match(authPanel, /id="auth-status"[^>]*aria-live="polite"/);
    assert.match(authPanel, /id="auth-error"[^>]*aria-live="assertive"/);
    assert.match(authPanel, /id="profile-retry"/);
    assert.match(authPanel, /id="action-retry-btn"/);
    for (const id of ['mode-1', 'mode-3', 'restart-btn', 'spin-btn', 'mega-spin-btn', 'free-bonus-btn', 'balance-display', 'bet-modal']) {
        assert.match(html, new RegExp(`id="${id}"`), `existing game control ${id} must remain`);
    }
});

test('account panel keeps keyboard focus and mobile touch targets', () => {
    assert.match(stylesheet, /\.auth-panel/);
    assert.match(stylesheet, /\.auth-form/);
    assert.match(stylesheet, /\.auth-panel[^}]*:focus-visible|:focus-visible[^}]*\.auth-panel/);
    assert.match(stylesheet, /@media \(max-width: 560px\)[\s\S]*?\.auth-panel/);
});

test('mobile controls fit four buttons without forcing a single flex row', () => {
    assert.match(mobileRules, /\.controls-panel\s*\{[^}]*display:\s*grid;/);
    assert.match(mobileRules, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/);
    assert.match(mobileRules, /\.ctrl-btn\s*\{[^}]*min-width:\s*0;/);
});

test('restart is an icon-only button with an accessible label and tooltip', () => {
    const button = html.match(/<button[^>]*id="restart-btn"[^>]*>[\s\S]*?<\/button>/)?.[0] || '';
    assert.match(button, /aria-label="Рестарт: скинути баланс до 1000 доларів"/);
    assert.match(button, /title="[^"]+"/);
    assert.match(button, />\s*↻\s*<\/button>/);
    assert.doesNotMatch(button, /РЕСТАРТ/);
});

test('restart icon has a narrow circular touch target and visible keyboard focus', () => {
    const restartRules = [...stylesheet.matchAll(/\.restart-btn\s*\{([^}]*)\}/g)]
        .map(([, rules]) => rules)
        .find(rules => rules.includes('width: 44px')) || '';
    assert.match(restartRules, /width:\s*44px;/);
    assert.match(restartRules, /flex:\s*0\s+0\s+44px;/);
    assert.match(restartRules, /min-height:\s*46px;/);
    assert.match(restartRules, /border-radius:\s*50%;/);
    assert.match(stylesheet, /button:focus-visible\s*,\s*\.bet-box:focus-visible\s*\{/);
});

test('restart control sits at the right of the row-mode toggles', () => {
    const modeBar = html.match(/<div class="mode-bar">([\s\S]*?)<!-- Центральна зона/)?.[1] || '';
    const controlsPanel = html.match(/<div class="controls-panel">([\s\S]*?)<\/div>/)?.[1] || '';
    assert.match(modeBar, /class="mode-options"/);
    assert.match(modeBar, /id="mode-1"/);
    assert.match(modeBar, /id="mode-3"/);
    assert.match(modeBar, /id="restart-btn"/);
    assert.doesNotMatch(controlsPanel, /id="restart-btn"/);
    assert.match(stylesheet, /\.mode-bar[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto\s+44px;/);
});

test('dollar symbol asset uses green gradients', () => {
    assert.match(dollarSvg, /id="dollar-green"/);
    assert.match(dollarSvg, /stroke="url\(#dollar-green\)"/);
    assert.match(dollarSvg, /#168a3b/i);
    assert.doesNotMatch(dollarSvg, /dollar-gold/);
});
