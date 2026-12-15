const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migrationPath = path.join(__dirname, 'supabase', 'migrations', '20261215000100_secure_game_progress.sql');

function readMigration() {
    assert.ok(fs.existsSync(migrationPath), 'secure game progress migration must exist');
    return fs.readFileSync(migrationPath, 'utf8');
}

function functionBody(sql, name) {
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = sql.match(new RegExp(`CREATE\\s+OR\\s+REPLACE\\s+FUNCTION\\s+public\\.${escapedName}\\s*\\([\\s\\S]*?\\$function\\$([\\s\\S]*?)\\$function\\$`, 'i'));
    assert.ok(match, `${name} definition must exist`);
    return match[1];
}

test('migration extends profiles without recreating it and adds bounded counters', () => {
    const sql = readMigration();
    assert.doesNotMatch(sql, /CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+public\.profiles\b/i);
    assert.match(sql, /ALTER\s+TABLE\s+public\.profiles[\s\S]*?ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+completed_spin_count\s+integer/i);
    assert.match(sql, /ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+paid_spins_in_cycle\s+integer/i);
    assert.match(sql, /completed_spin_count\s*>=\s*0/i);
    assert.match(sql, /paid_spins_in_cycle\s+BETWEEN\s+0\s+AND\s+9/i);
});

test('browser roles cannot directly read or mutate profile or idempotency rows', () => {
    const sql = readMigration();
    assert.match(sql, /REVOKE\s+(?:ALL|SELECT\s*,\s*INSERT\s*,\s*UPDATE\s*,\s*DELETE)[\s\S]*?ON\s+TABLE\s+public\.profiles[\s\S]*?FROM\s+PUBLIC\s*,?\s*anon\s*,?\s*authenticated/i);
    assert.match(sql, /REVOKE\s+ALL[\s\S]*?ON\s+TABLE\s+public\.slot_action_requests[\s\S]*?FROM\s+PUBLIC\s*,?\s*anon\s*,?\s*authenticated/i);
    assert.match(sql, /ENABLE\s+ROW\s+LEVEL\s+SECURITY/i);
});

test('every exposed RPC is owner-scoped, security-definer, and search-path constrained', () => {
    const sql = readMigration();
    for (const name of ['get_my_profile', 'spin_slot', 'reset_my_game', 'claim_my_bonus']) {
        const body = functionBody(sql, name);
        assert.match(sql.slice(sql.indexOf(`FUNCTION public.${name}`), sql.indexOf(`FUNCTION public.${name}`) + 600), /SECURITY\s+DEFINER/i, `${name} must be SECURITY DEFINER`);
        assert.match(sql.slice(sql.indexOf(`FUNCTION public.${name}`), sql.indexOf(`FUNCTION public.${name}`) + 800), /SET\s+search_path\s*=/i, `${name} must pin search_path`);
        assert.match(body, /auth\.uid\s*\(\s*\)/i, `${name} must derive its caller from auth.uid()`);
    }
    assert.match(sql, /GRANT\s+EXECUTE[\s\S]*?TO\s+authenticated/i);
    assert.match(sql, /REVOKE\s+ALL\s+ON\s+FUNCTION[\s\S]*?FROM\s+PUBLIC/i);
});

test('mutation RPCs accept no caller-selected balance, payout, or profile owner', () => {
    const sql = readMigration();
    for (const name of ['spin_slot', 'reset_my_game', 'claim_my_bonus']) {
        const signature = sql.match(new RegExp(`FUNCTION\\s+public\\.${name}\\s*\\(([^)]*)\\)`, 'i'))?.[1] || '';
        assert.doesNotMatch(signature, /user_id|profile_id|balance|payout|reward/i, `${name} must not accept privileged caller inputs`);
    }
    assert.match(functionBody(sql, 'spin_slot'), /p_bet/i);
    assert.match(functionBody(sql, 'spin_slot'), /p_rows/i);
});

test('idempotency replays only the same action and normalized inputs', () => {
    const sql = readMigration();
    assert.match(sql, /PRIMARY\s+KEY\s*\(\s*user_id\s*,\s*request_id\s*\)/i);
    assert.match(sql, /input_payload\s+jsonb/i);
    assert.match(sql, /idempotency_key_conflict/i);
    assert.match(sql, /FOR\s+UPDATE/i);
    for (const name of ['spin_slot', 'reset_my_game', 'claim_my_bonus']) {
        assert.match(functionBody(sql, name), /slot_action_requests/i, `${name} must use idempotency records`);
    }
});

test('server spin implements the existing wager, outcome, and payout contract', () => {
    const body = functionBody(readMigration(), 'spin_slot');
    for (const value of ['100', '250', '500', '1000', '1250', '1500', '2500', '5000', '10000', '20000', '50000', '70000', '100000', '150000', '200000', '500000', '750000', '1000000', '5000000', '10000000', '50000000', '70000000', '100000000', '1000000000', '5000000000', '10000000000']) {
        assert.match(body, new RegExp(`\\b${value}\\b`), `wager ${value} must be accepted`);
    }
    for (const required of [/secure_random_below/i, /8000/, /paid_spins_in_cycle/, /completed_spin_count/, /0\.75/, /1\.2/, /1\.5/, /2\.5/, /9007199254740991/i]) {
        assert.match(body, required);
    }
    assert.match(functionBody(readMigration(), '_secure_random_below'), /gen_random_uuid/i);
});

test('reset and bonus RPCs enforce their fixed rules and balance ceiling', () => {
    const reset = functionBody(readMigration(), 'reset_my_game');
    const bonus = functionBody(readMigration(), 'claim_my_bonus');
    assert.match(reset, /1000/);
    assert.match(reset, /completed_spin_count\s*=\s*0/i);
    assert.match(reset, /paid_spins_in_cycle\s*=\s*0/i);
    assert.match(bonus, /balance\s*<\s*100/i);
    assert.match(bonus, /\+\s*100/);
    assert.match(bonus, /9007199254740991/);
});

const promoMigrationPath = path.join(__dirname, 'supabase', 'migrations', '20261215000200_add_secure_promo_redemption.sql');

function readPromoMigration() {
    assert.ok(fs.existsSync(promoMigrationPath), 'promo redemption migration must exist');
    return fs.readFileSync(promoMigrationPath, 'utf8');
}

test('promo migration adds one-per-user redemption storage without modifying profiles', () => {
    const sql = readPromoMigration();
    assert.doesNotMatch(sql, /CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+public\.profiles\b/i);
    assert.match(sql, /CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+public\.promo_redemptions/i);
    assert.match(sql, /PRIMARY\s+KEY\s*\(\s*user_id\s*,\s*promo_code\s*\)/i);
    assert.match(sql, /REFERENCES\s+auth\.users\s*\(\s*id\s*\)/i);
    assert.match(sql, /ENABLE\s+ROW\s+LEVEL\s+SECURITY/i);
    assert.match(sql, /REVOKE\s+ALL[\s\S]*?ON\s+TABLE\s+public\.promo_redemptions[\s\S]*?FROM\s+PUBLIC\s*,?\s*anon\s*,?\s*authenticated/i);
});

test('promo RPC fixes identity, code, reward, and idempotent retry rules on the server', () => {
    const sql = readPromoMigration();
    const body = functionBody(sql, 'redeem_promo');
    const signature = sql.match(/FUNCTION\s+public\.redeem_promo\s*\(([^)]*)\)/i)?.[1] || '';
    assert.match(sql.slice(sql.indexOf('FUNCTION public.redeem_promo'), sql.indexOf('FUNCTION public.redeem_promo') + 700), /SECURITY\s+DEFINER/i);
    assert.match(sql.slice(sql.indexOf('FUNCTION public.redeem_promo'), sql.indexOf('FUNCTION public.redeem_promo') + 900), /SET\s+search_path\s*=/i);
    assert.match(body, /auth\.uid\s*\(\s*\)/i);
    assert.match(body, /КРУТКА777/);
    assert.match(body, /500000/);
    assert.match(body, /upper\s*\(/i);
    assert.match(body, /btrim\s*\(/i);
    assert.match(body, /slot_action_requests/i);
    assert.match(body, /idempotency_key_conflict/i);
    assert.match(body, /FOR\s+UPDATE/i);
    assert.match(body, /promo_redemptions/i);
    assert.match(body, /9007199254740991/);
    assert.doesNotMatch(signature, /user_id|profile_id|balance|reward|amount/i);
    assert.match(sql, /GRANT\s+EXECUTE[\s\S]*?redeem_promo[\s\S]*?TO\s+authenticated/i);
    assert.match(sql, /REVOKE\s+ALL\s+ON\s+FUNCTION[\s\S]*?redeem_promo[\s\S]*?FROM\s+PUBLIC/i);
});
