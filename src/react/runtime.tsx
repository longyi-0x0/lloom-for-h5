import { createElement, useLayoutEffect, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import type { Binding } from "../preview/binding";

export type PreviewComponent = ComponentType<Binding["args"]>;

export function mount(
  host: HTMLElement, component: PreviewComponent, props: Binding["args"],
  ready: () => void, fail: (error: unknown) => void,
) {
  const root = createRoot(host, { onUncaughtError: error => fail(error) });
  function Component() {
    useLayoutEffect(ready, []);
    return createElement(component, props);
  }
  root.render(<Component />);
  return () => root.unmount();
}
