import { mountGallery, type GalleryCatalog } from "@lonyi/lloom-ui/gallery";
import "@lonyi/lloom-ui/gallery.css";
import "@lonyi/lloom-ui/ui.css";
import "./styles.css";
import { implementation, comparison } from "./preview/views";

const footer = document.createElement("footer");
const project = document.createElement("span");
const rescan = document.createElement("button");
rescan.className = "control";
rescan.textContent = "重新扫描";
rescan.onclick = () => refresh(true);
footer.hidden = true;
footer.append(project, rescan);

const gallery = mountGallery(document.querySelector<HTMLElement>("#gallery")!, {
  footer,
  views: [implementation, comparison],
  diagnosticsLabel: "扫描诊断",
  emptyMessage: { title: "画廊里还没有组件", detail: "在 Region 前添加 @gallery，保存后自动刷新。" },
  navigation: {
    read: () => location.hash,
    go(hash, replace) {
      if (replace) history.replaceState(null, "", hash);
      else location.hash = hash;
    },
    subscribe(callback) {
      window.addEventListener("hashchange", callback);
      return () => window.removeEventListener("hashchange", callback);
    },
    shareUrl: hash => new URL(hash, location.href).href,
    scroll(content) {
      if (matchMedia("(max-width: 760px)").matches) content.scrollIntoView();
      else window.scrollTo(0, 0);
    },
  },
});

let pending: AbortController | undefined;
async function refresh(manual = false) {
  pending?.abort();
  const request = pending = new AbortController();
  rescan.disabled = true;
  try {
    const response = await fetch("/__lloom/catalog" + (manual ? "?rescan" : ""), { signal: request.signal });
    if (!response.ok) throw new Error(response.statusText);
    const data: { project: string; catalog: GalleryCatalog } = await response.json();
    if (request.signal.aborted) return;
    project.textContent = project.title = data.project;
    footer.hidden = false;
    gallery.update(data.catalog, { resetMissingSelection: true });
  } catch (error) {
    if (request.signal.aborted) return;
    console.error(error);
    footer.hidden = true;
    const retry = document.createElement("button");
    retry.className = "control";
    retry.textContent = "重试";
    retry.onclick = () => refresh(true);
    gallery.showMessage({ title: "无法读取项目", detail: "请检查项目目录和开发服务器。", icon: "folder", action: retry });
  } finally {
    if (!request.signal.aborted) rescan.disabled = false;
  }
}

gallery.showMessage({ title: "正在扫描组件…", icon: "refresh", busy: true });
import.meta.hot?.on("lloom:changed", () => refresh());
import.meta.hot?.dispose(() => {
  pending?.abort();
  gallery.destroy();
});
void refresh();
