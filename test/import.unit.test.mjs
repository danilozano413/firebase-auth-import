import assert from 'node:assert/strict';
import { test } from 'node:test';
import { importAuth, toImportOptions, toImportRecord } from '../dist/index.js';

const user = {
    uid: 'u1',
    email: 'ana@example.com',
    emailVerified: true,
    disabled: false,
    metadata: { creationTime: 'Mon, 01 Jan 2024 00:00:00 GMT', lastSignInTime: null, lastRefreshTime: null },
    passwordHash: Buffer.from('hash').toString('base64'),
    passwordSalt: Buffer.from('salt').toString('base64'),
    customClaims: { admin: true },
    providerData: [
        { uid: 'ana@example.com', providerId: 'password', email: 'ana@example.com' },
        { uid: '123', providerId: 'google.com', email: 'ana@example.com', displayName: undefined }
    ]
};

test('toImportRecord maps an exported user', () => {
    const record = toImportRecord(user, true);
    assert.equal(record.passwordHash.toString(), 'hash');
    assert.equal(record.passwordSalt.toString(), 'salt');
    assert.deepEqual(record.metadata, { creationTime: 'Mon, 01 Jan 2024 00:00:00 GMT' });
    assert.deepEqual(record.providerData, [{ uid: '123', providerId: 'google.com', email: 'ana@example.com' }]);
    assert.deepEqual(record.customClaims, { admin: true });

    const withoutPassword = toImportRecord(user, false);
    assert.equal('passwordHash' in withoutPassword, false);
    assert.equal('passwordSalt' in withoutPassword, false);
});

test('toImportOptions decodes base64 keys', () => {
    const { hash } = toImportOptions({
        algorithm: 'SCRYPT',
        key: Buffer.from('k').toString('base64'),
        saltSeparator: Buffer.from('s').toString('base64'),
        rounds: 8,
        memoryCost: 14
    });
    assert.equal(hash.algorithm, 'SCRYPT');
    assert.equal(hash.key.toString(), 'k');
    assert.equal(hash.saltSeparator.toString(), 's');
    assert.equal(hash.rounds, 8);
});

test('dry run import reports users that would lose their password', async () => {
    const data = {
        meta: { format: 'firebase-auth-export', version: 1, tenantId: null },
        users: [user, { ...user, uid: 'u2', providerData: [] }]
    };
    const result = await importAuth(data, { projectId: 'demo-test', dryRun: true });
    assert.deepEqual(result, { users: 2, imported: 2, withoutPassword: 1, errors: [] });
});

test('rejects files that are not exports', async () => {
    await assert.rejects(importAuth({ users: [] }, { projectId: 'demo-test', dryRun: true }));
});
