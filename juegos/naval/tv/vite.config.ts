import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // En producción cuelga de /naval, detrás del mismo origen que el menú.
  // En desarrollo lo sirve Vite en su propia raíz.
  base: command === 'build' ? '/naval/' : '/',
  server: { host: true },
}));
