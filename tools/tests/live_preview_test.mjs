// SPDX-License-Identifier: AGPL-3.0-only
// Exercise graph registration and queue metadata without a browser or running ComfyUI.
import assert from "node:assert/strict";
import { register } from "node:module";

const stubs = {
    "app.js": "export const app = globalThis.app",
    "api.js": "export const api = globalThis.api",
    "dom.js": "export const bindCanvasNavigation = () => {}",
    "events.js": `
        export const events = { live: new Map(), run: {} }, startEvents = () => {}, subscribe = () => () => {};
        export const BRIDGE_CLASS = 'NDUILiveBridge', isBridgeNode = n => n?.type === BRIDGE_CLASS;
        export const execIdOf = n => String(n.id), bridgeFor = n => n, bridgeHasAudio = () => false, dbg = () => {};
    `,
    "bind.js": "export const resolveSlot = (_, widget) => widget",
    "host.js": "export const workflowHost = () => ({ tr: s => s, subscribe: () => () => {} })",
    "kit.js": "export const tokensOf = () => ({})",
};
register("data:text/javascript," + encodeURIComponent(`
    const stubs = ${JSON.stringify(stubs)};
    export async function resolve(spec, ctx, next) {
        const code = stubs[spec.split('/').pop()];
        if (code) return { url: 'data:text/javascript,' + encodeURIComponent(code), shortCircuit: true };
        return next(spec, ctx);
    }
`), import.meta.url);

const graph = {}, ds = { visible_area: [0, 0, 600, 400] };
Object.assign(globalThis, {
    app: { canvas: { graph, ds } },
    api: { queuePrompt: (_, data, options) => ({ data, options }) },
    document: Object.assign(new EventTarget(), {
        documentElement: { classList: { contains: () => false } },
        getElementById: () => ({}), querySelector: () => null,
    }),
    window: new EventTarget(), ImageDecoder: class {}, Path2D: class {},
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
});
const { installLiveMark, setLivePanel } = await import("../../js/ndui/live_mark.js");
const { setupLivePreview } = await import("../../js/ndui/live_preview_node.js");
installLiveMark();
function make(id, left) {
    const bridge = { id, graph, type: "NDUILiveBridge", mode: 0 };
    const node = { graph, input: bridge, getInputNode() { return this.input; },
        properties: { liveOn: true }, flags: {}, mode: 0, pos: [left, 0], size: [350, 300] };
    setupLivePreview(node);
    return { node, bridge };
}
const a = make(1, 800), b = make(2, 1600);
function check(first, second, mute = false) {
    const output = [null, 1, 2].map(() => ({ class_type: "NDUILiveBridge", _meta: { title: "bridge" } }));
    const { options } = api.queuePrompt(0, { output }, { previewMethod: "auto" });
    assert.deepEqual(output.map(n => n._meta.ndui_live), [false, first, second]);
    assert.equal(output[1]._meta.title, "bridge");
    assert.equal(options.previewMethod, mute ? "none" : "auto");
}
try {
    check(true, true);
    ds.visible_area[0] = 800;
    check(true, true, true);
    a.node.properties.liveOn = false;
    check(false, true);
    a.node.properties.liveOn = true;
    a.node.flags.collapsed = true;
    check(false, true);
    a.node.flags.collapsed = false;
    ds.visible_area[0] = 0;
    for (const target of [a.node, a.bridge]) {
        for (const mode of [2, 4]) {
            target.mode = mode;
            check(false, true);
        }
        target.mode = 0;
    }
    a.node.input = null;
    check(false, true);
    a.node.input = a.bridge;
    check(true, true);
    app.canvas.graph = {};
    check(false, false);
    app.canvas.graph = graph;
    const widget = { type: "videoplayer", props: { live: true }, node: b.bridge };
    setLivePanel({ ui: { widgets: [widget] } });
    check(false, true);
    widget.props.liveOn = false;
    check(false, false);
    setLivePanel(null);
    check(true, true);
} finally {
    a.node.__ndLivePreviewDispose();
    b.node.__ndLivePreviewDispose();
}
check(false, false);
console.log("Live Preview queue flags OK");
