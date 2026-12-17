import path from 'node:path'
import { defineConfig } from 'vitest/config'

// Config própria para os testes: não reaproveita o vite.config.ts porque o
// plugin do TanStack Router regeneraria a árvore de rotas a cada execução.
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
