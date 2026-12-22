import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ command, mode }) => {
  // On Vercel the API lives on another host (Render), so the build must know
  // its URL. Without it the site would send API calls to itself and break, so
  // fail the deployment with a clear message instead.
  if (command === 'build' && process.env.VERCEL) {
    const apiUrl = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL;
    if (!apiUrl || !/^https:\/\//.test(apiUrl)) {
      throw new Error(
        'VITE_API_URL must be set to the backend URL, e.g. https://<your-service>.onrender.com/api ' +
          '(Vercel: Project Settings -> Environment Variables), then redeploy.'
      );
    }
  }

  return {
    plugins: [react(), tailwindcss()],
    // Cache Three's math and geometry separately from the WebGL renderer.
    // Both stay behind the scene's dynamic import.
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [{ name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js$/ }],
          },
        },
      },
    },
    server: {
      port: 5173,
      // In development the client calls /api and Vite forwards it to the API,
      // so no CORS setup is needed locally.
      proxy: {
        '/api': { target: process.env.VITE_DEV_API_PROXY || 'http://localhost:5000', changeOrigin: true },
      },
    },
    test: {
      // Limit concurrent jsdom instances while keeping test isolation and timeouts intact.
      maxWorkers: 2,
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.js',
      css: false,
    },
  };
});
