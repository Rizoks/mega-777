// Повний перелік доступних ставок від 100$ до 10 млрд$
const BET_VALUES = [
    100, 250, 500, 1000, 1250, 1500, 2500, 5000, 10000, 20000, 50000, 70000,
    100000, 150000, 200000, 500000, 750000, 1000000, 5000000, 10000000,
    50000000, 70000000, 100000000, 1000000000, 5000000000, 10000000000
];

// Символи слота (з підвищеною цінністю 777)
const SYMBOLS = [
    { id: 'cherry', label: '🍒', weight: 32, mult: 2.5 },
    { id: 'bitcoin', label: 'Монета Bitcoin', image: 'assets/symbols/bitcoin.svg', weight: 30, mult: 3 },
    { id: 'wine', label: 'Пляшка вина', image: 'assets/symbols/wine-bottle.svg', weight: 24, mult: 4 },
    { id: 'dollar', label: 'Знак долара $', image: 'assets/symbols/poker-chips.svg', weight: 18, mult: 6 },
    { id: 'bar', label: 'BAR', weight: 12, mult: 10, css: 'symbol-bar' },
    { id: '777', label: '777 із короною', image: 'assets/symbols/crowned-777.svg', weight: 6, mult: 35 }
];

const FREE_SPIN_SYMBOLS = {
    10000: 'cherry',
    15000: 'bitcoin',
    20000: 'wine',
    50000: '777'
};

const STORAGE_KEY = 'megaKrutka777_balance_v1';
const SPIN_COUNT_STORAGE_KEY = 'megaKrutka777_spins_since_restart_v1';
const PAID_SPIN_COUNT_STORAGE_KEY = 'megaKrutka777_paid_spins_in_cycle_v1';

// Стан гри
let balance = loadBalance();
let completedSpinCount = loadSpinCount();
let paidSpinsInCycle = loadPaidSpinCount();
let currentBet = 100;
const DISPLAY_ROWS = 3;
let activeMode = 3;
let isSpinning = false;
let currentGrid = [
    ['cherry', '777', 'bitcoin'],
    ['bitcoin', '777', 'cherry'],
    ['cherry', '777', 'bitcoin']
];
let accountMode = 'restoring';
let accountProfile = null;
let supabaseService = null;
let accountCoordinator = null;
let pendingAccountAction = null;
let accountActionInFlight = false;
let accountInitializationPromise = null;

// Елементи DOM
const balanceDisplay = document.getElementById('balance-display');
const betDisplay = document.getElementById('bet-display');
const winDisplay = document.getElementById('win-display');
const spinBtn = document.getElementById('spin-btn');
const restartBtn = document.getElementById('restart-btn');
const megaSpinBtn = document.getElementById('mega-spin-btn');
const freeBonusBtn = document.getElementById('free-bonus-btn');
const promoOpenBtn = document.getElementById('promo-open-btn');
const promoModal = document.getElementById('promo-modal');
const promoForm = document.getElementById('promo-form');
const promoCodeInput = document.getElementById('promo-code-input');
const promoSubmitBtn = document.getElementById('promo-submit-btn');
const promoCloseBtn = document.getElementById('promo-close-btn');
const promoStatus = document.getElementById('promo-status');
const reelsFrame = document.getElementById('reels-frame');
const winOverlay = document.getElementById('win-overlay');
const betTrigger = document.getElementById('bet-trigger');
const betModal = document.getElementById('bet-modal');
const closeModalBtn = document.getElementById('close-modal');
const betsGrid = document.getElementById('bets-grid');
const mode1Btn = document.getElementById('mode-1');
const mode3Btn = document.getElementById('mode-3');
const authOpenBtn = document.getElementById('auth-open-btn');
const authPanel = document.getElementById('auth-panel');
const authCloseBtn = document.getElementById('auth-close-btn');
const authStatus = document.getElementById('auth-status');
const authError = document.getElementById('auth-error');
const authGuest = document.getElementById('auth-guest');
const authAccount = document.getElementById('auth-account');
const profileSummary = document.getElementById('profile-summary');
const profileRetryBtn = document.getElementById('profile-retry');
const actionRetryBtn = document.getElementById('action-retry-btn');
const registerForm = document.getElementById('register-form');
const loginForm = document.getElementById('login-form');
const resendConfirmationBtn = document.getElementById('resend-confirmation-btn');
const logoutBtn = document.getElementById('logout-btn');
let currentAuthStatusMessage = 'Грайте як гість або увійдіть, щоб зберігати прогрес.';
let currentAuthErrorMessage = null;
let currentPromoStatusMessage = '';

function translate(message, params) {
    return window.MegaKrutkaI18n?.t(message, params) || message;
}

// Звуковий синтезатор (високий механічний звук прокрутки)
let audioCtx = null;
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playHighSpinTick() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1950, audioCtx.currentTime + 0.035);

    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.04);
}

function playReelStopSound() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(75, audioCtx.currentTime + 0.09);

    gain.gain.setValueAtTime(0.22, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
}

function playWinSound(isJackpot) {
    if (!audioCtx) return;
    const notes = isJackpot ? [523, 659, 784, 1046, 1318] : [392, 494, 587, 784];
    notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'square';
        const start = audioCtx.currentTime + idx * 0.08;
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.09, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + 0.19);
    });
}

// Збереження та завантаження балансу
function loadBalance() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null && !isNaN(Number(saved))) {
        return Number(saved);
    }
    return 1000;
}

function canPersistGuestState() {
    const checker = window.MegaKrutkaSupabase?.mayPersistGuestProgress;
    return checker ? checker(accountMode) : accountMode === 'guest';
}

function saveBalance() {
    if (!canPersistGuestState()) return;
    localStorage.setItem(STORAGE_KEY, String(balance));
}

function loadSpinCount() {
    return MegaKrutkaGameLogic.parseSpinCount(localStorage.getItem(SPIN_COUNT_STORAGE_KEY));
}

function saveSpinCount() {
    if (!canPersistGuestState()) return;
    localStorage.setItem(SPIN_COUNT_STORAGE_KEY, String(completedSpinCount));
}

function loadPaidSpinCount() {
    return MegaKrutkaGameLogic.parsePaidSpinCount(localStorage.getItem(PAID_SPIN_COUNT_STORAGE_KEY));
}

function savePaidSpinCount() {
    if (!canPersistGuestState()) return;
    localStorage.setItem(PAID_SPIN_COUNT_STORAGE_KEY, String(paidSpinsInCycle));
}

function loadGuestProgress() {
    balance = loadBalance();
    completedSpinCount = loadSpinCount();
    paidSpinsInCycle = loadPaidSpinCount();
}

// Форматування чисел (від 1 млн — скорочення млн / млрд)
function formatMoney(amount) {
    if (amount >= 1_000_000_000) {
        const val = amount / 1_000_000_000;
        return `${Number.isInteger(val) ? val : val.toFixed(2)} млрд$`;
    }
    if (amount >= 1_000_000) {
        const val = amount / 1_000_000;
        return `${Number.isInteger(val) ? val : val.toFixed(2)} млн$`;
    }
    return `${Math.floor(amount)}$`;
}

// Ініціалізація вогників на корпусі
function initBulbs() {
    const top = document.getElementById('bulbs-top');
    const bottom = document.getElementById('bulbs-bottom');
    for (let i = 0; i < 16; i++) {
        const b1 = document.createElement('div');
        b1.className = 'bulb';
        top.appendChild(b1);

        const b2 = document.createElement('div');
        b2.className = 'bulb';
        bottom.appendChild(b2);
    }
}

// Генерація випадкового символу з урахуванням ваги (ускладнена прогресія)
function getRandomSymbolId() {
    const totalWeight = SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
    let r = Math.random() * totalWeight;
    for (const sym of SYMBOLS) {
        if (r < sym.weight) return sym.id;
        r -= sym.weight;
    }
    return SYMBOLS[0].id;
}

function getSymbolObj(id) {
    return SYMBOLS.find(s => s.id === id) || SYMBOLS[0];
}

// Рендер сітки символів у стані спокою
function renderStaticReels() {
    const windowHeight = document.getElementById('reel-0').clientHeight;
    const cellHeight = windowHeight / DISPLAY_ROWS;

    for (let col = 0; col < 3; col++) {
        const strip = document.getElementById(`strip-${col}`);
        strip.style.transition = 'none';
        strip.style.transform = 'translateY(0px)';
        strip.innerHTML = '';

        for (let row = 0; row < DISPLAY_ROWS; row++) {
            const symId = currentGrid[col][row];
            strip.appendChild(createSymbolElement(symId, cellHeight));
        }
    }
}

function createSymbolElement(symId, heightPx) {
    const sym = getSymbolObj(symId);
    const cell = document.createElement('div');
    cell.className = 'symbol-cell';
    cell.style.height = `${heightPx}px`;

    const badge = document.createElement('div');
    badge.className = `symbol-badge ${sym.css || ''}`;
    if (sym.image) {
        const image = document.createElement('img');
        image.className = 'symbol-image';
        image.src = sym.image;
        image.alt = translate(sym.label);
        image.draggable = false;
        badge.appendChild(image);
    } else {
        badge.textContent = translate(sym.label);
    }

    cell.appendChild(badge);
    return cell;
}

// Оновлення UI
function updateUI(lastWin = 0) {
    const accountReady = accountMode === 'guest' || accountMode === 'authenticated';
    const actionLocked = isSpinning || accountActionInFlight || Boolean(pendingAccountAction);

    if (accountReady) {
        balanceDisplay.textContent = formatMoney(balance);
        winDisplay.textContent = formatMoney(lastWin);
        freeBonusBtn.style.display = balance < 100 ? 'block' : 'none';
    } else {
        balanceDisplay.textContent = '…';
        winDisplay.textContent = '0$';
        freeBonusBtn.style.display = 'none';
    }
    betDisplay.textContent = formatMoney(currentBet);

    const freeSpinDue = accountReady && MegaKrutkaGameLogic.isFreeSpinDue(paidSpinsInCycle);
    spinBtn.textContent = accountReady
        ? translate(freeSpinDue ? 'БЕЗПЛАТНО' : 'КРУТКА')
        : translate('ЗАВАНТАЖЕННЯ');

    const canSpin = accountReady && !actionLocked && (freeSpinDue || balance >= currentBet);
    spinBtn.disabled = !canSpin;
    restartBtn.disabled = !accountReady || actionLocked;
    megaSpinBtn.disabled = !accountReady || actionLocked || freeSpinDue || balance < 100;
    freeBonusBtn.disabled = !accountReady || actionLocked;
    promoSubmitBtn.disabled = accountActionInFlight || isSpinning
        || (Boolean(pendingAccountAction) && pendingAccountAction.type !== 'promo');
    mode1Btn.disabled = !accountReady || actionLocked;
    mode3Btn.disabled = !accountReady || actionLocked;
    betTrigger.setAttribute('aria-disabled', String(!accountReady || actionLocked));
    profileRetryBtn.hidden = accountMode !== 'error';
    actionRetryBtn.hidden = !pendingAccountAction || accountActionInFlight;

    if (actionLocked || accountMode === 'restoring' || accountMode === 'loading') {
        setAuthFormsDisabled(true);
    } else if (accountMode === 'guest' || accountMode === 'authenticated') {
        setAuthFormsDisabled(false);
    } else {
        setAuthFormsDisabled(true);
        logoutBtn.disabled = !accountCoordinator?.getSession();
    }
    logoutBtn.disabled = actionLocked || (accountMode !== 'authenticated' && !(accountMode === 'error' && accountCoordinator?.getSession()));
}

// Меню ставок
function renderBetsModal() {
    betsGrid.innerHTML = '';
    BET_VALUES.forEach(val => {
        const btn = document.createElement('button');
        btn.className = `bet-option ${val === currentBet ? 'selected' : ''}`;
        btn.textContent = formatMoney(val);
        btn.onclick = () => {
            currentBet = val;
            betModal.classList.remove('open');
            renderBetsModal();
            updateUI(0);
        };
        betsGrid.appendChild(btn);
    });
}

// Перемикання 1 / 3 рядів
function setRowsMode(rows) {
    if (isSpinning || activeMode === rows) return;
    activeMode = rows;
    mode1Btn.classList.toggle('active', rows === 1);
    mode3Btn.classList.toggle('active', rows === 3);
    reelsFrame.classList.toggle('one-row-mode', rows === 1);
    winOverlay.innerHTML = '';
    setTimeout(renderStaticReels, 20);
}

// Основна механіка обертання барабанів
function spin(useMaxBet = false) {
    if (isSpinning || accountActionInFlight || pendingAccountAction) return;
    if (accountMode === 'authenticated') {
        startAccountSpin(useMaxBet);
        return;
    }
    if (accountMode !== 'guest') return;
    initAudio();

    const isFreeSpin = MegaKrutkaGameLogic.isFreeSpinDue(paidSpinsInCycle);
    if (useMaxBet && isFreeSpin) return;

    if (useMaxBet) {
        const affordable = [...BET_VALUES].reverse().find(b => b <= balance);
        if (!affordable) return;
        currentBet = affordable;
        renderBetsModal();
    }

    if (!isFreeSpin && balance < currentBet) return;

    isSpinning = true;
    winOverlay.innerHTML = '';
    if (!isFreeSpin) {
        balance -= currentBet;
        completedSpinCount++;
        paidSpinsInCycle = MegaKrutkaGameLogic.advancePaidSpinCount(paidSpinsInCycle, false);
        saveBalance();
        saveSpinCount();
        savePaidSpinCount();
    }
    updateUI(0);

    const freeSpinPrize = isFreeSpin ? MegaKrutkaGameLogic.getFreeSpinPrize(Math.random) : 0;
    const freeSpinSymbol = FREE_SPIN_SYMBOLS[freeSpinPrize];
    const nextGrid = MegaKrutkaGameLogic.createSpinGrid({
        lucky: !isFreeSpin && MegaKrutkaGameLogic.isLuckySpin(completedSpinCount - 1),
        activeMode,
        roll: Math.random,
        randomSymbol: getRandomSymbolId,
        forcedSymbol: isFreeSpin ? freeSpinSymbol : null
    });

    animateSpinGrid(nextGrid, () => {
        if (isFreeSpin) {
            paidSpinsInCycle = MegaKrutkaGameLogic.advancePaidSpinCount(paidSpinsInCycle, true);
            balance += freeSpinPrize;
            saveBalance();
            savePaidSpinCount();
            playWinSound(freeSpinPrize === 50000);
            highlightWinningRows([1]);
            updateUI(freeSpinPrize);
        } else {
            evaluateWin();
        }
    });
}

function animateSpinGrid(nextGrid, onComplete) {
    const windowHeight = document.getElementById('reel-0').clientHeight;
    const cellHeight = windowHeight / DISPLAY_ROWS;
    const extraItemsPerReel = [18, 24, 30];
    const tickInterval = setInterval(playHighSpinTick, 55);
    let stoppedCount = 0;

    for (let col = 0; col < 3; col++) {
        const strip = document.getElementById(`strip-${col}`);
        const sequence = [];
        for (let row = 0; row < DISPLAY_ROWS; row++) sequence.push(currentGrid[col][row]);
        for (let i = 0; i < extraItemsPerReel[col]; i++) sequence.push(getRandomSymbolId());
        for (let row = 0; row < DISPLAY_ROWS; row++) sequence.push(nextGrid[col][row]);

        strip.style.transition = 'none';
        strip.style.transform = 'translateY(0px)';
        strip.innerHTML = '';
        sequence.forEach(symId => strip.appendChild(createSymbolElement(symId, cellHeight)));

        const targetY = -((sequence.length - DISPLAY_ROWS) * cellHeight);
        const duration = 1.1 + col * 0.35;
        requestAnimationFrame(() => requestAnimationFrame(() => {
            strip.style.transition = `transform ${duration}s cubic-bezier(0.15, 0.88, 0.25, 1.02)`;
            strip.style.transform = `translateY(${targetY}px)`;
        }));

        setTimeout(() => {
            playReelStopSound();
            stoppedCount++;
            if (stoppedCount === 3) {
                clearInterval(tickInterval);
                currentGrid = nextGrid;
                isSpinning = false;
                renderStaticReels();
                onComplete();
            }
        }, duration * 1000);
    }
}
const MAX_ACCOUNT_BALANCE = 9007199254740991;

function setAuthStatus(message) {
    currentAuthStatusMessage = message;
    authStatus.textContent = translate(message);
}

function setPromoStatus(message) {
    currentPromoStatusMessage = message;
    promoStatus.textContent = translate(message);
}

function promoErrorMessage(error) {
    const message = String(error?.message || error?.error_description || error || '').toLowerCase();
    if (message.includes('invalid_promo_code')) return 'PROMO_INVALID';
    if (message.includes('promo_already_redeemed')) return 'PROMO_ALREADY_USED';
    return window.MegaKrutkaSupabase.getSupabaseErrorMessage(error);
}

function clearAuthError() {
    currentAuthErrorMessage = null;
    authError.textContent = '';
    authError.hidden = true;
}

function showAuthError(errorOrMessage, reopen = true) {
    const message = typeof errorOrMessage === 'string'
        ? errorOrMessage
        : window.MegaKrutkaSupabase.getSupabaseErrorMessage(errorOrMessage);
    currentAuthErrorMessage = message;
    authError.textContent = translate(message);
    authError.hidden = false;
    if (reopen) openAuthPanel();
}

function setAuthFormsDisabled(disabled) {
    authPanel.querySelectorAll('input, form button, #logout-btn, #resend-confirmation-btn').forEach(element => {
        element.disabled = disabled;
    });
}

function openAuthPanel() {
    authPanel.hidden = false;
    const focusTarget = pendingAccountAction
        ? actionRetryBtn
        : (accountMode === 'authenticated' ? logoutBtn : authPanel.querySelector('input:not(:disabled)'));
    (focusTarget || authCloseBtn).focus();
}

function closeAuthPanel() {
    authPanel.hidden = true;
    authOpenBtn.focus();
}

function applyAccountProfile(profile) {
    const nextBalance = Number(profile?.balance);
    if (!Number.isSafeInteger(nextBalance) || nextBalance < 0 || nextBalance > MAX_ACCOUNT_BALANCE) {
        throw new Error('balance_out_of_supported_range');
    }
    balance = nextBalance;
    completedSpinCount = MegaKrutkaGameLogic.parseSpinCount(profile.completed_spin_count);
    paidSpinsInCycle = MegaKrutkaGameLogic.parsePaidSpinCount(profile.paid_spins_in_cycle);
    accountProfile = { ...accountProfile, ...profile, balance: String(nextBalance) };
    const username = String(accountProfile.username || 'Гравець');
    authOpenBtn.textContent = username;
    profileSummary.textContent = translate('PROFILE_SUMMARY', {
        username,
        level: accountProfile.level ?? 1,
        balance: formatMoney(balance)
    });
    authGuest.hidden = true;
    authAccount.hidden = false;
    resendConfirmationBtn.hidden = true;
    profileRetryBtn.hidden = true;
    accountMode = 'authenticated';
    updateUI(0);
}

function applyAccountMutation(result) {
    applyAccountProfile({ ...(accountProfile || {}), ...result });
}

function enterGuestMode(message = 'Грайте як гість або увійдіть, щоб зберігати прогрес.') {
    accountMode = 'guest';
    accountProfile = null;
    pendingAccountAction = null;
    authOpenBtn.textContent = translate('Акаунт');
    authGuest.hidden = false;
    authAccount.hidden = true;
    profileRetryBtn.hidden = true;
    actionRetryBtn.hidden = true;
    clearAuthError();
    setAuthStatus(message);
    loadGuestProgress();
    updateUI(0);
}

function hasSupportedSpinResult(result) {
    const validSymbols = new Set(SYMBOLS.map(symbol => symbol.id));
    return Array.isArray(result?.grid)
        && result.grid.length === 3
        && result.grid.every(column => Array.isArray(column) && column.length === DISPLAY_ROWS && column.every(id => validSymbols.has(id)))
        && Array.isArray(result.winning_rows)
        && result.winning_rows.every(row => Number.isInteger(row) && row >= 0 && row < DISPLAY_ROWS);
}

function createRequestId() {
    if (!window.crypto || typeof window.crypto.randomUUID !== 'function') {
        throw new Error('request_id_unavailable');
    }
    return window.crypto.randomUUID();
}

function isAmbiguousNetworkError(error) {
    const message = String(error?.message || error || '').toLowerCase();
    return message.includes('failed to fetch') || message.includes('network') || message.includes('timeout') || message.includes('fetcherror');
}

function startAccountSpin(useMaxBet) {
    const freeSpinDue = MegaKrutkaGameLogic.isFreeSpinDue(paidSpinsInCycle);
    if (useMaxBet && freeSpinDue) return;
    if (useMaxBet) {
        const affordable = [...BET_VALUES].reverse().find(value => value <= balance);
        if (!affordable) return;
        currentBet = affordable;
        renderBetsModal();
    }
    if (!freeSpinDue && balance < currentBet) return;

    initAudio();
    try {
        pendingAccountAction = {
            type: 'spin',
            ownerId: accountProfile.id,
            requestId: createRequestId(),
            payload: { bet: currentBet, rows: activeMode }
        };
    } catch (error) {
        showAuthError(error);
        return;
    }
    isSpinning = true;
    winOverlay.innerHTML = '';
    updateUI(0);
    executePendingAccountAction();
}

async function executePendingAccountAction() {
    if (!pendingAccountAction || accountActionInFlight || !supabaseService) return;
    const action = pendingAccountAction;
    const runOwnedAction = window.MegaKrutkaSupabase?.runOwnedAccountAction;
    if (!runOwnedAction) return;

    accountActionInFlight = true;
    updateUI(0);
    try {
        const execution = await runOwnedAction(action, {
            mode: accountMode,
            profileId: accountProfile?.id,
            sessionId: accountCoordinator?.getSession()?.user?.id
        }, currentAction => {
            if (currentAction.type === 'spin') {
                return supabaseService.spin({
                    requestId: currentAction.requestId,
                    bet: currentAction.payload.bet,
                    rows: currentAction.payload.rows
                });
            }
            if (currentAction.type === 'reset') return supabaseService.reset({ requestId: currentAction.requestId });
            if (currentAction.type === 'bonus') return supabaseService.claimBonus({ requestId: currentAction.requestId });
            if (currentAction.type === 'promo') {
                return supabaseService.redeemPromo({
                    requestId: currentAction.requestId,
                    code: currentAction.payload.code
                });
            }
            throw new Error('unknown_account_action');
        });
        if (!execution.executed) {
            if (pendingAccountAction === action) pendingAccountAction = null;
            accountActionInFlight = false;
            isSpinning = false;
            if (action.type === 'promo') setPromoStatus('PROMO_ACCOUNT_CHANGED');
            else setAuthStatus('Акаунт змінився або ще завантажується. Попередню дію не повторено.');
            updateUI(0);
            return;
        }

        const result = execution.result;
        if (action.type === 'spin') {
            if (accountMode !== 'authenticated' || accountProfile?.id !== action.ownerId) {
                if (pendingAccountAction === action) pendingAccountAction = null;
                accountActionInFlight = false;
                isSpinning = false;
                updateUI(0);
                return;
            }
            if (!hasSupportedSpinResult(result)) {
                pendingAccountAction = null;
                accountActionInFlight = false;
                isSpinning = false;
                await accountCoordinator?.retry();
                throw new Error('invalid_spin_response');
            }
            pendingAccountAction = null;
            accountActionInFlight = false;
            animateSpinGrid(result.grid, () => {
                if (accountMode !== 'authenticated' || accountProfile?.id !== action.ownerId) {
                    isSpinning = false;
                    accountActionInFlight = false;
                    updateUI(0);
                    return;
                }
                applyAccountMutation(result);
                highlightWinningRows(result.winning_rows);
                if (Number(result.win) > 0) playWinSound(Boolean(result.jackpot));
                updateUI(Number(result.win));
            });
            return;
        }

        if (accountMode !== 'authenticated' || accountProfile?.id !== action.ownerId) {
            if (pendingAccountAction === action) pendingAccountAction = null;
            accountActionInFlight = false;
            if (action.type === 'promo') setPromoStatus('PROMO_ACCOUNT_CHANGED');
            updateUI(0);
            return;
        }
        pendingAccountAction = null;
        accountActionInFlight = false;
        applyAccountMutation(result);
        winOverlay.innerHTML = '';
        if (action.type === 'promo') {
            setPromoStatus('PROMO_SUCCESS');
            clearAuthError();
            updateUI(0);
            return;
        }
        setAuthStatus(action.type === 'reset' ? 'Баланс скинуто до 1000$.' : 'Бонус +100$ зараховано.');
        clearAuthError();
        updateUI(0);
    } catch (error) {
        if (accountMode !== 'authenticated' || accountProfile?.id !== action.ownerId) {
            if (pendingAccountAction === action) pendingAccountAction = null;
            accountActionInFlight = false;
            isSpinning = false;
            if (action.type === 'promo') setPromoStatus('PROMO_ACCOUNT_CHANGED');
            updateUI(0);
            return;
        }
        accountActionInFlight = false;
        isSpinning = false;
        if (!isAmbiguousNetworkError(error)) pendingAccountAction = null;
        if (action.type === 'promo') setPromoStatus(promoErrorMessage(error));
        else showAuthError(error);
        updateUI(0);
    }
}

function isEmailNotConfirmedError(error) {
    const message = String(error?.message || error?.error_description || error || '').toLowerCase();
    return message.includes('email not confirmed') || message.includes('email_not_confirmed');
}

function initializeAccountAuth() {
    if (accountInitializationPromise) return accountInitializationPromise;
    accountInitializationPromise = initializeAccountAuthOnce().finally(() => {
        accountInitializationPromise = null;
    });
    return accountInitializationPromise;
}

async function initializeAccountAuthOnce() {
    const supabaseApi = window.MegaKrutkaSupabase;
    if (!supabaseApi) {
        enterGuestMode('Сервіс акаунтів не завантажився. Поки граєш як гість.');
        return;
    }
    try {
        accountMode = 'restoring';
        updateUI(0);
        supabaseService = await supabaseApi.createSupabaseService();
        accountCoordinator = supabaseApi.createAuthCoordinator(supabaseService, {
            onLoading(stage) {
                accountMode = stage === 'session' ? 'restoring' : 'loading';
                const nextSessionId = accountCoordinator?.getSession()?.user?.id;
                if (stage === 'profile' && pendingAccountAction && pendingAccountAction.ownerId !== nextSessionId) {
                    pendingAccountAction = null;
                    setAuthStatus('Акаунт змінився. Незавершений попередній запит не буде повторено.');
                }
                authOpenBtn.textContent = translate('Завантаження…');
                authGuest.hidden = false;
                authAccount.hidden = true;
                setAuthFormsDisabled(true);
                clearAuthError();
                setAuthStatus(stage === 'session' ? 'Відновлюю сесію…' : 'Завантажую профіль…');
                updateUI(0);
            },
            onAuthenticated(profile) {
                setAuthFormsDisabled(false);
                clearAuthError();
                setAuthStatus('Прогрес зберігається в акаунті.');
                try {
                    applyAccountProfile(profile);
                } catch (error) {
                    accountMode = 'error';
                    showAuthError(error);
                    updateUI(0);
                }
            },
            onGuest() {
                setAuthFormsDisabled(false);
                enterGuestMode();
            },
            onError(error) {
                accountMode = 'error';
                authOpenBtn.textContent = translate('Повторити');
                const hasSession = Boolean(accountCoordinator?.getSession());
                authGuest.hidden = hasSession;
                authAccount.hidden = !hasSession;
                if (hasSession) profileSummary.textContent = translate('Не вдалося завантажити профіль.');
                setAuthFormsDisabled(true);
                if (hasSession) logoutBtn.disabled = false;
                showAuthError(error, false);
                updateUI(0);
            }
        });
        await accountCoordinator.start();
    } catch (error) {
        // If the CDN itself is unavailable there is no session to restore; guest play remains local.
        enterGuestMode('Сервіс акаунтів недоступний. Прогрес гостя зберігається окремо.');
        showAuthError(error, false);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    setAuthStatus(currentAuthStatusMessage);
    updateUI(0);
});

document.addEventListener('mega-krutka-language-change', () => {
    setAuthStatus(currentAuthStatusMessage);
    if (currentPromoStatusMessage) promoStatus.textContent = translate(currentPromoStatusMessage);
    if (currentAuthErrorMessage !== null) {
        authError.textContent = translate(currentAuthErrorMessage);
    }
    if (accountMode === 'authenticated' && accountProfile) {
        profileSummary.textContent = translate('PROFILE_SUMMARY', {
            username: String(accountProfile.username || 'Гравець'),
            level: accountProfile.level ?? 1,
            balance: formatMoney(balance)
        });
    }
    if (accountMode === 'error' && accountCoordinator?.getSession()) {
        profileSummary.textContent = translate('Не вдалося завантажити профіль.');
    }
    updateUI(0);
    if (!isSpinning) renderStaticReels();
});

registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!supabaseService) {
        showAuthError('Сервіс акаунтів недоступний. Гостьова гра працює, спробуй пізніше.', false);
        return;
    }
    if (accountActionInFlight || isSpinning) return;
    const input = Object.fromEntries(new FormData(registerForm));
    const validationError = window.MegaKrutkaSupabase.validateRegistration(input);
    if (validationError) {
        showAuthError(validationError, false);
        return;
    }
    accountActionInFlight = true;
    setAuthFormsDisabled(true);
    clearAuthError();
    setAuthStatus('Створюю акаунт…');
    updateUI(0);
    try {
        const result = await supabaseService.signUp(input);
        const email = String(input.email).trim();
        registerForm.reset();
        loginForm.elements.email.value = email;
        loginForm.elements.password.value = '';
        if (!result?.session) {
            resendConfirmationBtn.hidden = false;
            setAuthStatus('Перевір пошту й підтверди адресу, щоб завершити реєстрацію.');
        } else {
            setAuthStatus('Акаунт створено. Завантажую профіль…');
            await accountCoordinator.start();
        }
    } catch (error) {
        showAuthError(error, false);
    } finally {
        accountActionInFlight = false;
        updateUI(0);
    }
});

loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!supabaseService) {
        showAuthError('Сервіс акаунтів недоступний. Гостьова гра працює, спробуй пізніше.', false);
        return;
    }
    if (accountActionInFlight || isSpinning) return;
    const input = Object.fromEntries(new FormData(loginForm));
    const validationError = window.MegaKrutkaSupabase.validateLogin(input);
    if (validationError) {
        showAuthError(validationError, false);
        return;
    }
    accountActionInFlight = true;
    setAuthFormsDisabled(true);
    clearAuthError();
    setAuthStatus('Входжу…');
    updateUI(0);
    try {
        await supabaseService.signIn(input);
        loginForm.reset();
        resendConfirmationBtn.hidden = true;
        await accountCoordinator.start();
    } catch (error) {
        if (isEmailNotConfirmedError(error)) {
            loginForm.elements.email.value = String(input.email).trim();
            loginForm.elements.password.value = '';
            resendConfirmationBtn.hidden = false;
        }
        showAuthError(error, false);
    } finally {
        accountActionInFlight = false;
        updateUI(0);
    }
});

resendConfirmationBtn.addEventListener('click', async () => {
    if (!supabaseService || accountActionInFlight || isSpinning) return;
    const email = String(loginForm.elements.email.value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showAuthError('Перевір адресу електронної пошти.', false);
        loginForm.elements.email.focus();
        return;
    }
    accountActionInFlight = true;
    resendConfirmationBtn.disabled = true;
    clearAuthError();
    setAuthStatus('AUTH_RESENDING');
    updateUI(0);
    try {
        await supabaseService.resendSignupConfirmation({ email });
        setAuthStatus('AUTH_RESEND_ACCEPTED');
    } catch (error) {
        showAuthError(error, false);
    } finally {
        accountActionInFlight = false;
        resendConfirmationBtn.disabled = false;
        updateUI(0);
    }
});

logoutBtn.addEventListener('click', async () => {
    if (!supabaseService || accountActionInFlight || isSpinning) return;
    accountActionInFlight = true;
    setAuthFormsDisabled(true);
    setAuthStatus('Виходжу з акаунта…');
    updateUI(0);
    try {
        await supabaseService.signOut();
        await accountCoordinator.start();
    } catch (error) {
        showAuthError(error, false);
    } finally {
        accountActionInFlight = false;
        updateUI(0);
    }
});

profileRetryBtn.addEventListener('click', async () => {
    if (!accountCoordinator) {
        await initializeAccountAuth();
        return;
    }
    profileRetryBtn.disabled = true;
    clearAuthError();
    try {
        await accountCoordinator.retry();
    } finally {
        profileRetryBtn.disabled = false;
    }
});

function openPromoModal() {
    promoModal.classList.add('open');
    promoModal.setAttribute('aria-hidden', 'false');
    if (accountMode === 'authenticated') {
        setPromoStatus(pendingAccountAction?.type === 'promo' ? 'PROMO_RETRY_SAME' : '');
    } else if (accountMode === 'guest' || accountMode === 'error') {
        setPromoStatus('PROMO_GUEST');
    } else {
        setPromoStatus('PROMO_WAIT');
    }
    promoCodeInput.focus();
}

function closePromoModal() {
    promoModal.classList.remove('open');
    promoModal.setAttribute('aria-hidden', 'true');
    promoOpenBtn.focus();
}

promoOpenBtn.addEventListener('click', openPromoModal);
promoCloseBtn.addEventListener('click', closePromoModal);
promoModal.addEventListener('click', event => {
    if (event.target === promoModal) closePromoModal();
});

promoForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (accountActionInFlight || isSpinning) return;
    const code = String(promoCodeInput.value || '').trim().toUpperCase();
    if (!code) {
        setPromoStatus('PROMO_EMPTY');
        promoCodeInput.focus();
        return;
    }
    if (accountMode !== 'authenticated' || !accountProfile?.id) {
        setPromoStatus(accountMode === 'restoring' || accountMode === 'loading' ? 'PROMO_WAIT' : 'PROMO_GUEST');
        return;
    }
    if (code !== 'КРУТКА777') {
        setPromoStatus('PROMO_INVALID');
        return;
    }
    if (pendingAccountAction) {
        const samePendingPromo = pendingAccountAction.type === 'promo'
            && pendingAccountAction.ownerId === accountProfile.id
            && pendingAccountAction.payload?.code === code;
        if (!samePendingPromo) {
            setPromoStatus('PROMO_OTHER_ACTION_PENDING');
            return;
        }
        setPromoStatus('PROMO_PENDING');
        await executePendingAccountAction();
        return;
    }
    try {
        pendingAccountAction = {
            type: 'promo',
            ownerId: accountProfile.id,
            requestId: createRequestId(),
            payload: { code }
        };
        setPromoStatus('PROMO_PENDING');
        updateUI(0);
        await executePendingAccountAction();
    } catch (error) {
        pendingAccountAction = null;
        setPromoStatus(promoErrorMessage(error));
        updateUI(0);
    }
});

actionRetryBtn.addEventListener('click', executePendingAccountAction);
authOpenBtn.addEventListener('click', () => {
    openAuthPanel();
    if (!supabaseService && accountMode === 'guest') initializeAccountAuth();
});
authCloseBtn.addEventListener('click', closeAuthPanel);
authPanel.addEventListener('click', event => {
    if (event.target === authPanel) closeAuthPanel();
});

document.addEventListener('keydown', event => {
    if (!authPanel.hidden && event.key === 'Tab') {
        const focusable = [...authPanel.querySelectorAll('button:not(:disabled), input:not(:disabled)')]
            .filter(element => !element.closest('[hidden]') && element.offsetParent !== null);
        if (focusable.length) {
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
        return;
    }
    if (promoModal.classList.contains('open') && event.key === 'Tab') {
        const focusable = [...promoModal.querySelectorAll('button:not(:disabled), input:not(:disabled)')]
            .filter(element => element.offsetParent !== null);
        if (focusable.length) {
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
        return;
    }
    if (event.key !== 'Escape') return;
    if (!authPanel.hidden) closeAuthPanel();
    else if (promoModal.classList.contains('open')) closePromoModal();
    else if (betModal.classList.contains('open')) closeBetModal();
});

// Підрахунок виграшу
function evaluateWin() {
    let totalWin = 0;
    let has777Jackpot = false;
    const winningRows = [];
    const rowsToCheck = activeMode === 1 ? [1] : [0, 1, 2];
    const rowModeFactor = activeMode === 1 ? 1.2 : 0.75;

    for (const row of rowsToCheck) {
        const s0 = currentGrid[0][row];
        const s1 = currentGrid[1][row];
        const s2 = currentGrid[2][row];
        if (s0 === s1 && s1 === s2) {
            const symObj = getSymbolObj(s0);
            totalWin += Math.floor(currentBet * symObj.mult * rowModeFactor);
            winningRows.push(row);
            if (s0 === '777') has777Jackpot = true;
        }
    }
    if (winningRows.length > 1) {
        totalWin = Math.floor(totalWin * (winningRows.length === 3 ? 2.5 : 1.5));
    }
    if (totalWin > 0) {
        balance += totalWin;
        saveBalance();
        playWinSound(has777Jackpot);
        highlightWinningRows(winningRows);
    }
    updateUI(totalWin);
}
function highlightWinningRows(rows) {
    winOverlay.innerHTML = '';
    const rowHeightPct = 100 / DISPLAY_ROWS;
    rows.forEach(rowIdx => {
        const line = document.createElement('div');
        line.className = 'win-line-highlight';
        line.style.top = `${rowIdx * rowHeightPct}%`;
        line.style.height = `${rowHeightPct}%`;
        winOverlay.appendChild(line);
    });
}
// Події
function restartGame() {
    if (isSpinning || accountActionInFlight || pendingAccountAction) return;
    if (!window.confirm(translate('Скинути баланс до 1000$ і почати заново?'))) return;

    if (accountMode === 'authenticated') {
        try {
            pendingAccountAction = { type: 'reset', ownerId: accountProfile.id, requestId: createRequestId(), payload: {} };
            updateUI(0);
            executePendingAccountAction();
        } catch (error) {
            showAuthError(error);
        }
        return;
    }
    if (accountMode !== 'guest') return;

    balance = 1000;
    completedSpinCount = 0;
    paidSpinsInCycle = 0;
    saveBalance();
    saveSpinCount();
    savePaidSpinCount();
    winOverlay.innerHTML = '';
    updateUI(0);
}

restartBtn.addEventListener('click', restartGame);
spinBtn.addEventListener('click', () => spin(false));
megaSpinBtn.addEventListener('click', () => spin(true));
freeBonusBtn.addEventListener('click', () => {
    if (isSpinning || accountActionInFlight || pendingAccountAction || balance >= 100) return;
    if (accountMode === 'authenticated') {
        try {
            pendingAccountAction = { type: 'bonus', ownerId: accountProfile.id, requestId: createRequestId(), payload: {} };
            updateUI(0);
            executePendingAccountAction();
        } catch (error) {
            showAuthError(error);
        }
        return;
    }
    if (accountMode !== 'guest') return;
    balance += 100;
    saveBalance();
    updateUI(0);
});
function openBetModal() {
    if (isSpinning || accountActionInFlight || pendingAccountAction || (accountMode !== 'guest' && accountMode !== 'authenticated')) return;
    renderBetsModal();
    betModal.classList.add('open');
    closeModalBtn.focus();
}

betTrigger.addEventListener('click', openBetModal);
betTrigger.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openBetModal();
    }
});
function closeBetModal() {
    betModal.classList.remove('open');
    betTrigger.focus();
}

closeModalBtn.addEventListener('click', closeBetModal);
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && betModal.classList.contains('open')) closeBetModal();
});
betModal.addEventListener('click', (e) => {
    if (e.target === betModal) betModal.classList.remove('open');
});
mode1Btn.addEventListener('click', () => setRowsMode(1));
mode3Btn.addEventListener('click', () => setRowsMode(3));
window.addEventListener('resize', () => {
    if (!isSpinning) renderStaticReels();
});
// Старт гри
initBulbs();
renderBetsModal();
updateUI(0);
initializeAccountAuth();
setTimeout(renderStaticReels, 30);