import type { GalleryExtensionView, GallerySelection } from "@lonyi/lloom-ui/gallery";
import { createSvgImage } from "@lonyi/lloom-ui/stage";
import { binding, hasImplementation, type PreviewEvent, type RenderRequest } from "./binding";
import "./views.css";

function element(tag: string, className: string, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function pane(container: HTMLElement, title: string, { component }: GallerySelection) {
  const section = element("section", "h5-pane");
  const header = element("div", "h5-heading");
  header.append(element("strong", "", title));
  if (component.width && component.height)
    header.append(element("span", "muted", component.width + " × " + component.height));
  const surface = element("div", "h5-surface");
  section.append(header, surface);
  container.append(section);
  return surface;
}

let serial = 0;
function run(surface: HTMLElement, selection: GallerySelection, signal: AbortSignal) {
  let stop = () => {};
  function showError(title: string, detail: string) {
    stop();
    const retry = element("button", "control", "重试");
    retry.onclick = start;
    const notice = element("div", "h5-error");
    notice.setAttribute("role", "alert");
    notice.append(element("strong", "", title), element("p", "muted", detail), retry);
    surface.replaceChildren(notice);
  }

  function start() {
    if (signal.aborted) return;
    const request = ++serial;
    let input: RenderRequest;
    try {
      input = { ...binding(selection), request, type: "lloom:render" };
    } catch (error) {
      showError("无法构造当前状态", (error as Error).message);
      return;
    }
    const frame = document.createElement("iframe");
    frame.title = input.exportName + " · React";
    frame.src = "/preview.html";
    frame.style.visibility = "hidden";
    const loading = element("div", "h5-pending", "正在加载实现…");
    loading.setAttribute("role", "status");
    const timeout = setTimeout(() => showError("实现运行失败", "加载超时"), 15000);
    function receive(event: MessageEvent<PreviewEvent>) {
      if (signal.aborted || event.source !== frame.contentWindow || event.origin !== location.origin) return;
      const data = event.data;
      if (data?.type === "lloom:hello") {
        frame.contentWindow?.postMessage(input, location.origin);
      } else if (data?.request === request) {
        clearTimeout(timeout);
        if (data.type === "lloom:ready") {
          loading.remove();
          frame.style.visibility = "visible";
        } else if (data.type === "lloom:error") {
          showError(data.title, data.detail);
        }
      }
    }
    window.addEventListener("message", receive);
    stop = () => {
      clearTimeout(timeout);
      window.removeEventListener("message", receive);
      frame.remove();
    };
    surface.replaceChildren(loading, frame);
  }
  start();
  return () => stop();
}

export const implementation: GalleryExtensionView = {
  id: "implementation", label: "实现", available: hasImplementation,
  mount(container, selection, signal) {
    container.classList.add("h5-views");
    return run(pane(container, "React", selection), selection, signal);
  },
};

export const comparison: GalleryExtensionView = {
  id: "comparison", label: "对照", available: hasImplementation,
  mount(container, selection, signal) {
    container.classList.add("h5-views", "h5-compare");
    const design = pane(container, "设计稿", selection);
    const { preview, component, state } = selection;
    if (preview) design.append(createSvgImage(document, preview.markup, state?.name ?? component.name));
    else design.textContent = state?.problem ?? component.problem ?? "无法预览设计稿";
    return run(pane(container, "React", selection), selection, signal);
  },
};
