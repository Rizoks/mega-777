const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const clientPath = path.join(__dirname, 'supabase-client.js');
const api = fs.existsSync(clientPath) ? require(clientPath) : null;

function requireApi() {
    assert.ok(api, 'Supabase client adapter must be implemented');
    return api;
}

function fakeSdkHarness(overrides = {}) {
    const calls = [];
    const client = {
        auth: {
            signUp: async (payload) => { calls.push(['signUp', payload]); return { data: { user: { id: 'user-1' }, session: null }, error: null }; },
            signInWithPassword: async (payload) => { calls.push(['signInWithPassword', payload]); return { data: { user: { id: 'user-1' }, session: { access_token: 'test-token' } }, error: null }; },
            signOut: async () => { calls.push(['signOut']); return { error: null }; },
            getSession: async () => ({ data: { session: null }, error: null }),
            onAuthStateChange: (callback) => ({ data: { subscription: { unsubscribe() { calls.push(['unsubscribe']); } } } })
        },
        rpc: async (name, args) => {
            calls.push(['rpc', name, args]);
            return { data: overrides.rpcData ?? { ok: true }, error: overrides.rpcError ?? null };
        }
    };
    let clientConfig;
    const importSdk = async (url) => {
        calls.push(['importSdk', url]);
        return {
            createClient(projectUrl, publishableKey, options) {
                clientConfig = { projectUrl, publishableKey, options };
                return client;
            }
        };
    };
    return { calls, client, importSdk, getClientConfig: () => clientConfig };
}

test('Supabase SDK import is pinned and uses persistent Auth session options', async () => {
    const { SDK_URL, createSupabaseService } = requireApi();
    assert.equal(SDK_URL, 'https://esm.sh/@supabase/supabase-js@2.49.1');
    const harness = fakeSdkHarness();
    await createSupabaseService({ projectUrl: 'https://example.supabase.co', publishableKey: 'public-test-key', importSdk: harness.importSdk });
    assert.deepEqual(harness.getClientConfig(), {
        projectUrl: 'https://example.supabase.co',
        publishableKey: 'public-test-key',
        options: { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
    });
    assert.deepEqual(harness.calls[0], ['importSdk', SDK_URL]);
});

test('signup trims username and sends it under the trigger metadata key', async () => {
    const { createSupabaseService } = requireApi();
    const harness = fakeSdkHarness();
    const service = await createSupabaseService({ projectUrl: 'https://example.supabase.co', publishableKey: 'public-test-key', importSdk: harness.importSdk });
    const result = await service.signUp({ email: 'player@example.com', password: 'pass phrase', username: '  Ваня777  ' });
    assert.deepEqual(result, { user: { id: 'user-1' }, session: null });
    assert.deepEqual(harness.calls.find(([name]) => name === 'signUp'), [
        'signUp',
        { email: 'player@example.com', password: 'pass phrase', options: { data: { username: 'Ваня777' } } }
    ]);
});

test('sign-in forwards credentials only to Supabase Auth', async () => {
    const { createSupabaseService } = requireApi();
    const harness = fakeSdkHarness();
    const service = await createSupabaseService({ projectUrl: 'https://example.supabase.co', publishableKey: 'public-test-key', importSdk: harness.importSdk });
    const result = await service.signIn({ email: 'player@example.com', password: 'pass phrase' });
    assert.equal(result.session.access_token, 'test-token');
    assert.deepEqual(harness.calls.find(([name]) => name === 'signInWithPassword'), [
        'signInWithPassword', { email: 'player@example.com', password: 'pass phrase' }
    ]);
});

test('profile, spin, reset and bonus use only the intended RPCs and arguments', async () => {
    const { createSupabaseService } = requireApi();
    const harness = fakeSdkHarness({ rpcData: { balance: '1000' } });
    const service = await createSupabaseService({ projectUrl: 'https://example.supabase.co', publishableKey: 'public-test-key', importSdk: harness.importSdk });
    await service.getMyProfile();
    await service.spin({ requestId: '00000000-0000-4000-8000-000000000001', bet: 250, rows: 1 });
    await service.reset({ requestId: '00000000-0000-4000-8000-000000000002' });
    await service.claimBonus({ requestId: '00000000-0000-4000-8000-000000000003' });
    assert.deepEqual(harness.calls.filter(([kind]) => kind === 'rpc'), [
        ['rpc', 'get_my_profile', {}],
        ['rpc', 'spin_slot', { p_request_id: '00000000-0000-4000-8000-000000000001', p_bet: 250, p_rows: 1 }],
        ['rpc', 'reset_my_game', { p_request_id: '00000000-0000-4000-8000-000000000002' }],
        ['rpc', 'claim_my_bonus', { p_request_id: '00000000-0000-4000-8000-000000000003' }]
    ]);
});

test('registration validates username, email and required password', () => {
    const { validateRegistration } = requireApi();
    assert.equal(validateRegistration({ username: '   ', email: 'player@example.com', password: 'secret' }), 'Вкажи нікнейм (до 32 символів).');
    assert.equal(validateRegistration({ username: 'x'.repeat(33), email: 'player@example.com', password: 'secret' }), 'Вкажи нікнейм (до 32 символів).');
    assert.equal(validateRegistration({ username: 'Гравець', email: 'bad-email', password: 'secret' }), 'Перевір адресу електронної пошти.');
    assert.equal(validateRegistration({ username: 'Гравець', email: 'player@example.com', password: '' }), 'Вкажи пароль.');
    assert.equal(validateRegistration({ username: ' Гравець ', email: 'player@example.com', password: ' secret ' }), null);
});

test('session restoration loads the authenticated profile before enabling the account', async () => {
    const { createAuthCoordinator } = requireApi();
    assert.equal(typeof createAuthCoordinator, 'function');
    const events = [];
    const session = { user: { id: 'user-1' } };
    const service = {
        onAuthStateChange: () => ({ unsubscribe() {} }),
        getSession: async () => ({ session }),
        getMyProfile: async () => ({ id: 'user-1', username: 'Гравець', balance: '1000' })
    };
    const coordinator = createAuthCoordinator(service, {
        onLoading: () => events.push('loading'),
        onAuthenticated: (profile) => events.push(`authenticated:${profile.username}`),
        onGuest: () => events.push('guest'),
        onError: () => events.push('error')
    });
    await coordinator.start();
    assert.equal(coordinator.getState(), 'authenticated');
    assert.deepEqual(events, ['loading', 'loading', 'authenticated:Гравець']);
});

test('profile restore failure stays blocked and retry loads the profile', async () => {
    const { createAuthCoordinator } = requireApi();
    assert.equal(typeof createAuthCoordinator, 'function');
    const events = [];
    let profileAttempts = 0;
    const session = { user: { id: 'user-1' } };
    const service = {
        onAuthStateChange: () => ({ unsubscribe() {} }),
        getSession: async () => ({ session }),
        getMyProfile: async () => {
            profileAttempts++;
            if (profileAttempts === 1) throw new Error('network');
            return { id: 'user-1', username: 'Гравець', balance: '1000' };
        }
    };
    const coordinator = createAuthCoordinator(service, {
        onLoading: () => events.push('loading'),
        onAuthenticated: () => events.push('authenticated'),
        onGuest: () => events.push('guest'),
        onError: () => events.push('error')
    });
    await coordinator.start();
    assert.equal(coordinator.getState(), 'error');
    assert.deepEqual(events, ['loading', 'loading', 'error']);
    await coordinator.retry();
    assert.equal(coordinator.getState(), 'authenticated');
    assert.deepEqual(events, ['loading', 'loading', 'error', 'loading', 'authenticated']);
});

test('restoring no session enters guest state without reading the account profile', async () => {
    const { createAuthCoordinator } = requireApi();
    assert.equal(typeof createAuthCoordinator, 'function');
    let profileCalls = 0;
    const events = [];
    const service = {
        onAuthStateChange: () => ({ unsubscribe() {} }),
        getSession: async () => ({ session: null }),
        getMyProfile: async () => { profileCalls++; return null; }
    };
    const coordinator = createAuthCoordinator(service, {
        onLoading: () => events.push('loading'),
        onAuthenticated: () => events.push('authenticated'),
        onGuest: () => events.push('guest'),
        onError: () => events.push('error')
    });
    await coordinator.start();
    assert.equal(coordinator.getState(), 'guest');
    assert.deepEqual(events, ['loading', 'guest']);
    assert.equal(profileCalls, 0);
});

test('local progress persistence is restricted to explicit guest mode', () => {
    const { mayPersistGuestProgress } = requireApi();
    assert.equal(typeof mayPersistGuestProgress, 'function');
    assert.equal(mayPersistGuestProgress('guest'), true);
    for (const mode of ['restoring', 'loading', 'authenticated', 'error', 'idle']) {
        assert.equal(mayPersistGuestProgress(mode), false, `${mode} must not write guest progress`);
    }
});

test('pending mutations can run only for the same authenticated profile and session owner', () => {
    const { canExecutePendingAccountAction } = requireApi();
    assert.equal(typeof canExecutePendingAccountAction, 'function');
    const action = { ownerId: 'user-a', requestId: 'request-1' };
    assert.equal(canExecutePendingAccountAction(action, 'authenticated', 'user-a', 'user-a'), true);
    assert.equal(canExecutePendingAccountAction(action, 'authenticated', 'user-b', 'user-b'), false);
    assert.equal(canExecutePendingAccountAction(action, 'authenticated', 'user-a', 'user-b'), false);
    assert.equal(canExecutePendingAccountAction(action, 'loading', 'user-a', 'user-a'), false);
    assert.equal(canExecutePendingAccountAction(action, 'guest', null, null), false);
    assert.equal(canExecutePendingAccountAction(null, 'authenticated', 'user-a', 'user-a'), false);
});

test('stale account actions are blocked before any RPC is invoked', async () => {
    const { runOwnedAccountAction } = requireApi();
    assert.equal(typeof runOwnedAccountAction, 'function');
    const action = { ownerId: 'user-a', requestId: 'request-1' };
    let rpcCalls = 0;
    const result = await runOwnedAccountAction(action, {
        mode: 'authenticated', profileId: 'user-b', sessionId: 'user-b'
    }, async () => { rpcCalls++; return { balance: '9999' }; });
    assert.deepEqual(result, { executed: false });
    assert.equal(rpcCalls, 0);
});

test('current owner account actions invoke the RPC exactly once', async () => {
    const { runOwnedAccountAction } = requireApi();
    assert.equal(typeof runOwnedAccountAction, 'function');
    const action = { ownerId: 'user-a', requestId: 'request-1' };
    let rpcCalls = 0;
    const result = await runOwnedAccountAction(action, {
        mode: 'authenticated', profileId: 'user-a', sessionId: 'user-a'
    }, async () => { rpcCalls++; return { balance: '1000' }; });
    assert.deepEqual(result, { executed: true, result: { balance: '1000' } });
    assert.equal(rpcCalls, 1);
});

test('auth and RPC errors become helpful Ukrainian messages without leaking raw details', () => {
    const { getSupabaseErrorMessage } = requireApi();
    assert.equal(getSupabaseErrorMessage({ message: 'Invalid login credentials' }), 'Не вдалося увійти. Перевір пошту й пароль.');
    assert.equal(getSupabaseErrorMessage({ message: 'User already registered' }), 'Ця електронна пошта вже зареєстрована. Спробуй увійти.');
    assert.equal(getSupabaseErrorMessage({ message: 'Email not confirmed' }), 'Підтверди електронну пошту за посиланням у листі.');
    assert.equal(getSupabaseErrorMessage({ message: 'Failed to fetch' }), 'Немає зв’язку із сервером. Перевір інтернет і спробуй ще раз.');
    assert.equal(getSupabaseErrorMessage({ message: 'idempotency_key_conflict' }), 'Запит уже обробляється з іншими даними. Почни цю дію ще раз.');
    assert.equal(getSupabaseErrorMessage({ message: 'sensitive backend details' }), 'Сталася помилка. Спробуй ще раз пізніше.');
});
