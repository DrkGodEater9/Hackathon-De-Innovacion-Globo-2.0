import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'agente/**/*.test.ts'],
    // Las pruebas de interfaz (.tsx) declaran `// @vitest-environment jsdom` y cargan este archivo para simular lo que jsdom no trae.
    setupFiles: ['src/pruebas/preparar.ts'],
  },
});
