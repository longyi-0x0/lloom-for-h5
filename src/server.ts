import { realpath, stat } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { createServer } from "vite";
import { isRegionFile } from "@lonyi/lloom-ui/gallery-catalog";
import { projectPath, scanDirectory } from "./catalog";
import { bundlePreview } from "./react/bundle";

export async function createGalleryServer(directory: string, port = 5173) {
  const project = await realpath(resolve(directory));
  if (!(await stat(project)).isDirectory()) throw new Error("--project 需要一个项目目录");

  return createServer({
    root: resolve(import.meta.dirname, ".."),
    publicDir: false,
    configFile: false,
    envFile: false,
    // Gallery already ships a bundled ESM entry.
    optimizeDeps: { exclude: ["@lonyi/lloom-ui"] },
    server: {
      host: "127.0.0.1",
      port,
      cors: false,
      watch: { followSymlinks: false, ignored: ["**/.local/**", "**/dist/**", "**/build/**", "**/coverage/**", "**/.next/**"] },
    },
    plugins: [{
      name: "lloom-project",
      configureServer(server) {
        let sources = new Map<string, string>();
        let revision = 0;
        let timer: NodeJS.Timeout | undefined;
        const previews = new Map<string, Promise<string>>();
        server.watcher.add(project);
        server.watcher.on("all", (event, file) => {
          if (event !== "add" && event !== "change" && event !== "unlink") return;
          const path = projectPath(project, file);
          if (!path) return;
          if (isRegionFile(path)) {
            revision++;
            sources.delete(path);
          } else if (/\.(?:[cm]?[jt]sx?|css|json|svg|png|jpg|webp|woff2)$/i.test(path)) {
            previews.clear();
          } else return;
          clearTimeout(timer);
          timer = setTimeout(() => server.ws.send({ type: "custom", event: "lloom:changed" }), 100);
        });
        server.httpServer?.once("close", () => clearTimeout(timer));
        server.middlewares.use("/__lloom/react.js", async (request, response) => {
          response.setHeader("Content-Type", "text/javascript; charset=utf-8");
          response.setHeader("Cache-Control", "no-store");
          const modulePath = new URL(request.url ?? "/", "http://localhost").searchParams.get("module") ?? "";
          let preview = previews.get(modulePath);
          if (!preview) {
            preview = bundlePreview(project, modulePath);
            previews.set(modulePath, preview);
          }
          try {
            response.end(await preview);
          } catch (error) {
            if (previews.get(modulePath) === preview) previews.delete(modulePath);
            const message = error instanceof Error ? error.message : String(error);
            response.end("throw new Error(" + JSON.stringify(message) + ");");
          }
        });
        server.middlewares.use("/__lloom/catalog", async (request, response) => {
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.setHeader("Cache-Control", "no-store");
          if (new URL(request.url ?? "/", "http://localhost").searchParams.has("rescan")) {
            sources.clear();
            previews.clear();
          }
          // A change during a scan must not be overwritten by a stale read.
          const snapshot = new Map(sources);
          const started = ++revision;
          try {
            const catalog = await scanDirectory(project, snapshot);
            if (revision === started) sources = snapshot;
            response.end(JSON.stringify({ project: basename(project), catalog }));
          } catch (error) {
            server.config.logger.error(String(error));
            response.statusCode = 500;
            response.end(JSON.stringify({ error: "无法读取项目" }));
          }
        });
      },
    }],
  });
}
