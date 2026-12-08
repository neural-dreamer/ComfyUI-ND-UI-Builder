// SPDX-License-Identifier: AGPL-3.0-only
import { nodeembed } from "./nodeembed.js";
import { allNodes } from "../sources.js";
import { resolveSlot } from "../bind.js";
import { tokensOf, varsFor } from "../kit.js";

const panels = new Map([
    ["h3rl-media-loader", "ndml_panel"],
    ["h3rl-refmod-stack", "ndmr_panel"],
    ["h3rl-refpack-stack", "ndrp_panel"],
]);
export const isH3Loader = node => panels.has(node?.ndApi?.kind);

export const h3loader = {
    ...nodeembed, type: "h3loader", label: "H3 Reference Loader", inspect: undefined,
    slots: [{ ...nodeembed.slots[0], data: "h3loader" }],
    props: [...nodeembed.props.filter(p => ["fit", "zoom", "interact"].includes(p.id)),
        { id: "packTheme", kind: "bool", label: "Apply accent to the H3 pack", def: false }],
    mount(ctx) {
        const info = id => {
            const slot = ctx.info(id);
            return isH3Loader(slot.node) ? slot : { ...slot, node: null, lost: slot.bound };
        };
        return nodeembed.mount({ ...ctx, info, prop(id) {
            if (id === "part") return panels.get(info("node").node?.ndApi.kind);
            if (id === "colors") return "off";
            return ctx.prop(id);
        } });
    },
};

// The pack opens some editors on document.body. Scope the inherited accent to pack roots.
export function h3PackTheme(ui) {
    const widget = ui.widgets.find(w => w.type === "h3loader" && w.props?.packTheme && !w.hidden &&
        isH3Loader(resolveSlot(ui, w, "node", h3loader.slots[0]).node));
    if (!widget) return () => {};
    const vars = varsFor(tokensOf(ui), ui.kit, widget.look);
    const accents = Object.fromEntries(["--ndk-accent", "--ndk-accent2", "--ndk-on-accent"].map(k => [k, vars[k]]));
    const sheet = document.createElement("style");
    document.head.append(sheet);
    sheet.sheet.insertRule(".ndh3rl-root {}");
    const rule = sheet.sheet.cssRules[0].style;
    for (const [key, value] of Object.entries(accents)) rule.setProperty(key, value);
    const previous = new Map();
    for (const node of allNodes()) {
        const api = node.ndApi;
        if (!api?.kind?.startsWith("h3rl-") || !api.setTheme || previous.has(api)) continue;
        previous.set(api, api.theme);
        api.setTheme({ ...api.theme, ...accents });
    }
    return () => {
        sheet.remove();
        for (const [api, theme] of previous) api.setTheme(theme);
    };
}
