// SPDX-License-Identifier: AGPL-3.0-only
import { api } from "../../../../scripts/api.js";
import { el, popup } from "./util.js";
import { events } from "../events.js";

export function queueList(wrap, host, live, vars) {
    const badge = wrap.querySelector(".ndk-queue .num");
    const button = el("button", "num");
    button.type = "button";
    button.title = host.tr("Queue");
    // Keep the counter owned by the Queue widget.
    badge.replaceWith(button);
    button.append(badge);
    badge.className = "";
    let panel, version = 0, last;
    async function refresh() {
        const request = ++version;
        const box = panel.box.firstElementChild;
        try {
            const response = await api.fetchApi("/queue");
            if (!response.ok) throw Error();
            const data = await response.json();
            if (request !== version || !box.isConnected) return;
            box.replaceChildren();
            for (const [key, label] of [["queue_running","Running"],["queue_pending","Waiting"]]) {
                for (const [number, id] of data[key] || []) box.append(el("div", "ndk-pop-row", host.tr(label) + " · #" + number + " · " + id));
            }
            if (!box.childElementCount) box.textContent = host.tr("queue is empty");
        } catch { if (request === version) box.textContent = host.tr("Queue unavailable"); }
    }
    if (live) button.onclick = () => {
        panel = popup({ vars, popupHost: () => wrap.closest(".ndk-uimode"), onPopupClose: () => { version++; panel = null; } }, button, {
            width: 400, build: box => box.append(el("div", "ndk-pop-list", "…")),
        });
        refresh();
    };
    return { destroy() { panel?.close(); }, update() {
        const key = [events.queue.remaining, events.run.promptId, events.run.active].join("/");
        if (panel && key !== last) refresh();
        last = key;
    } };
}
