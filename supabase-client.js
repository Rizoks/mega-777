(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        root.MegaKrutkaSupabase = api;
    }
})(globalThis, function () {
    const SDK_URL = 'https://esm.sh/@supabase/supabase-js@2.49.1';
    const SUPABASE_PROJECT_URL = 'https://rxsvyehacavsjudtmlbu.supabase.co';
    // Publishable keys are intended for browser clients. Never put a secret/service-role key here.
    const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_95hwFSRkpd5ImZCLQwXsKg_l9gRJTxc';

    function mayPersistGuestProgress(mode) {
        return mode === 'guest';
    }

    function canExecutePendingAccountAction(action, mode, profileId, sessionId) {
        return Boolean(action?.ownerId)
            && mode === 'authenticated'
            && action.ownerId === profileId
            && profileId === sessionId;
    }

    async function runOwnedAccountAction(action, identity, perform) {
        if (!canExecutePendingAccountAction(action, identity?.mode, identity?.profileId, identity?.sessionId)) {
            return { executed: false };
        }
        return { executed: true, result: await perform(action) };
    }

    function validateRegistration({ username = '', email = '', password = '' } = {}) {
        const normalizedUsername = String(username).trim();
        const normalizedEmail = String(email).trim();
        if (!normalizedUsername || normalizedUsername.length > 32) {
            return 'Вкажи нікнейм (до 32 символів).';
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return 'Перевір адресу електронної пошти.';
        }
        if (typeof password !== 'string' || password.length === 0) {
            return 'Вкажи пароль.';
        }
        return null;
    }

    function validateLogin({ email = '', password = '' } = {}) {
        const normalizedEmail = String(email).trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return 'Перевір адресу електронної пошти.';
        }
        if (typeof password !== 'string' || password.length === 0) {
            return 'Вкажи пароль.';
        }
        return null;
    }

    function getSupabaseErrorMessage(error) {
        const message = String(error?.message || error?.error_description || error || '').toLowerCase();
        if (message.includes('invalid login credentials') || message.includes('invalid_credentials')) {
            return 'Не вдалося увійти. Перевір пошту й пароль.';
        }
        if (message.includes('user already registered') || message.includes('already registered') || message.includes('user exists')) {
            return 'Ця електронна пошта вже зареєстрована. Спробуй увійти.';
        }
        if (message.includes('email not confirmed') || message.includes('email_not_confirmed')) {
            return 'Підтверди електронну пошту за посиланням у листі.';
        }
        if (message.includes('password should be') || message.includes('password is too short') || message.includes('weak_password')) {
            return 'Пароль закороткий. Вкажи довший пароль.';
        }
        if (message.includes('invalid email') || message.includes('email_address_invalid')) {
            return 'Перевір адресу електронної пошти.';
        }
        if (message.includes('failed to fetch') || message.includes('network') || message.includes('fetcherror') || message.includes('timeout')) {
            return 'Немає зв’язку із сервером. Перевір інтернет і спробуй ще раз.';
        }
        if (message.includes('profile_not_found')) {
            return 'Профіль ще не з’явився. Перевір налаштування профілю й спробуй завантажити його ще раз.';
        }
        if (message.includes('idempotency_key_conflict')) {
            return 'Запит уже обробляється з іншими даними. Почни цю дію ще раз.';
        }
        if (message.includes('insufficient_balance')) {
            return 'Недостатньо коштів для цієї ставки.';
        }
        if (message.includes('invalid_bet') || message.includes('invalid_rows')) {
            return 'Обрана ставка або режим гри недоступні. Онови сторінку й спробуй ще раз.';
        }
        if (message.includes('bonus_not_available')) {
            return 'Бонус доступний, коли баланс нижчий за 100$.';
        }
        if (message.includes('balance_out_of_supported_range')) {
            return 'Баланс досяг межі збереження. Звернися до підтримки гри.';
        }
        return 'Сталася помилка. Спробуй ще раз пізніше.';
    }

    async function unwrap(result) {
        if (result?.error) throw result.error;
        return result?.data ?? null;
    }

    async function createSupabaseService({
        projectUrl = SUPABASE_PROJECT_URL,
        publishableKey = SUPABASE_PUBLISHABLE_KEY,
        importSdk = (url) => import(url)
    } = {}) {
        if (!projectUrl || !publishableKey) {
            throw new Error('Supabase project URL and publishable key are required.');
        }
        const sdk = await importSdk(SDK_URL);
        if (typeof sdk?.createClient !== 'function') {
            throw new Error('Supabase SDK did not provide createClient.');
        }
        const client = sdk.createClient(projectUrl, publishableKey, {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true
            }
        });

        return Object.freeze({
            async signUp({ email, password, username }) {
                return unwrap(await client.auth.signUp({
                    email: String(email).trim(),
                    password,
                    options: { data: { username: String(username).trim() } }
                }));
            },
            async signIn({ email, password }) {
                return unwrap(await client.auth.signInWithPassword({ email: String(email).trim(), password }));
            },
            async resendSignupConfirmation({ email }) {
                const normalizedEmail = String(email || '').trim();
                if (!normalizedEmail) throw new Error('Email is required to resend signup confirmation.');
                return unwrap(await client.auth.resend({ type: 'signup', email: normalizedEmail }));
            },
            async signOut() {
                await unwrap(await client.auth.signOut());
            },
            async getSession() {
                return unwrap(await client.auth.getSession());
            },
            onAuthStateChange(callback) {
                const result = client.auth.onAuthStateChange(callback);
                if (result?.error) throw result.error;
                return result?.data?.subscription || result?.subscription || null;
            },
            async getMyProfile() {
                return unwrap(await client.rpc('get_my_profile', {}));
            },
            async spin({ requestId, bet, rows }) {
                return unwrap(await client.rpc('spin_slot', {
                    p_request_id: requestId,
                    p_bet: bet,
                    p_rows: rows
                }));
            },
            async reset({ requestId }) {
                return unwrap(await client.rpc('reset_my_game', { p_request_id: requestId }));
            },
            async claimBonus({ requestId }) {
                return unwrap(await client.rpc('claim_my_bonus', { p_request_id: requestId }));
            },
            async redeemPromo({ requestId, code }) {
                return unwrap(await client.rpc('redeem_promo', {
                    p_request_id: requestId,
                    p_code: String(code).trim().toUpperCase()
                }));
            }
        });
    }

    function createAuthCoordinator(service, handlers = {}) {
        let state = 'idle';
        let currentSession = null;
        let subscription = null;
        let revision = 0;
        let started = false;
        let stopped = false;

        function notify(name, ...args) {
            if (typeof handlers[name] === 'function') handlers[name](...args);
        }

        async function activateSession(session) {
            const currentRevision = ++revision;
            currentSession = session || null;
            if (!currentSession) {
                state = 'guest';
                notify('onGuest');
                return null;
            }

            state = 'loading';
            notify('onLoading', 'profile');
            try {
                const profile = await service.getMyProfile();
                if (stopped || currentRevision !== revision) return null;
                state = 'authenticated';
                notify('onAuthenticated', profile, currentSession);
                return profile;
            } catch (error) {
                if (stopped || currentRevision !== revision) return null;
                state = 'error';
                notify('onError', error);
                return null;
            }
        }

        async function restoreSession() {
            const currentRevision = ++revision;
            state = 'restoring';
            notify('onLoading', 'session');
            try {
                const result = await service.getSession();
                if (stopped || currentRevision !== revision) return null;
                return activateSession(result?.session || null);
            } catch (error) {
                if (stopped || currentRevision !== revision) return null;
                currentSession = null;
                state = 'error';
                notify('onError', error);
                return null;
            }
        }

        return Object.freeze({
            start() {
                if (started) return restoreSession();
                started = true;
                state = 'restoring';
                try {
                    subscription = service.onAuthStateChange((_event, session) => {
                        if (!stopped) Promise.resolve().then(() => activateSession(session));
                    });
                } catch (error) {
                    state = 'error';
                    notify('onError', error);
                    return Promise.resolve(null);
                }
                return restoreSession();
            },
            retry() {
                return currentSession ? activateSession(currentSession) : restoreSession();
            },
            stop() {
                stopped = true;
                revision++;
                subscription?.unsubscribe?.();
            },
            getState() { return state; },
            getSession() { return currentSession; }
        });
    }

    return {
        SDK_URL,
        SUPABASE_PROJECT_URL,
        validateRegistration,
        validateLogin,
        mayPersistGuestProgress,
        canExecutePendingAccountAction,
        runOwnedAccountAction,
        getSupabaseErrorMessage,
        createSupabaseService,
        createAuthCoordinator
    };
});
