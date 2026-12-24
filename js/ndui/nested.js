// SPDX-License-Identifier: AGPL-3.0-only
// A source UID identifies a definition node. Execution needs its instance path.
export function nestedTargets(root) {
    const hits = new Map(), stack = new Set(), visits = new Map();
    let invalid = false;
    function visit(g, path, off) {
        if (!g) return;
        if (stack.has(g) || path.length > 32) { invalid = true; return; }
        // Visiting each definition twice is enough to flag all ambiguous descendants.
        if (visits.get(g) >= 2) return;
        visits.set(g, (visits.get(g) || 0) + 1);
        stack.add(g);
        for (const node of g.nodes || g._nodes || []) {
            const ids = [...path, String(node.id)];
            const disabled = off || node.mode === 2 || node.mode === 4;
            if (path.length) {
                const prior = hits.get(node);
                if (prior) prior.ambiguous = true;
                else hits.set(node, { id: ids.join(":"), disabled, ambiguous: false });
            }
            if (node.subgraph) visit(node.subgraph, ids, disabled);
        }
        stack.delete(g);
    }
    visit(root, [], false);
    return invalid ? new Map() : hits;
}

// Submit only this target and its dependencies. A stale ID must never turn into a full run.
export function partialPrompt(data, id, targetClass, outputNode) {
    const all = data?.output;
    if (!all || !Object.hasOwn(all, id) || all[id].class_type !== targetClass)
        throw new Error("Run target missing or changed: " + id);
    const output = Object.create(null);
    const visit = key => {
        if (Object.hasOwn(output, key)) return;
        if (!Object.hasOwn(all, key)) throw new Error("Missing input: " + key);
        output[key] = all[key];
        for (const v of Object.values(all[key].inputs || {})) {
            if (Array.isArray(v) && v.length === 2 && typeof v[0] === "string" && Number.isInteger(v[1]) && Object.hasOwn(all, v[0])) visit(v[0]);
        }
    };
    visit(id);
    let target = id;
    if (!outputNode) {
        target = "ndui_run_target";
        if (Object.hasOwn(output, target)) throw new Error("Run helper ID is occupied");
        output[target] = { class_type: "NDUIRunTarget", inputs: { source: [id, 0] } };
    }
    return { data: { ...data, output }, target };
}
