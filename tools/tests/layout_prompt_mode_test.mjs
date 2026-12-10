// SPDX-License-Identifier: AGPL-3.0-only
// Headless check of the "output mode" switch of the Layout Prompt widget (no browser, no ComfyUI):
//   node tools/tests/layout_prompt_mode_test.mjs
// ComfyUI's scripts/app.js is replaced by a stub and a tiny fake DOM is installed before the widget is imported.
import { register } from "node:module";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
register("data:text/javascript," + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (/\\/scripts\\/\\w+\\.js$/.test(spec)) return { url: "data:text/javascript," + encodeURIComponent("const h=new Proxy({},{get:()=>()=>{}});export const app=new Proxy({graph:null,canvas:null},{get:(t,k)=>k in t?t[k]:h});export const api=new Proxy({},{get:()=>()=>{}});export default {}"), shortCircuit: true };
  return next(spec, ctx);
}`), import.meta.url);

class Cls { constructor(set) { this.s = set; } toggle(n, on) { on ? this.s.add(n) : this.s.delete(n); } }
class El {
    constructor(tag) { this.tag = tag; this.children = []; this.style = {}; this.attrs = {}; this.set = new Set(); this.classList = new Cls(this.set); this.listeners = {}; this.parent = null; this.textContent = ""; }
    set className(v) { this.set.clear(); v.split(/\s+/).filter(Boolean).forEach((c) => this.set.add(c)); }
    get className() { return [...this.set].join(" "); }
    append(...n) { for (const c of n) { if (typeof c === "string") continue; c.parent = this; this.children.push(c); } }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); }
    setAttribute(k, v) { this.attrs[k] = v; }
    addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
    click() { (this.listeners.click || []).forEach((f) => f({})); }
}
globalThis.document = { createElement: (t) => new El(t), createElementNS: (_, t) => new El(t), head: new El("head"), body: new El("body"), addEventListener() {}, querySelector: () => null };
globalThis.window = globalThis;
globalThis.localStorage = { getItem: () => null, setItem() {} };

const { layoutPrompt, outputFormatOf } = await import(pathToFileURL(path.join(root, "js/ndui/widgets/layout_prompt.js")).href);

let failed = 0;
const test = (name, fn) => { try { fn(); console.log("PASS " + name); } catch (e) { failed++; console.log("FAIL " + name + "\n  " + e.message); } };

const combo = (value, values = ["MOSS-Image", "Ideogram 4.6"]) => ({ name: "output_mode", type: "combo", value, options: { values }, callback() { this.called = (this.called || 0) + 1; } });
const node = (widgets, extra = {}) => ({ id: 7, comfyClass: "NDLayoutPrompt", widgets, inputs: [], ...extra });

test("old node without output_mode: no selector info", () => {
    assert.equal(outputFormatOf(node([{ name: "width", type: "number", value: 1024, options: {} }])), null);
});
test("other node class is ignored", () => {
    assert.equal(outputFormatOf({ comfyClass: "KSampler", widgets: [combo("MOSS-Image")] }), null);
});
test("new node: options and value are read from the widget", () => {
    const info = outputFormatOf(node([combo("Ideogram 4.6")]));
    assert.deepEqual(info.options, ["MOSS-Image", "Ideogram 4.6"]);
    assert.equal(info.value, "Ideogram 4.6");
    assert.equal(info.linked, false);
});
test("widget is declared and watch key follows the mode", () => {
    const w = combo("MOSS-Image"), n = node([w]);
    const a = layoutPrompt.slots[0].watch(n);
    w.value = "Ideogram 4.6";
    assert.notEqual(a, layoutPrompt.slots[0].watch(n));
    assert.ok(layoutPrompt.props.some((p) => p.id === "showOutputFormat" && p.def === true));
});

// mount the widget with a fake context
function mount(n, props = {}) {
    const body = new El("div");
    let mounted = 0;
    n.ndApi = { kind: "layout-prompt", version: 1, mountEditor(host) { mounted++; const root = new El("div"); host.append(root); return { destroy() { root.remove(); }, localize() {}, resize() {}, setPreferences() {} }; } };
    const ctx = {
        body, lang: () => "en", tr: (s) => s,
        prop: (id) => (id in props ? props[id] : layoutPrompt.props.find((p) => p.id === id)?.def),
        setProp() {}, info: () => ({ bound: true, node: n }),
    };
    const api = layoutPrompt.mount(ctx);
    const bar = body.children[0].children[0];
    return { api, bar, ctx, mounted: () => mounted };
}
test("selector shows both modes, marks the current one and writes the node widget", () => {
    const w = combo("MOSS-Image"), n = node([w]);
    const { bar, api } = mount(n);
    assert.notEqual(bar.style.display, "none");
    assert.deepEqual(bar.children.map((b) => b.textContent), ["MOSS-Image", "Ideogram 4.6"]);
    assert.deepEqual(bar.children.map((b) => b.set.has("on")), [true, false]);
    bar.children[1].click();
    assert.equal(w.value, "Ideogram 4.6");
    assert.equal(w.called, 1);
    assert.deepEqual(bar.children.map((b) => b.set.has("on")), [false, true]);
    // changed from the graph side: update() refreshes the highlight
    w.value = "MOSS-Image"; api.update();
    assert.deepEqual(bar.children.map((b) => b.set.has("on")), [true, false]);
});
test("selector is hidden for an old node and when the property is off", () => {
    assert.equal(mount(node([])).bar.style.display, "none");
    assert.equal(mount(node([combo("MOSS-Image")]), { showOutputFormat: false }).bar.style.display, "none");
});
test("a wired mode is shown disabled and is not written", () => {
    const w = combo("Ideogram 4.6");
    const n = node([w], { inputs: [{ widget: { name: "output_mode" }, link: 5 }], isInputConnected: () => true });
    const { bar } = mount(n);
    assert.ok(bar.children.every((b) => b.disabled === true));
    bar.children[0].click();
    assert.equal(w.value, "Ideogram 4.6");
});
test("editor is mounted once per update cycle (no remount on mode change)", () => {
    const w = combo("MOSS-Image"), n = node([w]);
    const m = mount(n);
    m.bar.children[1].click(); m.api.update();
    assert.equal(m.mounted(), 1);
});
process.exit(failed ? 1 : 0);
