/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  // dist holds compiled copies of the tests, and .ignore. files are also excluded from tsconfig.json.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/dist/', '\\.ignore\\.'],
};