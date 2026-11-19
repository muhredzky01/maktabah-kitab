import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  server: {
    watch: {
      ignored: ["**/public/data/quran/v1/tafsir/**/*.pdf"]
    }
  },
  build: {
    rollupOptions: {
      input: {
        catalog: `${root}index.html`,
        dersler: `${root}dersler.html`
      }
    }
  }
});
