#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { importAuthFromFile } from './import.js';

const HELP = `Usage: firebase-auth-import [options] <file>

Imports a JSON file created by firebase-auth-export into Firebase Authentication.
Users that already exist with the same uid are overwritten.

Options:
  -p, --project <id>         Firebase project id (default: from credentials/environment)
  -c, --credentials <file>   Service account JSON (default: Application Default Credentials)
  -t, --tenant <id>          Identity Platform tenant id (default: the tenant of the file, if any)
      --hash-config <file>   JSON with the password hash parameters of the source project
                             ({"algorithm":"SCRYPT","key":"...","saltSeparator":"...","rounds":8,"memoryCost":14}).
                             Without it users are imported without password.
      --dry-run              Validate the file and count users without writing
  -v, --version              Print the version
  -h, --help                 Print this help
`;

async function main(): Promise<void> {
    const { values, positionals } = parseArgs({
        allowPositionals: true,
        options: {
            project: { type: 'string', short: 'p' },
            credentials: { type: 'string', short: 'c' },
            tenant: { type: 'string', short: 't' },
            'hash-config': { type: 'string' },
            'dry-run': { type: 'boolean' },
            version: { type: 'boolean', short: 'v' },
            help: { type: 'boolean', short: 'h' }
        }
    });

    if (values.help || (!positionals.length && !values.version)) {
        process.stdout.write(HELP);
        return;
    }
    if (values.version) {
        const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
        process.stdout.write(`${pkg.version}\n`);
        return;
    }
    if (positionals.length !== 1) {
        throw new Error('expected exactly one export file (see --help)');
    }

    const result = await importAuthFromFile(positionals[0], {
        projectId: values.project,
        credentials: values.credentials,
        tenantId: values.tenant,
        hashFile: values['hash-config'],
        dryRun: values['dry-run']
    });
    process.stderr.write(
        `${values['dry-run'] ? 'Would import' : 'Imported'} ${result.imported} of ${result.users} users\n`
    );
    if (result.withoutPassword) {
        process.stderr.write(
            `${result.withoutPassword} users have no password (they must reset it); pass --hash-config to keep passwords\n`
        );
    }
    for (const error of result.errors) {
        process.stderr.write(`  failed ${error.uid}: ${error.message}\n`);
    }
    if (result.errors.length) {
        process.exitCode = 1;
    }
}

main().catch((error: unknown) => {
    process.stderr.write(`firebase-auth-import: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
});
