// jest.config.js  (raíz del proyecto)
// Solo prueba lógica pura en TypeScript (sin React Native), por eso basta ts-jest.
module.exports = {
  testEnvironment: "node",
  testMatch: ["**/__tests__/**/*.test.ts"],
  transform: {
    "^.+\\.ts$": [
      "ts-jest",
      { tsconfig: { module: "commonjs", esModuleInterop: true, strict: true, target: "es2020" } },
    ],
  },
  collectCoverageFrom: ["src/services/tarifa.ts"],
};
