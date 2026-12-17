import assert from "node:assert/strict";
import { test } from "node:test";
import { scanProject } from "@lonyi/lloom-ui/gallery-catalog";
import { binding, hasImplementation } from "../src/preview/binding";

function selection(annotations: string, state = "") {
  const source = "@gallery " + annotations + " region Demo (20, 20) { layer Main {} " + state + " }";
  const { components: [component] } = scanProject([{ path: "demo.lloom", source }]);
  return { component, state: component.states[0] };
}

test("binding resolves named and default exports and preserves props", () => {
  assert.equal(hasImplementation(selection("")), false);
  assert.deepEqual(binding(selection('@implementation("react:./src/components/Button.tsx#Button")')), {
    modulePath: "./src/components/Button.tsx", exportName: "Button", args: {},
  });
  const data = binding(selection('@implementation("react:./src/components/Button.tsx#Button")', '@args({"data":[1,null]}) state Default { Main }'));
  assert.equal(binding(selection('@implementation("react:./Button.tsx#default")')).exportName, "default");
  assert.deepEqual(data.args, { data: [1, null] });
});

test("invalid bindings are isolated from the design preview", () => {
  for (const invalid of ['@implementation(" ")', '@implementation({})', '@implementation("react:./X.tsx#X") @implementation("react:./Y.tsx#Y")', '@implementation("react:../Button.tsx#Button")', '@implementation("react:./Button.tsx")', '@implementation("vue:./Button.tsx#Button")'])
    assert.throws(() => binding(selection(invalid)), /implementation/);
  for (const invalid of ['@args', '@args("text")', '@args({}) @args({})']) {
    const data = selection('@implementation("react:./X.tsx#X")', invalid + " state A { Main }");
    assert.ok(data.state.preview);
    assert.throws(() => binding(data), /args/);
  }
});
