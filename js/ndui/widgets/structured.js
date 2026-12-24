// SPDX-License-Identifier: AGPL-3.0-only
import { api } from "../../../../scripts/api.js";
// Structured widget values that legacy canvas mirrors can only draw as placeholders.
export function structured(ctx) {
    const root = document.createElement("div");
    root.style.cssText = "height:100%;overflow:auto;padding:6px;display:flex;flex-direction:column;gap:7px;font:inherit";
    ctx.body.append(root);
    const add = (tag, parent = root, text = "") => {
        const e = document.createElement(tag);
        e.textContent = text;
        parent.append(e);
        if (/button|input|select|textarea/.test(tag)) e.style.cssText = "font:inherit;background:#242936;color:#eee;border:1px solid #47516a;border-radius:5px;padding:5px;min-width:0";
        return e;
    };
    let node, stamp;
    const widget = name => node.widgets?.find(w => w.name === name);
    function write(w, value) {
        if (ctx.isEditing() || ctx.prop("interact") === false || ctx.info("node").node !== node) return;
        const before = w.value;
        node.graph?.beforeChange?.();
        try {
            w.value = value;
            w.callback?.call(w, value);
            node.onWidgetChanged?.(w.name, value, before, w);
            node.setDirtyCanvas?.(true, true);
        } finally { node.graph?.afterChange?.(); }
        stamp = snapshot();
    }
    const source = () => node?.getInputNode?.(node.inputs?.findIndex(p=>p.name==="background")) ?? null;
    function imageUrl(){
        if(!widget("editor_state"))return "";
        const n=source(), name=n?.widgets?.find(p=>p.name==="image")?.value;
        if(n?.type!=="LoadImage" || typeof name!=="string")return n?.imgs?.[0]?.src||"";
        const parts=name.replaceAll("\\","/").split("/"), filename=parts.pop();
        return api.apiURL("/view?"+new URLSearchParams({type:"input",filename,subfolder:parts.join("/")}));
    }
    // The background belongs to another node. Its changes need not invalidate this widget.
    let canvas, lastUrl, timer;
    function syncBackground() {
        if (!canvas) return;
        const url = imageUrl();
        if (lastUrl === url) return;
        lastUrl = url;
        canvas.querySelector("img")?.remove();
        if (!url) return;
        const img = document.createElement("img");
        img.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
        img.onerror = () => img.remove();
        canvas.prepend(img);
        img.src = url;
    }
    const visibility = new IntersectionObserver(entries => {
        clearInterval(timer);
        if (entries.at(-1)?.isIntersecting && canvas) {
            syncBackground();
            timer = setInterval(syncBackground, 500);
        }
    });
    const snapshot = () => JSON.stringify(node?.widgets?.map(w => w.value));
    function row() {
        const e = add("div");
        e.style.cssText = "display:flex;align-items:center;gap:6px;flex-wrap:wrap";
        return e;
    }
    function palette(list, save) {
        const bar = row();
        list.forEach((v,i) => {
            const input = add("input", bar);
            input.type = "color"; input.value = v; input.title = v;
            input.onchange = () => { const a=list.slice(); a[i]=input.value; save(a); render(); };
            const remove = add("button",bar,"−");
            remove.onclick = () => { save(list.filter((_,j)=>j!==i)); render(); };
        });
        add("button",bar,"+").onclick = () => { save([...list,"#ffffff"]); render(); };
    }
    let index = 0;
    function boxes(w) {
        const list = w.value;
        const W = Number(widget("width")?.value), H = Number(widget("height")?.value);
        if (!(W>0 && H>0)) return;
        index = Math.min(index,Math.max(0,list.length-1));
        const bar=row(), select=add("select",bar);
        list.forEach((b,i)=>add("option",select,(i+1)+" · "+(b.metadata?.type||"obj")));
        select.selectedIndex=index; select.onchange=()=>{index=select.selectedIndex;render()};
        add("button",bar,"+").onclick=()=>{
            index=list.length;
            write(w,[...list,{x:0,y:0,width:Math.ceil(W/3),height:Math.ceil(H/3),metadata:{type:"obj",text:"",desc:"",palette:[]}}]); render();
        };
        if(list.length)add("button",bar,"−").onclick=()=>{write(w,list.filter((_,i)=>i!==index));render()};
        const stage=add("div");
        stage.style.cssText="position:relative;overflow:hidden;align-self:center;flex:none;background:#131824;touch-action:none;width:min(100%,"+(260*W/H)+"px);aspect-ratio:"+W+"/"+H;
        canvas=stage; visibility.observe(canvas); syncBackground();

        const current=list[index];
        function update(values) {
            if(node!==ctx.info("node").node||widget("editor_state")!==w)return;
            const a=w.value.slice();
            a[index]={...a[index],...values};
            write(w,a);
        }
        list.forEach((b,i)=>{
            const box=add("div",stage,String(i+1));
            box.style.cssText="position:absolute;box-sizing:border-box;cursor:move;color:white;background:#3679ed20;border:2px solid "+(i===index?"#ffbc49":"#619dff")+";left:"+100*b.x/W+"%;top:"+100*b.y/H+"%;width:"+100*b.width/W+"%;height:"+100*b.height/H+"%";
            if(i===index)box.style.outline="1px solid #ffbc49";
            box.onpointerdown=e=>{
                e.preventDefault();index=i;box.setPointerCapture(e.pointerId);
                const r=stage.getBoundingClientRect();
                let x=b.x,y=b.y;
                box.onpointermove=m=>{
                    x=Math.max(0,Math.min(W-b.width,Math.round(b.x+W*(m.clientX-e.clientX)/r.width)));
                    y=Math.max(0,Math.min(H-b.height,Math.round(b.y+H*(m.clientY-e.clientY)/r.height)));
                    box.style.left=100*x/W+"%";box.style.top=100*y/H+"%";
                };
                box.onpointerup=()=>{update({x,y});render()};
                box.onpointercancel=render;
            };
        });
        if(!current)return;
        const coords=row();
        for(const [key,label,max] of [["x","X",W-current.width],["y","Y",H-current.height],["width","W",W-current.x],["height","H",H-current.y]]){
            const wrap=add("label",coords,label+" "),field=add("input",wrap);
            field.type="number";field.style.width="63px";field.value=current[key];field.min=key.length>1?1:0;field.max=max;
            field.onchange=()=>{if(field.value && field.checkValidity())update({[key]:Number(field.value)});render()};
        }
        const meta=(key,v)=>update({metadata:{...w.value[index].metadata,[key]:v}});
        const kind=add("select",row());
        for(const t of new Set(["obj","text",current.metadata?.type||"obj"]))add("option",kind,t);
        kind.value=current.metadata?.type||"obj";kind.onchange=()=>{meta("type",kind.value);render()};
        for(const key of ["desc","text"]){
            const area=add("textarea");area.placeholder=key==="desc"?ctx.tr("Description"):ctx.tr("Text");area.dataset.key=key;area.rows=key==="desc"?3:1;area.style.flex="none";area.value=current.metadata?.[key]||"";
            area.onchange=()=>meta(key,area.value);
        }
        if(Array.isArray(current.metadata?.palette))palette(current.metadata.palette,v=>meta("palette",v));
    }
    // The node owns the list of active children and their legal values.
    const formatValues = new Map();
    function dynamicFields(key) {
        const master = widget(key);
        if (!Array.isArray(master?.options?.values)) return;
        const children = () => node.widgets.filter(w => w.name?.startsWith(key + ".") && !w.hidden && w.type !== "hidden");
        const free = w => !node.inputs?.some(i => i.name === w.name && i.link != null) && !w.disabled;
        const choices = w => w.options?.values;
        for (const w of [master, ...children()]) {
            const label = add("label");
            label.style.cssText = "display:grid;grid-template-columns:45% 1fr;align-items:center;gap:6px;flex:none";
            const title = w.label || w.name.split(".").pop().replaceAll("_", " ");
            add("span", label, title.charAt(0).toUpperCase() + title.slice(1));
            const list = choices(w);
            let control;
            if (Array.isArray(list)) {
                control = add("select", label);
                for (const v of list) add("option", control, String(v)).value = String(v);
                control.value = String(w.value);
            } else {
                control = add("input", label);
                if (typeof w.value === "boolean") {
                    control.type = "checkbox";
                    control.checked = w.value;
                } else {
                    control.type = typeof w.value === "number" ? "number" : "text";
                    if (control.type === "number") {
                        control.step = w.type === "number" && Number.isInteger(w.options?.precision) && w.options.precision === 0 ? "1" : "any";
                        for (const k of ["min","max"]) if (Number.isFinite(w.options?.[k])) control[k] = w.options[k];
                    }
                    control.value = String(w.value ?? "");
                }
            }
            control.disabled = !free(w);
            control.setAttribute("aria-label", w.name);
            control.onchange = () => {
                if (widget(w.name) !== w || !free(w) || root.inert) return render();
                const value = Array.isArray(list) ? list[control.selectedIndex] :
                    control.type === "checkbox" ? control.checked : control.type === "number" ? control.valueAsNumber : control.value;
                if (value == null || Number.isNaN(value) || !control.checkValidity()) return render();
                if (w === master) formatValues.set(master.value, new Map(children().filter(free).map(c => [c.name, c.value])));
                write(w, value);
                if (w === master) {
                    const saved = formatValues.get(master.value);
                    for (const c of children()) {
                        if (!free(c) || !saved?.has(c.name)) continue;
                        const old = saved.get(c.name);
                        if (typeof old !== typeof c.value || (Array.isArray(choices(c)) && !choices(c).includes(old))) continue;
                        if (typeof old === "number" && (old < c.options?.min || old > c.options?.max)) continue;
                        if (old !== c.value) write(c, old);
                    }
                    render();
                }
            };
        }
    }
    function render(){
        visibility.disconnect(); clearInterval(timer); canvas=null; lastUrl=null; root.replaceChildren();
        if (node !== ctx.info("node").node) formatValues.clear();
        node=ctx.info("node").node;
        if(!node)return;
        stamp=snapshot();
        root.inert=ctx.isEditing()||ctx.prop("interact")===false;
        const edit=widget("editor_state"),style=widget("style"),colors=widget("color_palette");
        if(node.type==="SaveImageAdvanced")dynamicFields("format");
        if(Array.isArray(edit?.value))boxes(edit);
        if(Array.isArray(style?.options?.values)){
            const select=add("select");select.setAttribute("aria-label",style.name);
            for(const v of style.options.values)add("option",select,v);
            select.value=style.value;
            select.onchange=()=>{write(style,select.value);render()};
            const sub=widget("style."+style.value);
            if(sub&&typeof sub.value==="string"){
                const area=add("textarea");area.rows=3;area.value=sub.value;area.onchange=()=>write(sub,area.value);
            }
        }
        if(Array.isArray(colors?.value))palette(colors.value,v=>write(colors,v));
        if(!root.children.length)add("span",root,ctx.tr("Bind a node first. Its own interface will appear here."));
    }
    render();
    return {update(){if(ctx.info("node").node!==node||root.inert!==(ctx.isEditing()||ctx.prop("interact")===false)||stamp!==snapshot()&&!root.contains(document.activeElement))render()},destroy(){visibility.disconnect(); clearInterval(timer); canvas=null; root.remove()}};
}
