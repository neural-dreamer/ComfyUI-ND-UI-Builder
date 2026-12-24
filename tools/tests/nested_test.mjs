// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source = readFileSync(new URL("../../js/ndui/nested.js", import.meta.url));
const { nestedTargets, partialPrompt } = await import("data:text/javascript;base64," + source.toString("base64"));
const target = { id: 5 }, graph = { nodes: [target] };
const inner = { nodes: [{ id: 4, subgraph: graph }] };
const branch = { id: 2, subgraph: inner };
const root = { nodes: [branch, { id: 5 }] };
assert.deepEqual(nestedTargets(root).get(target), { id: "2:4:5", disabled: false, ambiguous: false });
assert(!nestedTargets(root).has(root.nodes[1]));
for (const mode of [2, 4]) {
    branch.mode = mode;
    assert(nestedTargets(root).get(target).disabled);
}
branch.mode = 0;
root.nodes.push({ id: 3, subgraph: inner });
assert(nestedTargets(root).get(target).ambiguous);
assert(!nestedTargets({ nodes: [] }).has(target));
graph.nodes.push(branch);
assert.equal(nestedTargets(root).size, 0);
const id = "2:4:5";
const data = { workflow: { id: "copy" }, output: {
    [id]: { class_type: "PreviewAny", inputs: { source: ["2:4:7", 0] } },
    "2:4:7": { class_type: "Source", inputs: { value: ["1", 0] } },
    "1": { class_type: "Value", inputs: { value: 2 } },
    "5": { class_type: "SaveImage", inputs: {} }
} };
const old = structuredClone(data);
const out = partialPrompt(data, id, "PreviewAny", true);
assert.equal(out.target, id);
assert.deepEqual(Object.keys(out.data.output).sort(), ["1", id, "2:4:7"]);
assert.equal(out.data.workflow, data.workflow);
const proxy = partialPrompt(data, "2:4:7", "Source", false);
assert.deepEqual(proxy.data.output[proxy.target], { class_type: "NDUIRunTarget", inputs: { source: ["2:4:7", 0] } });
assert.equal(Object.keys(proxy.data.output).length, 3);
assert.throws(() => partialPrompt(data, "missing", "Value", true));
assert.throws(() => partialPrompt(data, id, "Value", true));
assert.deepEqual(data, old);
console.log("Nested run targets OK");
