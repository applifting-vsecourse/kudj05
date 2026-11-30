import { testDatabaseUrl } from './int-env';

// Runs in every test file before the app is imported. Set here rather than read
// from .env, so a developer's settings (or mail keys) never reach the tests.
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: testDatabaseUrl(),
  BETTER_AUTH_SECRET: 'integration_tests_secret_not_used_elsewhere',
  SUPERADMIN_EMAIL: 'admin@example.com',
  SUPERADMIN_PASSWORD: 'adminpassword',
  BACKEND_URL: 'http://localhost:4050',
  FRONTEND_URL: 'http://localhost:3050',
  RESEND_API_KEY: '',
  SMTP_HOST: '',
});
