// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Ivan Ovchinnikov (Neural Dreamer)
import { el, icon } from "./util.js";
import { createDropdownField, openList } from "./choice.js";
import { createPromptField } from "./text.js";

const NODE = "NDLayoutPrompt";
export const isLayoutPromptNode = (node) => (node?.comfyClass || node?.type) === NODE;

export const layoutPrompt = {
    type: "layoutprompt", label: "Layout Prompt", icon: "crosshair", group: "Inputs", fill: true,
    slots: [{
        id: "node", label: "ND Layout Prompt node", data: "layoutprompt", accepts: [NODE], required: true,
        empty: "No ND Layout Prompt node linked yet. Pick it on the canvas.",
        watch: (node) => [node.id, isLayoutPromptNode(node), node.ndApi?.version].join("|"),
    }],
    size: { w: 460, h: 520, minW: 245, minH: 260 },
    props: [
        { id: "showResolution", kind: "bool", label: "Show resolution", def: false, hint: "Show width and height in the layout editor." },
        { id: "showBackgroundToggle", kind: "bool", label: "Show background toggle", def: false, hint: "Show the background on/off switch when an image is connected." },
    ],
    mount(ctx) {
        let current = null;
        let view = null;
        let message = null;

        function clear() {
            view?.destroy();
            view = null;
            current = null;
            message?.remove();
            message = null;
        }

        function note(text, warn = false) {
            clear();
            message = el("div", warn ? "ndk-lr-empty warn" : "ndk-lr-empty");
            message.append(icon(warn ? "warning" : "crosshair", 18), el("span", "", text));
            ctx.body.append(message);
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
            if (api === current) {
                if (view.setPreferences) view.setPreferences(preferences);
                else view.setShowDimensions?.(preferences.showDimensions);
                view.localize();
                return;
            }
            clear();
            view = api.mountEditor(ctx.body, {
                ...preferences, panel: true, lang: ctx.lang, openMenu, icon,
                createDropdown: createDropdownField, createPrompt: createPromptField,
                onBackgroundChange: (visible) => ctx.setProp("backgroundVisible", visible),
                onFieldHeight: (key, height) => ctx.setProp("fieldHeights", { ...ctx.prop("fieldHeights"), [key]: height }),
            });
            current = api;
        }

        update();
        return { update, resize: () => view?.resize(), destroy: clear };
    },
};
