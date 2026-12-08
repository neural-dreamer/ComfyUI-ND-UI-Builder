// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Ivan Ovchinnikov (Neural Dreamer)
import { el, popup } from "./util.js";

const LEFT_BOUNDARY = /[\s([{\x22'«—,;:]/u;
const QUERY = /^(?:[^\s@]*|(?:Picture|Video|Audio) \d*|(?:Mod|Pack):\[[^\]@]*(?:\](?:#\d*)?(?:\.[A-Za-z]*)?)?)$/iu;

function mentionAtCaret(field) {
    const end = field.selectionStart;
    if (end !== field.selectionEnd) return null;
    const start = field.value.lastIndexOf("@", end - 1);
    if (start < 0 || start >= end || (start > 0 && !LEFT_BOUNDARY.test(field.value[start - 1]))) return null;
    const query = field.value.slice(start + 1, end);
    return QUERY.test(query) ? { start, end, query } : null;
}

function addDetails(row, { preview, token, title, tags }) {
    if (preview) {
        const image = el("img");
        image.alt = "";
        image.loading = "lazy";
        image.addEventListener("error", () => image.remove(), { once: true });
        image.src = preview;
        row.append(image);
    }
    const details = el("span");
    details.append(el("strong", "", token));
    if (title) details.append(el("div", "", title));
    if (tags) details.append(el("div", "", tags));
    row.append(details);
}

function cardFor(mention, candidates) {
    const raw = mention.raw.toLowerCase();
    const exact = candidates.find((item) => item.token.toLowerCase() === raw);
    if (exact) return exact;
    const channel = raw.match(/\.(look|voice|picture|video|audio)$/)?.[1];
    const base = candidates.find((item) => item.token.toLowerCase() === (channel ? raw.slice(0, -channel.length - 1) : raw.replace(/#1$/, "")));
    const canonical = candidates.find((item) => item.tags === mention.out);
    const candidate = base || canonical;
    return {
        token: mention.raw, title: candidate?.title, tags: mention.out,
        preview: ["voice", "audio"].includes(channel) ? null : candidate?.preview,
    };
}

const TEXT_METRICS = ["font", "lineHeight", "padding", "letterSpacing", "wordSpacing", "tabSize",
    "textAlign", "direction", "textIndent", "whiteSpace", "overflowWrap", "wordBreak"];

export function mountMentions(ctx, ta, actions) {
    const listeners = new AbortController();
    const on = (target, name, fn, options) => target.addEventListener(name, fn, { signal: listeners.signal, ...options });
    const mirror = el("div", "ndk-ref-mirror");
    mirror.setAttribute("aria-hidden", "true");
    ta.before(mirror);
    let menu = null, card = null, hovered = null;
    let items = [], rows = [], selected = 0, highlights = [];
    let signature = "", queryKey = null, inserting = false;

    const scroll = () => {
        mirror.scrollTop = ta.scrollTop;
        mirror.scrollLeft = ta.scrollLeft;
    };
    const align = () => {
        const style = getComputedStyle(ta);
        for (const key of TEXT_METRICS) mirror.style[key] = style[key];
        mirror.style.left = `${ta.offsetLeft}px`;
        mirror.style.top = `${ta.offsetTop}px`;
        mirror.style.width = `${ta.clientWidth}px`;
        mirror.style.height = `${ta.clientHeight}px`;
        scroll();
    };
    const clearCard = () => {
        card?.close();
        hovered = null;
    };
    const highlight = () => {
        const value = ta.value;
        const mentions = value.includes("@") ? (actions.resolve().mentions || []) : [];
        const next = JSON.stringify([value, mentions]);
        if (next !== signature) {
            signature = next;
            clearCard();
            mirror.replaceChildren();
            highlights = [];
            let pos = 0;
            for (const mention of mentions) {
                const [start, end] = mention.span;
                if (start < pos || value.slice(start, end) !== mention.raw) continue;
                mirror.append(value.slice(pos, start));
                const mark = el("mark", mention.status, value.slice(start, end));
                mirror.append(mark);
                highlights.push({ mark, mention });
                pos = end;
            }
            mirror.append(value.slice(pos) + "\u200b");
        }
        align();
    };

    const choose = (candidate) => {
        const token = mentionAtCaret(ta);
        menu?.close();
        if (!token) return;
        const after = ta.value.slice(token.end);
        const insertion = candidate.token + (!after || /^[^\s,.;:!?)}\]]/u.test(after) ? " " : "");
        ta.focus({ preventScroll: true });
        ta.setSelectionRange(token.start, token.end);
        inserting = true;
        try {
            if (!document.execCommand("insertText", false, insertion)) {
                ta.setRangeText(insertion, token.start, token.end, "end");
                ta.dispatchEvent(new Event("input", { bubbles: true }));
            }
        } finally {
            inserting = false;
        }
    };
    const select = (index) => {
        rows[selected]?.classList.remove("sel");
        selected = index;
        rows[selected]?.classList.add("sel");
        rows[selected]?.scrollIntoView({ block: "nearest" });
    };
    const suggest = () => {
        const token = mentionAtCaret(ta);
        if (!token) { menu?.close(); queryKey = null; return; }
        const key = `${token.start}:${token.query}`;
        if (key === queryKey) return;
        queryKey = key;
        clearCard();
        items = actions.listCandidates(token.query).slice(0, 50);
        selected = 0;
        const draw = (list) => {
            list.replaceChildren();
            rows = items.map((candidate) => {
                const row = el("button", "ndk-ref-row");
                row.type = "button";
                row.tabIndex = -1;
                addDetails(row, candidate);
                row.addEventListener("pointerdown", (event) => event.preventDefault());
                row.addEventListener("click", () => choose(candidate));
                list.append(row);
                return row;
            });
            if (!rows.length) list.append(el("div", "ndk-pop-empty", ctx.tr("No matching references")));
            rows[0]?.classList.add("sel");
            list.scrollTop = 0;
        };
        if (menu) { draw(menu.box.firstElementChild); return; }
        menu = popup({ ...ctx, onPopupClose: () => { menu = null; rows = []; items = []; } }, ta, {
            build(box) {
                const list = el("div", "ndk-pop-list");
                box.append(list);
                draw(list);
            },
        });
    };

    const hover = (event) => {
        if (menu || event.buttons) return;
        const hit = highlights.find(({ mark, mention }) =>
            ["ok", "ambiguous"].includes(mention.status) &&
            Array.from(mark.getClientRects()).some((r) => event.clientX >= r.left && event.clientX < r.right &&
                event.clientY >= r.top && event.clientY < r.bottom));
        if (hit === hovered) return;
        clearCard();
        if (!hit) return;
        hovered = hit;
        const detail = cardFor(hit.mention, actions.listCandidates(""));
        card = popup({ ...ctx, onPopupClose: () => { card = null; } }, hit.mark, {
            width: 240,
            build(box) {
                box.classList.add("ndk-ref-hover");
                const row = el("div", "ndk-ref-row");
                addDetails(row, detail);
                box.append(row);
            },
        });
    };

    on(ta, "input", (event) => {
        highlight();
        if (!inserting && !event.isComposing) suggest();
    });
    on(ta, "compositionend", suggest);
    on(ta, "click", () => { queryKey = null; suggest(); });
    on(ta, "blur", () => { menu?.close(); queryKey = null; });
    on(ta, "scroll", () => { scroll(); clearCard(); });
    on(ta, "pointermove", hover);
    on(ta, "pointerleave", clearCard);
    on(ta, "keydown", (event) => {
        if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "Home" || event.key === "End") {
            menu?.close();
            queryKey = null;
            return;
        }
        if (!menu || !items.length) return;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            select((selected + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
        } else if (event.key === "Enter" || event.key === "Tab") {
            event.preventDefault();
            choose(items[selected]);
        }
    });
    const resize = new ResizeObserver(align);
    resize.observe(ta);
    return {
        update: highlight,
        destroy() {
            listeners.abort();
            resize.disconnect();
            menu?.close();
            clearCard();
            mirror.remove();
        },
    };
}
