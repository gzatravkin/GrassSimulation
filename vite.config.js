import { defineConfig } from 'vite';

// GitHub Pages serves project sites from https://<user>.github.io/<repo>/,
// so all built asset URLs need to be prefixed with the repo name.
export default defineConfig({
  base: '/GrassSimulation/',
});
