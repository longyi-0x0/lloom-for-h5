import type { PreviewEvent, RenderRequest } from "./binding";
import type { PreviewComponent, mount } from "../react/runtime";

function send(message: PreviewEvent) {
  window.parent.postMessage(message, location.origin);
}

let disposed = false;
let unmount: (() => void) | undefined;
let current: number | undefined;
function fail(error: unknown, title = "实现运行失败") {
  if (!disposed && current !== undefined) send({
    type: "lloom:error", request: current, title,
    detail: error instanceof Error ? error.message : String(error),
  });
}

window.addEventListener("pagehide", () => {
  disposed = true;
  unmount?.();
});
window.addEventListener("error", event => fail(event.error ?? event.message));
window.addEventListener("unhandledrejection", event => fail(event.reason));
window.addEventListener("message", async (event: MessageEvent<RenderRequest>) => {
  if (event.source !== window.parent || event.origin !== location.origin ||
      event.data?.type !== "lloom:render" || current !== undefined || disposed) return;
  const input = event.data;
  current = input.request;
  try {
    const url = "/__lloom/react.js?" + new URLSearchParams({ module: input.modulePath });
    const runtime: { components: Record<string, PreviewComponent>; mount: typeof mount } = await import(/* @vite-ignore */ url);
    if (disposed) return;
    const { components } = runtime;
    if (!Object.hasOwn(components, input.exportName)) {
      fail(input.modulePath + " 未导出 " + input.exportName, "找不到组件导出");
      return;
    }
    unmount = runtime.mount(document.getElementById("root")!, components[input.exportName], input.args,
      () => send({ type: "lloom:ready", request: input.request }), fail);
  } catch (error) {
    fail(error);
  }
});
if (window.parent !== window) send({ type: "lloom:hello" });
