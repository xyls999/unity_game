import fs from "fs";
import path from "path";
import type { IncomingMessage, ServerResponse } from "http";
import { defineConfig, type Plugin } from "vite";

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".json": "application/json; charset=utf-8",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function copyRecursive(src: string, dest: string): void {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry.startsWith(".")) continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function serveStaticMount(mount: string, dir: string) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url?.split("?")[0] ?? "";
    if (!rawUrl.startsWith(`${mount}/`)) return next();
    let requested: string;
    try { requested = decodeURIComponent(rawUrl.slice(mount.length + 1)); }
    catch { res.statusCode = 400; res.end('Invalid URL'); return; }
    const root = path.resolve(dir);
    const abs = path.resolve(root, requested);
    const rel = path.relative(root, abs);
    if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) return next();
    if (!fs.statSync(abs, {throwIfNoEntry: false})?.isFile()) return next();
    const ext = path.extname(abs).toLowerCase();
    res.setHeader("Content-Type", MIME[ext] ?? "application/octet-stream");
    res.setHeader("Cache-Control", "public, max-age=3600");
    fs.createReadStream(abs).pipe(res);
  };
}

function echoesAssetsPlugin(): Plugin {
  const rootDir = path.resolve(__dirname, "../..");
  const sharedAssets = path.join(rootDir, "assets");
  const sharedConfig = path.join(rootDir, "config");
  let outDir = path.resolve(__dirname, "dist");

  return {
    name: "echoes-shared-assets",
    configResolved(cfg) {
      outDir = path.resolve(cfg.root, cfg.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use(serveStaticMount("/assets", sharedAssets));
      server.middlewares.use(serveStaticMount("/config", sharedConfig));
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveStaticMount("/assets", sharedAssets));
      server.middlewares.use(serveStaticMount("/config", sharedConfig));
    },
    closeBundle() {
      copyRecursive(sharedAssets, path.join(outDir, "assets"));
      copyRecursive(sharedConfig, path.join(outDir, "config"));
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [echoesAssetsPlugin()],
  resolve: {
    alias: {
      "@echoes/shared": path.resolve(__dirname, "../../packages/shared/src/index.ts"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
    strictPort: true,
  },
  build: {
    target: "es2020",
    chunkSizeWarningLimit: 2500,
  },
});
