// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Ivan Ovchinnikov (Neural Dreamer)
import { el } from "./util.js";
import { THEMES } from "../kit.js";

export function themeChoices(ui, tr) {
    return [
        ...THEMES.map(t => [t.id, tr(t.label)]),
        ["frost", tr("Frost")],
        ...ui.themePresets.map(t => [t.id, t.name]),
    ];
}

export const themeSwitch = {
    type: "themeswitch", label: "Theme switcher", icon: "sliders", group: "Layout",
    slots: [],
    size: { w: 260, h: 62, minW: 100, minH: 36 },
    props: [{ id: "themes", kind: "themes", label: "Available themes" }],
    mount(ctx) {
        const select = el("select", "ndk-input ndk-theme-select");
        select.setAttribute("aria-label", ctx.tr("Theme switcher"));
        ctx.body.append(select);
        let signature;
        function update() {
            const available = ctx.prop("themes");
            const choices = ctx.themes().filter(([id]) => Array.isArray(available) && available.includes(id));
            const key = JSON.stringify(choices);
            if (key !== signature) {
                signature = key;
                const prompt = el("option", "", ctx.tr(choices.length ? "Choose a theme" : "No themes selected"));
                prompt.disabled = true;
                prompt.hidden = true;
                prompt.value = "";
                select.replaceChildren(prompt);
                for (const [id, label] of choices) {
                    const option = el("option", "", label);
                    option.value = id;
                    select.append(option);
                }
            }
            select.value = ctx.activeTheme();
            if (select.selectedIndex < 0) select.value = "";
            select.disabled = !ctx.canChooseTheme() || !choices.length;
        }
        select.addEventListener("change", () => { if (select.value) ctx.chooseTheme(select.value); });
        select.addEventListener("keydown", e => e.stopPropagation());
        update();
        return { update };
    },
};
