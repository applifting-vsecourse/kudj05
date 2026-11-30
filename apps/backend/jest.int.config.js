// Integration tests: *.int-spec.ts, real HTTP against a real database (quacker_test).
module.exports = {
  rootDir: './',
  testRegex: '\\.int-spec\\.ts$',
  testPathIgnorePatterns: ['/node_modules/', '/dist/', '/dist-dev/'],
  moduleFileExtensions: ['js', 'json', 'ts', 'tsx', 'mjs'],
  transform: { '^.+\\.(t|j)sx?$': 'ts-jest' },
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  testEnvironment: 'node',
  testTimeout: 20000,
  globalSetup: '<rootDir>/src/test/int-global-setup.ts',
  setupFiles: ['<rootDir>/src/test/int-setup.ts'],
};
