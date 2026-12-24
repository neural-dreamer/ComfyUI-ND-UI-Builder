// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Ivan Ovchinnikov (Neural Dreamer)
// ND UI mode — the pills of the top panel (the logo switch and the project button) and the page tabs that keep clear of them.
// Used by the mode (uimode.js) and by the ghost of the top panel in the editor (topghost.js): one place for the numbers.
// Navigation and toolbar items share one scale, independent of page widgets.
const panelScale = ui => ui.view.toolbar.scale / 100;
export function scaleControls(ui, logo, save, bar, tools) {
    const k = panelScale(ui);
    for (const button of [...logo.children, ...(save?.children ?? [])]) button.style.zoom = String(k);
    const side = ui.view.toolbar.corner[0];
    if (tools) {
        let reserved = 28;
        if (ui.view.logo.corner[0] === side) reserved += dims.logo + gapOf(ui);
        if (save && ui.view.save.show && ui.view.save.corner[0] === side) reserved += SAVE_W * k + gapOf(ui);
        tools.style.maxWidth = `max(0px, calc(100% - ${reserved}px))`;
        tools.style.overflowX = tools.scrollWidth > tools.clientWidth + 1 ? "auto" : "";
    }
    if (!bar.parentElement) return;
    bar.firstElementChild.style.zoom = String(k);
    bar.style.height = Math.round(34 * k) + "px";
    const available = bar.parentElement.clientWidth;
    const room = occupied(ui);
    const narrow = available - room.left - room.right < Math.min(320 * k, 440) + 28;
    if (narrow) {
        bar.style.left = "14px";
        bar.style.right = "14px";
        bar.style.maxWidth = "none";
        bar.style.transform = "none";
        bar.style[ui.view.tabs.pos === "top" ? "top" : "bottom"] = Math.ceil(22 + Math.max(34 * k, side === ui.view.tabs.pos[0] ? tools?.offsetHeight || 0 : 0)) + "px";
    } else if (ui.view.tabs.align === "center" && available - 2 * Math.max(room.left, room.right) < 320 * k) {
        bar.style.left = 14 + room.left + "px";
        bar.style.right = 14 + room.right + "px";
        bar.style.transform = "none";
        bar.style.maxWidth = "none";
    }
}
export const LOGO_W = 92;   // the width of the logo pill
export const SAVE_W = 65;   // the width of the project pill (disk + arrow)
export const UNLOAD_BTN = 34;   // the memory buttons: round, side by side with the gap of the panel
export const SWITCH_BTN = 34;  // the round switcher button that joins the logo pill when several workflows are open
/** the room between the buttons of the panel (a setting of the editor) */
export const gapOf = (u) => u.view.gap ?? 18;
/** the width of the logo group: the logo pill and, when several workflows are open, the switcher button after a gap */
export const logoWidth = (u, switcher) => LOGO_W * panelScale(u) + (switcher ? gapOf(u) + SWITCH_BTN * panelScale(u) : 0);
export const dims = { logo: LOGO_W };   // the width of the logo group now (the mode keeps it up to date)

/** the widths of the ComfyUI and Run items of the toolbar as they were last shown (px, on the screen); the mode keeps it up to date */
export const measured = new Map();
export function stripHeight(ui, side) {
    const tb = ui.view.toolbar;
    let height = Math.ceil(28 + Math.max(34, 34 * panelScale(ui)));
    if (tb.corner[0] === side) for (const item of tb.items) {
        if (item.kind !== "title") continue;
        const scale = tb.scale * item.scale / 10000;
        height = Math.max(height, Math.ceil(28 + (item.fontSize * 1.25 + 8) * scale + (tb.bg === "pill" ? 10 : 0)));
    }
    return height;
}
export const isPositionedTitle = (item) => item.kind === "title" && ["left", "center", "right"].includes(item.placement);
const toolbarItems = (u) => u.view.toolbar.items.filter(item => !isPositionedTitle(item));
export const toolbarOn = (u) => toolbarItems(u).length > 0;
/** the width of one item of the toolbar on the screen */
export function itemWidth(u, it) {
    const k = panelScale(u);
    if (it.kind === "title") return it.width * k * it.scale / 100;
    if (it.kind === "sep") return it.w * k;
    if (it.kind === "comfy") return measured.get(it.id) ?? 34 * k * it.scale / 100;
    if (it.kind === "run") return measured.get(it.id) ?? (it.width || 520) * k * it.scale / 100 * it.look.scale / 100;
    return UNLOAD_BTN * k * it.scale / 100;
}
/** the width of the whole toolbar: its items with the gap of the panel between them */
export function toolbarWidth(u) {
    const list = toolbarItems(u);
    return list.length ? list.reduce((w, it) => w + itemWidth(u, it), 0) + (list.length - 1) * gapOf(u) : 0;
}

/** px taken by the pills on the tabs' side of the window, at the left and at the right */
export function occupied(u) {
    const tabTop = u.view.tabs.pos === "top";
    const out = { left: 0, right: 0 };
    const gap = gapOf(u);
    const add = (corner, w) => { if ((corner[0] === "t") === tabTop) out[corner[1] === "l" ? "left" : "right"] += w + gap; };
    add(u.view.logo.corner, dims.logo);
    if (u.view.save.show) add(u.view.save.corner, SAVE_W * panelScale(u));
    if (toolbarOn(u)) add(u.view.toolbar.corner, toolbarWidth(u));
    return out;
}

/** the pills that share a corner stand in a row: the logo, then the project button, then the memory buttons */
function offsetIn(corner, u, upto) {
    let x = 14;
    const rows = [["logo", u.view.logo.corner, () => dims.logo], ["save", u.view.save.corner, () => (u.view.save.show ? SAVE_W * panelScale(u) : 0)], ["unload", u.view.toolbar.corner, () => toolbarWidth(u)]];
    for (const [name, c, w] of rows) {
        if (name === upto) break;
        const width = w();
        if (c === corner && width) x += width + gapOf(u);
    }
    return x;
}
function placeIn(node, kind, u) {
    const c = kind === "save" ? u.view.save.corner : u.view.toolbar.corner;
    node.dataset.corner = c;
    node.style.left = node.style.right = "";
    const x = offsetIn(c, u, kind);
    if (x !== 14) node.style[c[1] === "l" ? "left" : "right"] = `${x}px`;
}
/** puts the pill of the project next to the logo pill when they share a corner */
export const placeSave = (save, u) => placeIn(save, "save", u);
/** the same for the toolbar: after the logo and the project button of its corner */
export const placeUnload = (node, u) => placeIn(node, "unload", u);

/** positions the bar of the page tabs: top or bottom, left / centre / right, clear of the pills */
export function placeTabs(bar, u) {
    const t = u.view.tabs, o = occupied(u);
    bar.style.cssText = "";
    if (!t.show || u.pages.length < 2) bar.style.display = "none";
    bar.style[t.pos === "top" ? "top" : "bottom"] = "14px";
    if (t.align === "center") {
        const m = 14 + Math.max(o.left, o.right);
        bar.style.left = "50%"; bar.style.transform = "translateX(-50%)";
        bar.style.maxWidth = `calc(100% - ${2 * m}px)`;
    } else {
        bar.style[t.align] = `${14 + o[t.align]}px`;
        bar.style.maxWidth = `calc(100% - ${28 + o.left + o.right}px)`;
    }
    bar.dataset.pos = t.pos;
}

/** Places standalone titles in the free intervals on the toolbar's edge.
 * The ghost uses the same screen units, inside a scaled container. */
export function placeTitles(layer, u, blockers) {
    if (!layer.childElementCount) return 0;
    const side = u.view.toolbar.corner[0], edge = side === "t" ? "top" : "bottom";
    layer.dataset.side = side;
    const bounds = layer.getBoundingClientRect(), width = layer.offsetWidth;
    if (width < 28 || !bounds.width) return 0;
    const scale = bounds.width / width, gap = gapOf(u);
    let free = [[14, width - 14]], rowDepth = 0;
    const overflow = [];
    function reserve(start, end) {
        free = free.flatMap(([left, right]) => {
            if (end <= left || start >= right) return [[left, right]];
            return [[left, start], [end, right]].filter(([a, b]) => b > a);
        });
    }
    for (const node of blockers) {
        if (!node || (node.dataset.pos || node.dataset.corner?.[0])?.[0] !== side) continue;
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        reserve((rect.left - bounds.left) / scale - gap, (rect.right - bounds.left) / scale + gap);
        rowDepth = Math.max(rowDepth, (side === "t" ? rect.bottom - bounds.top : bounds.bottom - rect.top) / scale);
    }
    for (const title of layer.children) {
        const zoom = Number(title.style.zoom) || 1;
        const desired = Number(title.dataset.width) * zoom;
        const align = title.dataset.placement;
        const fit = free.filter(([a,b]) => b - a >= desired);
        let gaps = fit.length ? fit : free.filter(([a,b]) => b - a >= Math.min(desired, 120));
        if (align === "right") gaps = gaps.slice().reverse();
        if (align === "center") gaps = gaps.slice().sort(([a,b], [c,d]) => Math.abs(a+b-width) - Math.abs(c+d-width));
        const interval = gaps[0], [left, right] = interval || [14, width - 14];
        const w = Math.min(desired, right - left);
        const x = align === "left" ? left : align === "right" ? right - w : (left + right - w) / 2;
        title.style.width = `${w / zoom}px`;
        // CSS zoom scales the offsets on a title as well as its width.
        title.style.left = `${x / zoom}px`;
        if (interval) {
            title.style[edge] = `${14 / zoom}px`;
            reserve(x - gap, x + w + gap);
            rowDepth = Math.max(rowDepth, 14 + title.getBoundingClientRect().height / scale);
        } else {
            overflow.push({ title, zoom });
        }
    }
    for (const { title, zoom } of overflow) {
        title.style[edge] = `${Math.max(14, rowDepth + 8) / zoom}px`;
        rowDepth = Math.max(14, rowDepth + 8) + title.getBoundingClientRect().height / scale;
    }
    return Math.ceil(rowDepth);
}

/** which sides of the window carry a pill or the tabs */
export function sidesOf(u) {
    const t = u.view.tabs, tabsOn = t.show && u.pages.length > 1;
    const corners = [u.view.logo.corner, ...(u.view.save.show ? [u.view.save.corner] : []), ...(u.view.toolbar.items.length ? [u.view.toolbar.corner] : [])];
    return { top: corners.some((c) => c[0] === "t") || (tabsOn && t.pos === "top"), bottom: corners.some((c) => c[0] === "b") || (tabsOn && t.pos === "bottom") };
}

// Measure the finished rows, including wrapped tabs and displaced titles.
// Return distances in the panel's own units even inside the scaled editor.
export function barInsets(container, ui, nodes, titles) {
    const box = container.getBoundingClientRect();
    const k = box.width / container.clientWidth || 1;
    const edges = { top: 0, bottom: 0 };
    for (const node of [...nodes, ...titles.children]) {
        if (!node) continue;
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        const side = node.dataset.pos || node.dataset.corner || ui.view.toolbar.corner;
        if (side.startsWith("t")) edges.top = Math.max(edges.top, Math.ceil((rect.bottom - box.top) / k) + 8);
        else edges.bottom = Math.max(edges.bottom, Math.ceil((box.bottom - rect.top) / k) + 8);
    }
    return edges;
}
