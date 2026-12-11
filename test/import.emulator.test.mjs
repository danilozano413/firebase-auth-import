import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, test } from 'node:test';
import { promisify } from 'node:util';
import { getAuth } from 'firebase-admin/auth';
import { exportAuthToFile, resolveApp } from 'firebase-auth-export';
import { importAuthFromFile } from '../dist/index.js';

const run = promisify(execFile);
const projectId = 'demo-test';
const auth = getAuth(resolveApp({ projectId }));
const wipe = async () => auth.deleteUsers((await auth.listUsers()).users.map((user) => user.uid));
let file;

before(async () => {
    assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run with "npm run test:emulator"');
    await wipe();
    await auth.createUser({
        uid: 'ana',
        email: 'ana@example.com',
        password: 'secret1',
        displayName: 'Ana',
        emailVerified: true
    });
    await auth.createUser({ uid: 'bob', email: 'bob@example.com', password: 'secret2', disabled: true });
    await auth.createUser({ uid: 'phone', phoneNumber: '+34600000000' });
    await auth.setCustomUserClaims('ana', { admin: true });
    file = join(await mkdtemp(join(tmpdir(), 'auth-import-')), 'auth.json');
    await exportAuthToFile(file, { projectId });
});

test('import recreates deleted users', async () => {
    await wipe();
    assert.equal((await auth.listUsers()).users.length, 0);

    const result = await importAuthFromFile(file, { projectId });
    assert.deepEqual(result, { users: 3, imported: 3, withoutPassword: 2, errors: [] });

    const ana = await auth.getUser('ana');
    assert.equal(ana.email, 'ana@example.com');
    assert.equal(ana.displayName, 'Ana');
    assert.equal(ana.emailVerified, true);
    assert.deepEqual(ana.customClaims, { admin: true });
    assert.equal((await auth.getUser('bob')).disabled, true);
    assert.equal((await auth.getUser('phone')).phoneNumber, '+34600000000');
});

test('cli imports a file and supports a dry run', async () => {
    const cli = (...args) => run(process.execPath, ['dist/cli.js', ...args, '-p', projectId]);
    await wipe();
    assert.match((await cli(file, '--dry-run')).stderr, /Would import 3 of 3 users/);
    assert.equal((await auth.listUsers()).users.length, 0);
    assert.match((await cli(file)).stderr, /Imported 3 of 3 users/);
    assert.equal((await auth.listUsers()).users.length, 3);
});
