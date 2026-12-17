import assert from "node:assert/strict";
import { test } from "node:test";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { createGalleryServer } from "../src/server";

test("React preview, comparison, isolated errors and live changes", async t => {
  const project = await mkdtemp(join(tmpdir(), "lloom-browser-"));
  t.after(() => rm(project, { recursive: true, force: true }));
  await cp(resolve("examples/react"), project, { recursive: true });
  const componentFile = join(project, "CitySelect.tsx");
  const original = await readFile(componentFile, "utf8");
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const server = await createGalleryServer(project, 0);
  t.after(() => server.close());
  await server.listen();
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  page.setDefaultTimeout(6000);
  const base = server.resolvedUrls!.local[0];
  const frame = page.frameLocator("iframe");
  const button = frame.getByRole("button");
  const tab = (label: string) => page.locator(".tab").getByText(label, { exact: true }).click();
  const state = (name: string) => page.locator('nav a[href*="state=' + name + '&view="]').click();
  let loads = 0;
  page.on("request", request => { if (new URL(request.url()).pathname === "/__lloom/react.js") loads++; });
  try {
    await page.goto(base + "#file=Button.lloom&region=Button&state=Default");
    await page.waitForSelector(".full-preview img");
    assert.equal(loads, 0);
    assert.deepEqual(await page.locator(".tab").allTextContents(), ["预览", "实现", "对照", "源码"]);
    await tab("实现");
    await button.click();
    assert.equal(loads, 1);
    assert.equal(await button.innerText(), "已确认");
    await state("Disabled");
    await frame.locator("button:disabled").waitFor();
    await state("Default");
    assert.equal(await button.innerText(), "确定");
    await page.evaluate(() => {
      for (const id of ["Disabled", "Default", "Disabled"])
        document.querySelector<HTMLAnchorElement>('nav a[href*="state=' + id + '&view="]')!.click();
    });
    await frame.locator("button:disabled").waitFor();
    assert.equal(await page.locator("iframe").count(), 1);
    await state("Default");
    await tab("对照");
    await page.reload();
    await page.waitForSelector(".h5-compare img");
    await button.click();
    await tab("源码");
    assert.equal(await page.locator("iframe").count(), 0);
    await page.goto(base + "#file=CitySelect.lloom&region=CitySelect&state=Expanded&view=comparison");
    const menu = frame.locator("body > .cities");
    await menu.waitFor();
    const panes = page.locator(".h5-pane");
    const bounds = await panes.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().top));
    assert.equal(bounds[0], bounds[1]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => {
      const [a, b] = document.querySelectorAll(".h5-pane");
      return a.getBoundingClientRect().bottom < b.getBoundingClientRect().top;
    });
    assert.ok(await menu.evaluate(n => n.getBoundingClientRect().bottom <= innerHeight));
    await menu.getByText("广州").click();
    assert.equal(await frame.locator(".city").innerText(), "广州");
    await state("Default");
    await state("Expanded");
    await menu.waitFor();
    assert.equal(await frame.locator(".city").innerText(), "上海");

    await writeFile(componentFile, "export const Other = () => null;");
    await page.getByText("找不到组件导出", { exact: true }).waitFor();
    assert.ok(await page.locator(".h5-compare img").isVisible());
    await writeFile(componentFile, 'export default function CitySelect() { throw Error("无法构造当前状态") }');
    await page.getByText("无法构造当前状态", { exact: true }).waitFor();
    await page.getByRole("button", { name: "重试" }).click();
    await page.getByText("实现运行失败", { exact: true }).waitFor();
    await rm(componentFile);
    await page.getByText("找不到实现模块 ./CitySelect.tsx").waitFor();
    await writeFile(componentFile, original);
    await menu.waitFor();
    assert.match(page.url(), /state=Expanded&view=comparison/);
    await tab("预览");
    assert.equal(await page.locator("iframe").count(), 0);
  } catch (error) {
    console.error(await page.locator("body").innerText());
    throw error;
  }
});
