import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20000,
    // Os testes de banco compartilham um Postgres local: um arquivo por vez.
    fileParallelism: false,
  },
})
