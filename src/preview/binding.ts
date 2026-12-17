import type { GallerySelection } from "@lonyi/lloom-ui/gallery";

export function isModulePath(path: string) {
  return path.startsWith("./") && !/[:\\?#\u0000-\u001f]/u.test(path) &&
    path.slice(2).split("/").every(part => part && part !== "." && part !== "..") &&
    /\.(?:[cm]?[jt]s|[jt]sx)$/i.test(path);
}

export function hasImplementation({ component }: GallerySelection) {
  return component.annotations?.some(a => a.name === "implementation") ?? false;
}

export function binding({ component, state }: GallerySelection) {
  const keys = component.annotations?.filter(a => a.name === "implementation") ?? [];
  const reference = keys[0]?.argument;
  const match = typeof reference === "string" && /^react:(.+)#([$\p{ID_Start}][$\p{ID_Continue}]*)$/u.exec(reference);
  if (keys.length !== 1 || !match || !isModulePath(match[1]))
    throw new Error('@implementation 需要使用 react:./路径#导出名');
  const inputs = state?.annotations?.filter(a => a.name === "args") ?? [];
  const args = inputs.length ? inputs[0].argument : {};
  if (inputs.length > 1 || !args || typeof args !== "object" || Array.isArray(args))
    throw new Error("@args 必须是单个 JSON 对象");
  return { modulePath: match[1], exportName: match[2], args };
}

export type Binding = ReturnType<typeof binding>;
export type RenderRequest = Binding & { type: "lloom:render"; request: number };
export type PreviewEvent =
  | { type: "lloom:hello" }
  | { type: "lloom:ready"; request: number }
  | { type: "lloom:error"; request: number; title: string; detail: string };
