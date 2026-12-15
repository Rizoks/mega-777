const test = require('node:test');
const assert = require('node:assert/strict');
const {
    createSupabaseService,
    runOwnedAccountAction
} = require('./supabase-client.js');

function makeRpcService(responses) {
    const calls = [];
    const client = {
        auth: {},
        async rpc(name, args) {
            calls.push([name, args]);
            const response = responses.shift();
            if (response instanceof Error) return { data: null, error: response };
            return { data: response, error: null };
        }
    };
    return createSupabaseService({
        projectUrl: 'https://example.supabase.co',
        publishableKey: 'public-test-key',
        importSdk: async () => ({ createClient: () => client })
    }).then(service => ({ service, calls }));
}

test('a pending player A spin is rejected before RPC when player B is now signed in', async () => {
    const { service, calls } = await makeRpcService([{ balance: '9999' }]);
    const pending = { type: 'spin', ownerId: 'player-a', requestId: 'request-a', payload: { bet: 100, rows: 3 } };
    const result = await runOwnedAccountAction(pending, {
        mode: 'authenticated', profileId: 'player-b', sessionId: 'player-b'
    }, action => service.spin({ requestId: action.requestId, bet: action.payload.bet, rows: action.payload.rows }));

    assert.deepEqual(result, { executed: false });
    assert.deepEqual(calls, []);
});

test('a same-owner account spin sends only allowed inputs and consumes the authoritative response', async () => {
    const serverResponse = {
        grid: [['cherry', 'cherry', 'cherry'], ['wine', 'wine', 'wine'], ['bar', 'bar', 'bar']],
        win: '275',
        winning_rows: [1],
        jackpot: false,
        is_free_spin: false,
        balance: '1175',
        completed_spin_count: 2,
        paid_spins_in_cycle: 2
    };
    const { service, calls } = await makeRpcService([serverResponse]);
    const pending = { type: 'spin', ownerId: 'player-a', requestId: 'request-a', payload: { bet: 100, rows: 3 } };
    const result = await runOwnedAccountAction(pending, {
        mode: 'authenticated', profileId: 'player-a', sessionId: 'player-a'
    }, action => service.spin({ requestId: action.requestId, bet: action.payload.bet, rows: action.payload.rows }));

    assert.equal(result.executed, true);
    assert.deepEqual(result.result, serverResponse);
    assert.deepEqual(calls, [[
        'spin_slot', { p_request_id: 'request-a', p_bet: 100, p_rows: 3 }
    ]]);
});

test('a timed-out spin retry reuses the same request ID and wager', async () => {
    const response = { balance: '900', win: '0' };
    const { service, calls } = await makeRpcService([new Error('Failed to fetch'), response]);
    const pending = { type: 'spin', ownerId: 'player-a', requestId: 'same-request', payload: { bet: 100, rows: 1 } };
    const identity = { mode: 'authenticated', profileId: 'player-a', sessionId: 'player-a' };
    const perform = action => service.spin({ requestId: action.requestId, bet: action.payload.bet, rows: action.payload.rows });

    await assert.rejects(runOwnedAccountAction(pending, identity, perform), /Failed to fetch/);
    const retry = await runOwnedAccountAction(pending, identity, perform);

    assert.deepEqual(retry, { executed: true, result: response });
    assert.deepEqual(calls, [
        ['spin_slot', { p_request_id: 'same-request', p_bet: 100, p_rows: 1 }],
        ['spin_slot', { p_request_id: 'same-request', p_bet: 100, p_rows: 1 }]
    ]);
});
