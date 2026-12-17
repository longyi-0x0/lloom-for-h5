import { build } from "esbuild";
import { createRequire } from "node:module";
import { dirname, resolve, relative, isAbsolute, sep } from "node:path";
import { realpath, stat } from "node:fs/promises";
import { isModulePath } from "../preview/binding";

const require = createRequire(import.meta.url);
const react = dirname(require.resolve("react/package.json"));
const dom = dirname(require.resolve("react-dom/package.json"));

// Only the iframe imports this module. Compiling the project never executes it in Node.
export async function bundlePreview(project: string, modulePath: string) {
  if (!isModulePath(modulePath)) throw new Error("实现模块路径无效");
  const entry = await realpath(resolve(project, modulePath)).catch(() => undefined);
  if (!entry || !(await stat(entry)).isFile()) throw new Error("找不到实现模块 " + modulePath);
  const inside = relative(project, entry);
  if (isAbsolute(inside) || inside.split(sep)[0] === "..")
    throw new Error("实现模块必须位于项目目录内");
  const result = await build({
    absWorkingDir: project,
    stdin: {
      contents: 'export * as components from "lloom-component"; export { mount } from "lloom-runtime";',
      resolveDir: project,
      sourcefile: "preview-entry.ts",
    },
    alias: { "lloom-component": entry, "lloom-runtime": resolve(import.meta.dirname, "runtime.tsx"), react, "react-dom": dom },
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"development"' },
    bundle: true, format: "esm", platform: "browser", target: "es2022",
    outfile: "preview.js", write: false, logLevel: "silent",
    loader: { ".svg": "dataurl", ".png": "dataurl", ".jpg": "dataurl", ".webp": "dataurl", ".woff2": "dataurl" },
  });
  const js = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const css = result.outputFiles.find(file => file.path.endsWith(".css"))?.text;
  return css ? js + "\nconst sheet = document.createElement('style'); sheet.textContent = " +
    JSON.stringify(css) + "; document.head.append(sheet);" : js;
}
