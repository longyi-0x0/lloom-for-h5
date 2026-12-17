import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join, basename, resolve } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { scanDirectory } from "../src/catalog";
import { createGalleryServer } from "../src/server";

async function fixture(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(), "lloom-h5-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

const design = "@gallery region Demo (10, 10) { layer Base {} }";

test("scans only project designs, resolves imports and keeps good previews on errors", async t => {
  const root = await fixture(t);
  for (const name of ["node_modules", ".git", "dist", "build", "controls"]) {
    await mkdir(join(root, name));
    await writeFile(join(root, name, "sample.lloom"), design);
  }
  await writeFile(join(root, "page.LLOOM"), 'import { Demo } from "./controls/sample.lloom"\n@gallery region Page (10, 10) { layer Base { Demo (0, 0, 10, 10) } }');
  await writeFile(join(root, "Component.tsx"), 'throw new Error("should not execute")');
  await writeFile(join(root, "bad.lloom"), "region Bad {");
  const catalog = await scanDirectory(root);
  assert.deepEqual(catalog.components.map(c => c.path), ["controls/sample.lloom", "page.LLOOM"]);
  assert.ok(catalog.components.every(c => c.preview?.markup.includes("<svg")));
  assert.deepEqual(catalog.diagnostics.map(d => d.path), ["bad.lloom"]);
});

test("the React example exposes both design states and their binding", async () => {
  const { components, diagnostics } = await scanDirectory(resolve("examples/react"));
  assert.deepEqual(diagnostics, []);
  const [button] = components;
  assert.equal(button.annotations?.find(a => a.name === "implementation")?.argument, "react:./Button.tsx#Button");
  assert.deepEqual(button.states.map(state => state.id), ["Default", "Disabled"]);
  assert.deepEqual(button.states[1].annotations?.[0].argument, { children: "确定", disabled: true });
});

test("Vite serves the selected project, including empty and manually refreshed catalogs", async t => {
  const root = await fixture(t);
  const server = await createGalleryServer(root, 0);
  try {
    await server.listen();
    const url = server.resolvedUrls!.local[0];
    const response = await fetch(url + "__lloom/catalog");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { project: basename(root), catalog: { components: [], diagnostics: [] } });
    await writeFile(join(root, "Demo.lloom"), design);
    const next = await fetch(url + "__lloom/catalog?rescan");
    assert.equal((await next.json()).catalog.components[0].id, "Demo");
    await writeFile(join(root, "Demo.lloom"), design.replace("Demo", "Changed"));
    for (let attempt = 0; attempt < 40; attempt++) {
      await delay(75);
      const updated = await fetch(url + "__lloom/catalog");
      if ((await updated.json()).catalog.components[0]?.id === "Changed") return;
    }
    assert.fail("The design watcher did not invalidate the previous source");
  } finally {
    await server.close();
  }
});
