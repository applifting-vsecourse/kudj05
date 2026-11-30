// The integration tests wipe their database, so the only one they ever accept is
// a separate one whose name says it is for tests. DATABASE_URL itself is ignored.
export const testDatabaseUrl = (): string => {
  const url =
    process.env.TEST_DATABASE_URL ??
    'postgresql://quacker:quacker@localhost:5433/quacker_test';
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL has to name a database ending in _test');
  }
  return url;
};
