const test = require('node:test');
const assert = require('node:assert/strict');
const {
    createSpinGrid,
    parseSpinCount,
    isLuckySpin,
    parsePaidSpinCount,
    isFreeSpinDue,
    advancePaidSpinCount,
    getFreeSpinPrize
} = require('./game-logic.js');

function sequence(values) {
    let index = 0;
    return () => values[index++ % values.length];
}

test('lucky roll below 0.8 creates a matching center row', () => {
    const grid = createSpinGrid({
        lucky: true,
        activeMode: 3,
        roll: () => 0.79,
        randomSymbol: sequence(['cherry', 'bitcoin', 'wine', 'bar'])
    });

    assert.equal(grid[0][1], grid[1][1]);
    assert.equal(grid[1][1], grid[2][1]);
});

test('lucky roll at 0.8 uses an ordinary random grid', () => {
    const symbols = ['cherry', 'bitcoin', 'wine', 'bar', '777', 'dollar', 'wine', 'cherry', 'bar'];
    const grid = createSpinGrid({
        lucky: true,
        activeMode: 3,
        roll: () => 0.8,
        randomSymbol: sequence(symbols)
    });

    assert.deepEqual(grid, [symbols.slice(0, 3), symbols.slice(3, 6), symbols.slice(6, 9)]);
});

test('ordinary spin uses random symbols without rolling the lucky chance', () => {
    const symbols = ['cherry', 'bitcoin', 'wine', 'bar', '777', 'dollar', 'wine', 'cherry', 'bar'];
    const grid = createSpinGrid({
        lucky: false,
        activeMode: 1,
        roll: () => assert.fail('ordinary spins must not roll the lucky chance'),
        randomSymbol: sequence(symbols)
    });

    assert.deepEqual(grid, [symbols.slice(0, 3), symbols.slice(3, 6), symbols.slice(6, 9)]);
});

test('spin count loads valid non-negative integers and resets malformed values to zero', () => {
    assert.equal(parseSpinCount('2'), 2);
    assert.equal(parseSpinCount(null), 0);
    assert.equal(parseSpinCount('not-a-number'), 0);
    assert.equal(parseSpinCount('-1'), 0);
    assert.equal(parseSpinCount('1.5'), 0);
});

test('only the first three spin counts are lucky', () => {
    assert.equal(isLuckySpin(0), true);
    assert.equal(isLuckySpin(1), true);
    assert.equal(isLuckySpin(2), true);
    assert.equal(isLuckySpin(3), false);
});

test('spin result is always three columns with three rows', () => {
    const grid = createSpinGrid({
        lucky: true,
        activeMode: 1,
        roll: () => 0,
        randomSymbol: () => 'cherry'
    });

    assert.equal(grid.length, 3);
    assert.ok(grid.every(column => column.length === 3));
});

test('the tenth spin is free after nine paid spins and resets the cycle', () => {
    assert.equal(isFreeSpinDue(8), false);
    assert.equal(isFreeSpinDue(9), true);
    assert.equal(advancePaidSpinCount(8, false), 9);
    assert.equal(advancePaidSpinCount(9, true), 0);
});

test('paid-spin cycle count loads only values from zero to nine', () => {
    assert.equal(parsePaidSpinCount('9'), 9);
    assert.equal(parsePaidSpinCount('12'), 9);
    assert.equal(parsePaidSpinCount(null), 0);
    assert.equal(parsePaidSpinCount('bad'), 0);
    assert.equal(parsePaidSpinCount('-1'), 0);
});

test('free-spin prize distribution follows the requested boundaries', () => {
    assert.equal(getFreeSpinPrize(() => 0.4999), 10000);
    assert.equal(getFreeSpinPrize(() => 0.5), 15000);
    assert.equal(getFreeSpinPrize(() => 0.75), 20000);
    assert.equal(getFreeSpinPrize(() => 0.95), 50000);
});

test('free-spin prize symbol creates a visible matching center line', () => {
    const grid = createSpinGrid({
        lucky: false,
        forcedSymbol: '777',
        roll: () => assert.fail('forced prize symbols must not roll normal luck'),
        randomSymbol: () => 'cherry'
    });

    assert.equal(grid[0][1], '777');
    assert.equal(grid[1][1], '777');
    assert.equal(grid[2][1], '777');
});
