/** @type {import("jest").Config} */
module.exports = {
  testEnvironment: "./tests/environment.js",
  // The default "browser" condition resolves preact to untranspiled ES modules.
  testEnvironmentOptions: { customExportConditions: ["node", "require"] },
  setupFilesAfterEnv: ["jest-expect-message", "./tests/setup.ts"],
  testMatch: ["<rootDir>/tests/**/*.test.{ts,tsx}"],
  modulePathIgnorePatterns: ["<rootDir>/versions/"],
  restoreMocks: true,
  transform: {
    "\\.[jt]sx?$": "babel-jest",
    "/src/assets/.*\\.json$": "./tests/stubs/jsonc-transform.js",
  },
  transformIgnorePatterns: ["/node_modules/(?!\\.pnpm/lodash-es@|lodash-es/)"],
  moduleNameMapper: {
    "^src/(.*)$": "<rootDir>/src/$1",
    "\\.css$": "<rootDir>/tests/stubs/empty.js",
    // Ships type declarations only, but hooks.ts imports it as a value.
    "^@lscg/types$": "<rootDir>/tests/stubs/empty.js",
    "^react$": "preact/compat",
    "^react-dom$": "preact/compat",
    "^react/jsx-runtime$": "preact/jsx-runtime",
  },
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.d.ts", "!src/types/**", "!src/core/items/stroller.ts"],
  coverageReporters: ["text", "lcov"],
  coverageThreshold: {
    global: { lines: 80 },
    "./src/core/player/": { lines: 90 },
    "./src/core/actions/": { lines: 90 },
    "./src/core/action*.ts": { lines: 90 },
  },
};
