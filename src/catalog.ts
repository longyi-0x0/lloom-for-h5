import { readdir, readFile } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";
import { isRegionFile, scanProject, type GalleryDiagnostic, type GalleryFile } from "@lonyi/lloom-ui/gallery-catalog";

const ignored = new Set([".git", ".hg", ".svn", ".local", "node_modules", "dist", "build", "coverage", ".next", ".vite"]);

export function projectPath(root: string, file: string) {
  const path = relative(root, file);
  if (isAbsolute(path)) return;
  const parts = path.split(sep);
  if (parts.includes("..") || parts.some(part => ignored.has(part))) return;
  return parts.join("/");
}

export async function scanDirectory(root: string, cache = new Map<string, string>()) {
  const files: GalleryFile[] = [];
  const errors: GalleryDiagnostic[] = [];
  const describe = (error: unknown) => error instanceof Error ? error.message : String(error);

  async function visit(dir: string) {
    const entries = await readdir(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name, "en"));
    for (const entry of entries) {
      const file = join(dir, entry.name);
      if (entry.isDirectory() && !ignored.has(entry.name)) {
        try {
          await visit(file);
        } catch (error) {
          errors.push({ path: relative(root, file).split(sep).join("/"), message: describe(error) });
        }
      } else if (entry.isFile() && isRegionFile(file)) {
        const path = projectPath(root, file);
        if (!path) continue;
        try {
          const source = cache.get(path) ?? await readFile(file, "utf8");
          cache.set(path, source);
          files.push({ path, source });
        } catch (error) {
          errors.push({ path, message: describe(error) });
        }
      }
    }
  }

  await visit(root);
  return scanProject(files, errors);
}
