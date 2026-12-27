import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** Sends the test clip in 40 parts over two seconds. */
const slowClip: Plugin = {
  name: "slow-clip",
  configureServer({ middlewares }) {
    middlewares.use("/slow.webm", async ({ headers }, response) => {
      const clip = await readFile(
        new URL("./public/scrub.webm", import.meta.url)
      );
      const last = clip.length - 1;
      // Browsers only seek in a file when they can ask for a part of it.
      const range = /bytes=(\d+)-(\d*)/.exec(headers.range ?? "");
      const start = Number(range?.[1] ?? 0);
      const end = Number(range?.[2] || last);
      response.writeHead(range ? 206 : 200, {
        "Accept-Ranges": "bytes",
        "Content-Type": "video/webm",
        "Content-Length": end - start + 1,
        ...(range && {
          "Content-Range": `bytes ${start}-${end}/${clip.length}`,
        }),
      });

      const size = Math.ceil(clip.length / 40);
      for (let at = start; at <= end && !response.destroyed; at += size) {
        response.write(clip.subarray(at, Math.min(at + size, end + 1)));
        await wait(50);
      }
      response.end();
    });
  },
};

export default defineConfig({
  plugins: [react(), slowClip],
  server: {
    port: 3456,
  },
  build: {
    rollupOptions: {
      // The grouped sections, the smaller cases, and the video.
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        cases: fileURLToPath(new URL("./cases.html", import.meta.url)),
        video: fileURLToPath(new URL("./video.html", import.meta.url)),
      },
    },
  },
});
