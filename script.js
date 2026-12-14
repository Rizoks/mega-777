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

// Елементи DOM
const balanceDisplay = document.getElementById('balance-display');
const betDisplay = document.getElementById('bet-display');
const winDisplay = document.getElementById('win-display');
const spinBtn = document.getElementById('spin-btn');
const restartBtn = document.getElementById('restart-btn');
const megaSpinBtn = document.getElementById('mega-spin-btn');
const freeBonusBtn = document.getElementById('free-bonus-btn');
const reelsFrame = document.getElementById('reels-frame');
const winOverlay = document.getElementById('win-overlay');
const betTrigger = document.getElementById('bet-trigger');
const betModal = document.getElementById('bet-modal');
const closeModalBtn = document.getElementById('close-modal');
const betsGrid = document.getElementById('bets-grid');
const mode1Btn = document.getElementById('mode-1');
const mode3Btn = document.getElementById('mode-3');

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

function saveBalance() {
    localStorage.setItem(STORAGE_KEY, String(balance));
}

function loadSpinCount() {
    return MegaKrutkaGameLogic.parseSpinCount(localStorage.getItem(SPIN_COUNT_STORAGE_KEY));
}

function saveSpinCount() {
    localStorage.setItem(SPIN_COUNT_STORAGE_KEY, String(completedSpinCount));
}

function loadPaidSpinCount() {
    return MegaKrutkaGameLogic.parsePaidSpinCount(localStorage.getItem(PAID_SPIN_COUNT_STORAGE_KEY));
}

function savePaidSpinCount() {
    localStorage.setItem(PAID_SPIN_COUNT_STORAGE_KEY, String(paidSpinsInCycle));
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
        image.alt = sym.label;
        image.draggable = false;
        badge.appendChild(image);
    } else {
        badge.textContent = sym.label;
    }

    cell.appendChild(badge);
    return cell;
}

// Оновлення UI
function updateUI(lastWin = 0) {
    balanceDisplay.textContent = formatMoney(balance);
    betDisplay.textContent = formatMoney(currentBet);
    winDisplay.textContent = formatMoney(lastWin);

    freeBonusBtn.style.display = balance < 100 ? 'block' : 'none';

    const freeSpinDue = MegaKrutkaGameLogic.isFreeSpinDue(paidSpinsInCycle);
    spinBtn.textContent = freeSpinDue ? 'БЕЗПЛАТНО' : 'КРУТКА';

    const canSpin = !isSpinning && (freeSpinDue || balance >= currentBet);
    spinBtn.disabled = !canSpin;
    restartBtn.disabled = isSpinning;
    megaSpinBtn.disabled = isSpinning || freeSpinDue || balance < 100;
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
    if (isSpinning) return;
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

    const windowHeight = document.getElementById('reel-0').clientHeight;
    const cellHeight = windowHeight / DISPLAY_ROWS;
    const extraItemsPerReel = [18, 24, 30];

    // Запускаємо високочастотний звук прокрутки
    const tickInterval = setInterval(playHighSpinTick, 55);

    let stoppedCount = 0;

    for (let col = 0; col < 3; col++) {
        const strip = document.getElementById(`strip-${col}`);
        const totalFake = extraItemsPerReel[col];
        const sequence = [];

        // Поточні видимі символи зверху
        for (let r = 0; r < DISPLAY_ROWS; r++) {
            sequence.push(currentGrid[col][r]);
        }
        // Проміжні символи прокрутки
        for (let i = 0; i < totalFake; i++) {
            sequence.push(getRandomSymbolId());
        }
        // Фінальні символи внизу
        for (let r = 0; r < DISPLAY_ROWS; r++) {
            sequence.push(nextGrid[col][r]);
        }

        strip.style.transition = 'none';
        strip.style.transform = 'translateY(0px)';
        strip.innerHTML = '';
        sequence.forEach(symId => {
            strip.appendChild(createSymbolElement(symId, cellHeight));
        });

        const targetY = -((sequence.length - DISPLAY_ROWS) * cellHeight);
        const duration = 1.1 + col * 0.35;

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                strip.style.transition = `transform ${duration}s cubic-bezier(0.15, 0.88, 0.25, 1.02)`;
                strip.style.transform = `translateY(${targetY}px)`;
            });
        });

        setTimeout(() => {
            playReelStopSound();
            stoppedCount++;
            if (stoppedCount === 3) {
                clearInterval(tickInterval);
                currentGrid = nextGrid;
                if (isFreeSpin) {
                    paidSpinsInCycle = MegaKrutkaGameLogic.advancePaidSpinCount(paidSpinsInCycle, true);
                    balance += freeSpinPrize;
                    saveBalance();
                    savePaidSpinCount();
                    playWinSound(freeSpinPrize === 50000);
                }
                isSpinning = false;
                renderStaticReels();
                if (isFreeSpin) {
                    highlightWinningRows([1]);
                    updateUI(freeSpinPrize);
                } else {
                    evaluateWin();
                }
            }
        }, duration * 1000);
    }
}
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
    if (isSpinning) return;
    if (!window.confirm('Скинути баланс до 1000$ і почати заново?')) return;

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
    if (balance < 100 && !isSpinning) {
        balance += 100;
        saveBalance();
        updateUI(0);
    }
});
function openBetModal() {
    if (isSpinning) return;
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
setTimeout(renderStaticReels, 30);