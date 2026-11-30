import { execFileSync } from 'node:child_process';
import { testDatabaseUrl } from './int-env';

// Creates the test database when it is missing and brings it up to date from our migrations.
export default function setup(): void {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
