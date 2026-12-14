(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        root.MegaKrutkaGameLogic = api;
    }
})(globalThis, function () {
    function createSpinGrid({ lucky, activeMode, roll, randomSymbol, forcedSymbol }) {
        const grid = Array.from({ length: 3 }, () =>
            Array.from({ length: 3 }, () => randomSymbol())
        );

        const winningSymbol = forcedSymbol || (lucky && roll() < 0.8 ? randomSymbol() : null);
        if (winningSymbol) {
            grid[0][1] = winningSymbol;
            grid[1][1] = winningSymbol;
            grid[2][1] = winningSymbol;
        }

        return grid;
    }

    function parseSpinCount(value) {
        const count = Number(value);
        return Number.isInteger(count) && count >= 0 ? count : 0;
    }

    function isLuckySpin(completedSpinCount) {
        return completedSpinCount < 3;
    }

    function parsePaidSpinCount(value) {
        const count = Number(value);
        if (!Number.isInteger(count) || count < 0) return 0;
        return Math.min(count, 9);
    }

    function isFreeSpinDue(paidSpinsInCycle) {
        return paidSpinsInCycle >= 9;
    }

    function advancePaidSpinCount(paidSpinsInCycle, isFreeSpin) {
        return isFreeSpin ? 0 : Math.min(paidSpinsInCycle + 1, 9);
    }

    function getFreeSpinPrize(roll) {
        const result = roll();
        if (result < 0.5) return 10000;
        if (result < 0.75) return 15000;
        if (result < 0.95) return 20000;
        return 50000;
    }

    return {
        createSpinGrid,
        parseSpinCount,
        isLuckySpin,
        parsePaidSpinCount,
        isFreeSpinDue,
        advancePaidSpinCount,
        getFreeSpinPrize
    };
});
