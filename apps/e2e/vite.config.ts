import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3456,
  },
  build: {
    rollupOptions: {
      // Two pages: the grouped sections, and the video.
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        video: fileURLToPath(new URL("./video.html", import.meta.url)),
      },
    },
  },
});
