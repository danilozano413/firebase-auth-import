# firebase-auth-import

Import a JSON file created by [firebase-auth-export](https://github.com/danilozano413/firebase-auth-export) into Firebase Authentication: profiles, federated providers, custom claims and, optionally, password hashes. Use it from the command line or as a library.

For timestamped backups with a retention policy see [firebase-auth-backup](https://github.com/danilozano413/firebase-auth-backup).

## Install

Requires Node.js 22.23+ and `firebase-admin` 12+ (peer dependency).

```bash
npm install github:danilozano413/firebase-auth-import firebase-admin
```

## CLI

```bash
npx firebase-auth-import --project my-project --hash-config hash-config.json auth.json
```

```
Usage: firebase-auth-import [options] <file>

  -p, --project <id>         Firebase project id (default: from credentials/environment)
  -c, --credentials <file>   Service account JSON (default: Application Default Credentials)
  -t, --tenant <id>          Identity Platform tenant id (default: the tenant of the file, if any)
      --hash-config <file>   JSON with the password hash parameters of the source project
      --dry-run              Validate the file and count users without writing
```

## Library

```ts
import { importAuth, importAuthFromFile } from 'firebase-auth-import';

const result = await importAuthFromFile('auth.json', { projectId: 'my-project', hashFile: 'hash-config.json' });
console.log(result.imported, result.withoutPassword, result.errors);

// or from an export already in memory
await importAuth(data, { projectId: 'my-project', dryRun: true });
```

## Importing passwords

Firebase can only re-import password hashes if you tell it how they were hashed. Get the parameters of the **source** project in _Firebase console > Authentication > Users > ⋮ > Password hash parameters_ and save them as JSON:

```json
{
    "algorithm": "SCRYPT",
    "key": "base64_signer_key",
    "saltSeparator": "base64_salt_separator",
    "rounds": 8,
    "memoryCost": 14
}
```

Without `--hash-config`, users are imported with their profile, providers and custom claims but **without password**: email/password users have to reset it. The command reports how many users are affected.

## What is imported

| Imported                                                         | Not imported                     |
| ---------------------------------------------------------------- | -------------------------------- |
| uid, email, phone, display name, photo, disabled, email verified | Multi-factor enrolments          |
| Creation and last sign-in time                                   | Refresh tokens / active sessions |
| Custom claims                                                    |                                  |
| Federated providers (Google, Apple…)                             |                                  |
| Password hash (with `--hash-config`)                             |                                  |

Users that already exist with the same uid are overwritten; users that are not in the file are left untouched.

## Security

Export files contain personal data and password hashes. Keep them and the hash config out of version control.

## Related packages

These packages are designed to work together:

| Package                                                                                 | What it does                                                                       |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| [firebase-auth-export](https://github.com/danilozano413/firebase-auth-export)           | Export Authentication users to JSON                                                |
| [firebase-auth-import](https://github.com/danilozano413/firebase-auth-import)           | Import that JSON back into Authentication (uses `firebase-auth-export`)            |
| [firebase-auth-backup](https://github.com/danilozano413/firebase-auth-backup)           | Timestamped Authentication backups with retention and restore (uses the two above) |
| [firebase-firestore-export](https://github.com/danilozano413/firebase-firestore-export) | Export Cloud Firestore to type-preserving JSON                                     |
| [firebase-firestore-import](https://github.com/danilozano413/firebase-firestore-import) | Import that JSON back into Cloud Firestore (uses `firebase-firestore-export`)      |
| [firebase-project-backup](https://github.com/danilozano413/firebase-project-backup)     | Full project backup and restore (uses all of the above)                            |

## Authentication

All the tools use [firebase-admin](https://firebase.google.com/docs/admin/setup). Credentials are resolved in this order:

1. `--credentials <service-account.json>` (or the `credentials` option).
2. [Application Default Credentials](https://cloud.google.com/docs/authentication/application-default-credentials): `GOOGLE_APPLICATION_CREDENTIALS`, `gcloud auth application-default login`, or the runtime service account on Google Cloud.

When the emulator variables (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, `FIREBASE_STORAGE_EMULATOR_HOST`) are set, the tools talk to the [Firebase Emulator Suite](https://firebase.google.com/docs/emulator-suite) and need no credentials, only `--project`.

## Development

```bash
npm install
npm test              # unit tests
npm run test:emulator # integration tests against the Firebase emulators (needs Java)
```

## License

[Apache-2.0](LICENSE)
