// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Ivan Ovchinnikov (Neural Dreamer)
import { createDropdownField, openList } from "./choice.js";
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
        const { field, label } = createDropdownField();
        field.setAttribute("aria-label", ctx.tr("Theme switcher"));
        field.setAttribute("aria-expanded", "false");
        ctx.body.append(field);
        let menu, choices, selected, disabled;

        function update() {
            const available = ctx.prop("themes");
            choices = ctx.themes().filter(([id]) => Array.isArray(available) && available.includes(id));
            selected = choices.find(([id]) => id === ctx.activeTheme());
            disabled = !ctx.canChooseTheme() || !choices.length;
            label.textContent = selected?.[1] ?? ctx.tr(choices.length ? "Choose a theme" : "No themes selected");
            label.title = selected?.[1] ?? "";
            label.style.color = selected ? "" : "var(--ndk-faint)";
            field.tabIndex = disabled ? -1 : 0;
            field.setAttribute("aria-disabled", String(disabled));
            if (disabled) menu?.close();
        }

        function open() {
            if (disabled || menu) return;
            menu = openList({ ...ctx, onPopupClose() {
                menu = null;
                field.classList.remove("open");
                field.setAttribute("aria-expanded", "false");
                if (!disabled && document.activeElement === document.body) field.focus({ preventScroll: true });
            } }, field, {
                options: choices,
                current: selected,
                optionText: ([, name]) => name,
                splitPaths: false,
                onPick: ([id]) => ctx.chooseTheme(id),
            });
            field.classList.add("open");
            field.setAttribute("aria-expanded", "true");
        }

        field.addEventListener("click", open);
        field.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") { e.preventDefault(); open(); }
            e.stopPropagation();
        });
        update();
        return { update, destroy: () => menu?.close() };
    },
};
