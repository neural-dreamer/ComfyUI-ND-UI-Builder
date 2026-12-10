// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Ivan Ovchinnikov (Neural Dreamer)
import { el, icon } from "./util.js";
import { createDropdownField, openList } from "./choice.js";
import { createPromptField } from "./text.js";
import { paramByName, paramState, valuesOf, writeParam, touchWorkflow } from "../sources.js";

const NODE = "NDLayoutPrompt";
export const isLayoutPromptNode = (node) => (node?.comfyClass || node?.type) === NODE;

// The "output_mode" combo of the node (Neural Dreamer Nodes with the Ideogram 4.6 mode): "MOSS-Image" or "Ideogram 4.6".
// Only the format of the text on the "prompt" output depends on it. The boxes of the editor are saved by the node in its own
// normalized space and never change with the mode, so the panel draws them the same way in both modes.
// Older nodes have no such widget: null, and the selector stays hidden.
const FORMAT = "output_mode";
export function outputFormatOf(node) {
    const param = isLayoutPromptNode(node) ? paramByName(node, FORMAT) : null;
    if (!param || param.ptype !== "COMBO") return null;
    const options = valuesOf(param.widget, node).map(String);
    if (!options.length) return null;
    return { param, options, value: String(param.widget.value ?? ""), linked: paramState(param).linked };
}

export const layoutPrompt = {
    type: "layoutprompt", label: "Layout Prompt", icon: "crosshair", group: "Inputs", fill: true,
    slots: [{
        id: "node", label: "ND Layout Prompt node", data: "layoutprompt", accepts: [NODE], required: true,
        empty: "No ND Layout Prompt node linked yet. Pick it on the canvas.",
        watch: (node) => [node.id, isLayoutPromptNode(node), node.ndApi?.version, outputFormatOf(node)?.value].join("|"),
    }],
    size: { w: 460, h: 520, minW: 245, minH: 260 },
    props: [
        { id: "showResolution", kind: "bool", label: "Show resolution", def: false, hint: "Show width and height in the layout editor." },
        { id: "showBackgroundToggle", kind: "bool", label: "Show background toggle", def: false, hint: "Show the background on/off switch when an image is connected." },
        { id: "showOutputFormat", kind: "bool", label: "Show output format", def: true, hint: "Show the prompt format switch (MOSS-Image or Ideogram 4.6) above the editor. Needs a node with the output_mode setting." },
    ],
    mount(ctx) {
        let current = null;
        let view = null;
        let message = null;

        // The editor lives in `host`; the output format switch sits above it in `bar` (hidden when it does not apply).
        const shell = el("div");
        shell.style.cssText = "display:flex;flex-direction:column;gap:6px;height:100%;min-height:0";
        const bar = el("div", "ndk-seg");
        bar.setAttribute("role", "radiogroup");
        bar.style.cssText = "flex:0 0 auto;display:none";
        const host = el("div");
        host.style.cssText = "flex:1 1 auto;min-height:0";
        shell.append(bar, host);
        ctx.body.append(shell);
        let barKey = "";

        function syncFormat(node) {
            const info = node && ctx.prop("showOutputFormat") !== false ? outputFormatOf(node) : null;
            if (!info) { bar.style.display = "none"; barKey = ""; return; }
            bar.style.display = "";
            const key = JSON.stringify(info.options);
            if (key !== barKey) {
                barKey = key;
                bar.textContent = "";
                for (const option of info.options) {
                    const button = el("button", "", option);
                    button.type = "button";
                    button.title = option;
                    button.setAttribute("role", "radio");
                    button.addEventListener("click", () => {
                        const now = outputFormatOf(node);
                        if (!now || now.linked || now.value === option) return;
                        writeParam(now.param, option);
                        touchWorkflow();
                        syncFormat(node);
                    });
                    bar.append(button);
                }
            }
            bar.title = info.linked
                ? ctx.tr("The output format is set by a wire")
                : ctx.tr("Prompt format: MOSS-Image uses pixel boxes counted from the canvas center, Ideogram 4.6 uses 0–1000 boxes counted from the top-left corner");
            bar.style.opacity = info.linked ? "0.5" : "";
            [...bar.children].forEach((button, index) => {
                const on = info.options[index] === info.value;
                button.classList.toggle("on", on);
                button.setAttribute("aria-checked", String(on));
                button.disabled = info.linked;
            });
        }

        function clear() {
            view?.destroy();
            view = null;
            current = null;
            message?.remove();
            message = null;
        }

        function note(text, warn = false) {
            clear();
            syncFormat(null);
            message = el("div", warn ? "ndk-lr-empty warn" : "ndk-lr-empty");
            message.append(icon(warn ? "warning" : "crosshair", 18), el("span", "", text));
            host.append(message);
        }

        function openMenu(anchor, { items, current, onPick, onClose, onReorder, decorateLayerRow, dragLayer, layoutIcon }) {
            let entries = new Map(items.map((item) => [item.label, item]));
            const lifetime = new AbortController();
            const layerRows = onReorder ? {
                decorate(row, label) {
                    const item = entries.get(label);
                    if (item.locked) row.append(layoutIcon("lock", 13));
                    decorateLayerRow(row, item.value);
                },
                start(event, list, label, close) {
                    dragLayer(event, list, entries.get(label).value, close, onPick, onReorder, lifetime.signal);
                },
            } : undefined;
            const list = openList({ ...ctx, onPopupClose() { lifetime.abort(); onClose(); } }, anchor, {
                layerRows,
                options: [...entries.keys()],
                splitPaths: false,
                current: items.find((item) => item.value === current)?.label,
                onPick: (label) => onPick(entries.get(label).value),
                prefix(label) {
                    const color = entries.get(label)?.color;
                    if (!color) return null;
                    const dot = el("span", "nd-layout-menu-dot");
                    dot.style.setProperty("--nd-layout-color", color);
                    return dot;
                },
            });
            return { ...list, update(next, selection) {
                entries = new Map(next.map((item) => [item.label, item]));
                list.updateLayers?.([...entries.keys()], next.find((item) => item.value === selection)?.label);
            } };
        }

        function update() {
            const slot = ctx.info("node");
            if (!slot.bound) return note(ctx.tr("Bind an ND Layout Prompt node from Neural Dreamer Nodes 1.6.0 or newer"));
            if (slot.lost || !slot.node) return note(ctx.tr("The node is gone. Bind it again."), true);
            if (!isLayoutPromptNode(slot.node)) return note(ctx.tr("This node is not an ND Layout Prompt"), true);
            const api = slot.node.ndApi;
            if (api?.kind !== "layout-prompt" || !(api.version >= 1) || typeof api.mountEditor !== "function") {
                return note(ctx.tr("Update Neural Dreamer Nodes to 1.6.0 or newer to use Layout Prompt"), true);
            }
            const preferences = {
                showDimensions: ctx.prop("showResolution") === true,
                showBackgroundToggle: ctx.prop("showBackgroundToggle") === true,
                backgroundVisible: ctx.prop("backgroundVisible") !== false,
                fieldHeights: { scene: 52, box: 52, ...ctx.prop("fieldHeights") },
            };
            syncFormat(slot.node);
            if (api === current) {
                if (view.setPreferences) view.setPreferences(preferences);
                else view.setShowDimensions?.(preferences.showDimensions);
                view.localize();
                return;
            }
            clear();
            view = api.mountEditor(host, {
                ...preferences, panel: true, lang: ctx.lang, openMenu, icon,
                createDropdown: createDropdownField, createPrompt: createPromptField,
                onBackgroundChange: (visible) => ctx.setProp("backgroundVisible", visible),
                onFieldHeight: (key, height) => ctx.setProp("fieldHeights", { ...ctx.prop("fieldHeights"), [key]: height }),
            });
            current = api;
        }

        update();
        return { update, resize: () => view?.resize(), destroy() { clear(); shell.remove(); } };
    },
};
