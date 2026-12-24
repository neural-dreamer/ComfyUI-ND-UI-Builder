// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Ivan Ovchinnikov (Neural Dreamer)
import { app } from "../../../scripts/app.js";
import { events, execIdOf, isBridgeNode, bridgeHasAudio, startEvents, subscribe } from "./events.js";
import { registerViewer } from "./live_mark.js";
import { bindCanvasNavigation } from "./core/dom.js";
import { tokensOf } from "./kit.js";
import { workflowHost } from "./host.js";

export const LIVE_PREVIEW_CLASS = "NDUILivePreview";
const enabled = n => n && n.mode !== 2 && n.mode !== 4;
const TOP = 28, INSET = 8, CONTROL = 28, TRACK = 76;
const EYE = new Path2D("M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0");
const EYE_OFF = new Path2D("M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z M4 4l16 16");
const SPEAKER = new Path2D("M4 9v6h4l5 4V5L8 9H4z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14");
const MUTED = new Path2D("M4 9v6h4l5 4V5L8 9H4z M17 9l5 6 M22 9l-5 6");
const volume = p => Math.max(0, Math.min(100, Number(p.volume ?? 70))) / 100;

export function setupLivePreview(node) {
    startEvents();
    node.properties ||= {};
    const props = () => node.properties;
    const host = workflowHost();
    let colors = tokensOf(host.ui);
    let waiting = host.tr("Waiting for the live preview");
    let connect = host.tr("Connect the live pin of an ND UI Live Bridge");
    // Vue hosts legacy node widgets in HTML. In that renderer a single retained
    // surface follows the node. The classic graph normally needs no DOM widget.
    const html = app.extensionManager?.setting?.get?.("Comfy.VueNodes.Enabled") === true ||
        typeof ImageDecoder === "undefined";
    let surface, observer, htmlVisible = false, dead = false;
    let panelOpen = document.documentElement.classList.contains("ndk-um-open");
    let wired, key, frame, source, pending = 0, generation = 0;
    let raster, video, decoder, animationTimer = 0, frameIndex = 0, decoding = false;
    let videoCallback = 0, fallbackTimer = 0, animationImage, playing = false;
    let run = false, step = 0, total = 0, audio = false;
    const bridge = () => {
        if (!node.graph || !enabled(node) || node.flags?.collapsed ||
            (app.canvas?.graph && app.canvas.graph !== node.graph)) return null;
        const b = node.getInputNode?.(0);
        return enabled(b) && isBridgeNode(b) && b.graph === node.graph ? b : null;
    };
    const visible = () => {
        if (dead || document.hidden || panelOpen) return false;
        if (html) return htmlVisible && surface.isConnected;
        const r = app.canvas?.ds?.visible_area;
        if (!r || !node.pos) return true;
        return node.pos[0] < r[0]+r[2] && node.pos[1] < r[1]+r[3] &&
            node.pos[0]+node.size[0] > r[0] && node.pos[1]+node.size[1] > r[1];
    };
    const eye = () => props().live !== false && props().liveOn !== false;
    const unregister = registerViewer({ graphPreview: true, visible, bridge,
        wants: () => !dead && !panelOpen && eye(),
        mute: () => props().muteComfy !== false });
    const dimensions = () => html ? [surface.width, surface.height] : node.size;

    function controls(w,y) {
        const right = w-INSET-CONTROL;
        const track = right-INSET-TRACK;
        return { right, track, speaker: (props().sound ? track-INSET : right-INSET)-CONTROL, top:y+INSET };
    }
    function plate(ctx,x,y,w,h,r) {
        ctx.beginPath();
        ctx.roundRect(x,y,w,h,r);
        ctx.fillStyle = "rgba(10,12,18,.78)";
        ctx.fill();
    }
    function button(ctx,path,x,y) {
        plate(ctx,x,y,CONTROL,CONTROL,6);
        ctx.save();
        ctx.translate(x+(CONTROL-24*.65)/2,y+(CONTROL-24*.65)/2);
        ctx.scale(.65,.65);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.8; ctx.lineCap = ctx.lineJoin = "round";
        ctx.stroke(path);
        ctx.restore();
    }
    function paint(ctx,w,h,y) {
        const height = h-y-3;
        if (panelOpen || height <= 0 || w < 15) return;
        ctx.save();
        ctx.textBaseline = "middle";
        const s = enabled(node) && eye() && wired ? source : null;
        const nativeMedia = html && !!(video || animationImage && !animationImage.hidden);
        if (html) ctx.clearRect(0,0,w,h);
        if (!nativeMedia) {
            ctx.fillStyle = "#08090b"; ctx.fillRect(4,y,w-8,height);
        }
        const sw = s && (s.videoWidth || s.naturalWidth || s.displayWidth || s.width);
        const sh = s && (s.videoHeight || s.naturalHeight || s.displayHeight || s.height);
        if (sw && sh && !nativeMedia) {
            const k = Math.min((w-8)/sw,height/sh);
            ctx.drawImage(s,(w-sw*k)/2,y+(height-sh*k)/2,sw*k,sh*k);
        } else if (!sw && enabled(node) && !nativeMedia) {
            ctx.fillStyle = colors.muted; ctx.font = "12px sans-serif"; ctx.textAlign = "center";
            ctx.fillText(wired ? waiting : connect,w/2,y+height/2,w-16);
        }
        if (wired && enabled(node) && height >= 58) {
            const {right, track, speaker, top} = controls(w,y);
            button(ctx,eye() ? EYE : EYE_OFF,right,top);
            if (audio) {
                button(ctx,props().sound ? SPEAKER : MUTED,speaker,top);
                if (props().sound) {
                    const mid = top+CONTROL/2, amount = TRACK*volume(props());
                    plate(ctx,track-4,top,TRACK+8,CONTROL,6);
                    ctx.fillStyle = "#585e68"; ctx.fillRect(track,mid-2,TRACK,4);
                    ctx.fillStyle = colors.accent; ctx.fillRect(track,mid-2,amount,4);
                    ctx.beginPath(); ctx.arc(track+amount,mid,5,0,2*Math.PI); ctx.fill();
                }
            }
            if (frame && run && eye()) {
                plate(ctx,INSET,top,49,21,8);
                ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(INSET+9,top+10.5,3,0,2*Math.PI); ctx.fill();
                ctx.textAlign = "left"; ctx.fillStyle = "#fff"; ctx.font = "bold 11px sans-serif";
                ctx.fillText("LIVE",INSET+17,top+11);
                const progress = props().progress || "both";
                if (total && (progress === "steps" || progress === "both")) {
                    const text = step+" / "+total, width = ctx.measureText(text).width+16;
                    plate(ctx,w-INSET-width,h-32,width,22,8);
                    ctx.textAlign = "center"; ctx.fillStyle = "#fff";
                    ctx.fillText(text,w-INSET-width/2,h-21);
                }
                if (total && (progress === "line" || progress === "both")) {
                    ctx.fillStyle = "rgba(255,255,255,.2)"; ctx.fillRect(4,h-7,w-8,4);
                    ctx.fillStyle = colors.accent; ctx.fillRect(4,h-7,(w-8)*Math.min(1,Math.max(0,step/total)),4);
                }
            }
        }
        ctx.restore();
    }
    function invalidate() {
        if (dead || pending || !visible()) return;
        pending = requestAnimationFrame(() => {
            pending = 0;
            if (!visible()) return;
            if (html) paint(surface.getContext("2d"),surface.width,surface.height,0);
            else node.setDirtyCanvas?.(true,false);
        });
    }
    function stopClock() {
        clearTimeout(animationTimer); animationTimer = 0;
        clearTimeout(fallbackTimer); fallbackTimer = 0;
        if (videoCallback) video?.cancelVideoFrameCallback?.(videoCallback);
        videoCallback = 0;
    }
    function clearMedia() {
        generation++; stopClock(); playing = false; decoding = false;
        if (video) {
            video.remove(); video.onloadeddata = null; video.pause(); video.removeAttribute("src"); video.load(); video = null;
        }
        decoder?.close(); decoder = null;
        source?.close?.(); source = null;
        animationImage?.remove(); animationImage = null;
        frame = null; frameIndex = 0;
    }
    // Convert a decoded video frame to a display-size bitmap once. Panning
    // then copies that bitmap without asking the video decoder for pixels.
    function cacheFrame(media, w, h) {
        if (!w || !h) return;
        raster ||= document.createElement("canvas");
        const scale = Math.min(1, Math.max(1, node.size[0]) * (devicePixelRatio || 1) / w,
            Math.max(1, node.size[1]) * (devicePixelRatio || 1) / h);
        const width = Math.max(1, Math.round(w*scale)), height = Math.max(1, Math.round(h*scale));
        if (raster.width !== width) raster.width = width;
        if (raster.height !== height) raster.height = height;
        raster.getContext("2d", {alpha:false}).drawImage(media,0,0,width,height);
        source = raster;
    }
    function videoTick() {
        if (!playing || !video) return;
        if (!visible()) { playback(); return; }
        if (video.readyState >= 2) cacheFrame(video,video.videoWidth,video.videoHeight);
        invalidate();
        if (video.requestVideoFrameCallback) videoCallback = video.requestVideoFrameCallback(videoTick);
        else fallbackTimer = setTimeout(videoTick,1000/(frame?.fps || 24));
    }
    async function webpTick() {
        if (!decoder || decoding) return;
        const id = generation;
        decoding = true;
        try {
            const {image} = await decoder.decode({frameIndex});
            if (id !== generation) { image.close(); return; }
            const delay = Math.max(16,(image.duration || 100000)/1000);
            try { cacheFrame(image,image.displayWidth,image.displayHeight); } finally { image.close(); }
            frameIndex = (frameIndex+1) % decoder.tracks.selectedTrack.frameCount;
            invalidate();
            if (playing && visible()) animationTimer = setTimeout(webpTick,delay);
            else if (playing) playback();
        } catch { /* A new step or a disconnect may cancel decoding. */ }
        finally { if (id === generation) decoding = false; }
    }
    function playback() {
        const on = !!frame && run && visible() && eye() && !!wired;
        if (video && video.volume !== volume(props())) video.volume = volume(props());
        if (video && video.muted !== !props().sound && playing !== on) video.muted = !props().sound;
        if (on === playing) return;
        playing = on; stopClock();
        if (video && on) {
            const v = video;
            v.play().catch(() => { if (playing && video === v) { v.muted = true; v.play().catch(()=>{}); } });
            if (!html) videoTick();
        } else video?.pause();
        if (on && decoder?.tracks.selectedTrack) webpTick();
        if (animationImage) animationImage.hidden = !on;
    }
    function load(next) {
        // Keep the last raster visible while the next packet is decoding.
        const previous = next && source !== video ? source : null;
        clearMedia(); frame = next; source = previous;
        if (!next) return;
        const id = generation;
        if (next.mime?.startsWith("video/")) {
            video = document.createElement("video");
            video.loop = video.playsInline = true;
            video.muted = !props().sound;
            video.onloadeddata = () => {
                if (id !== generation) return;
                if (html) source = video;
                else cacheFrame(video,video.videoWidth,video.videoHeight);
                invalidate();
            };
            if (html) {
                video.style.cssText = "position:absolute;inset:0;width:100%;height:calc(100% - 3px);object-fit:contain;pointer-events:none;background:#17191c";
                surface.parentElement.append(video);
            }
            video.src = next.url;
        } else if (next.kind === "video" && next.mime === "image/webp" && typeof ImageDecoder !== "undefined") {
            (async () => {
                const data = await (await fetch(next.url)).arrayBuffer();
                if (id !== generation) return;
                decoder = new ImageDecoder({data,type:"image/webp"});
                await decoder.tracks.ready;
                if (id === generation) webpTick();
            })().catch(() => { if (id === generation) loadImage(next); });
        } else loadImage(next);
        playback();
    }
    function loadImage(next) {
        const image = new Image(), id = generation;
        image.decoding = "async";
        image.onload = () => {
            if (id !== generation) return;
            source = image; invalidate();
            if (html && next.kind === "video") {
                animationImage = image;
                image.style.cssText = "position:absolute;inset:0;width:100%;height:calc(100% - 3px);object-fit:contain;pointer-events:none";
                surface.parentElement.append(image); image.hidden = !playing;
            }
        };
        image.src = next.url;
    }
    function sync() {
        if (dead) return;
        const b = bridge(), v = visible();
        let changed = false;
        if (wired !== b) {
            clearMedia(); wired = b; key = b && "bridge:"+execIdOf(b); changed = true;
        }
        const withAudio = !!b && bridgeHasAudio(b);
        if (withAudio !== audio) { audio = withAudio; changed = true; }
        const next = eye() && b ? events.live.get(key) || null : null;
        const active = events.run.active, n = next?.step || events.run.value, m = next?.steps || events.run.max;
        if (active !== run || step !== n || total !== m) { run = active; step = n; total = m; changed = true; }
        if (next !== frame && (!next || v)) { load(next); changed = true; }
        playback();
        if (changed) invalidate();
    }
    function hit(x,y) {
        const [w,h] = dimensions(), y0 = html ? 0 : TOP;
        const {right,track,speaker,top} = controls(w,y0);
        if (!wired || !enabled(node) || h-y0-3 < 58 || y < top || y >= top+CONTROL) return "";
        if (x >= right && x <= right+CONTROL) return "eye";
        if (audio && x >= speaker && x <= speaker+CONTROL) return "sound";
        if (audio && props().sound && x >= track-4 && x <= track+TRACK+4) return "volume";
        return "";
    }
    function adjustVolume(x) {
        const {track} = controls(dimensions()[0],0);
        props().volume = Math.round(100*Math.max(0,Math.min(1,(x-track)/TRACK)));
        if (video) video.volume = volume(props());
        invalidate();
    }
    function click(x,y) {
        const control = hit(x,y);
        if (control === "eye") props().liveOn = !eye();
        else if (control === "sound") {
            props().sound = !props().sound;
            if (video) video.muted = !props().sound;
        } else return false;
        sync(); invalidate(); node.graph?.change?.(); return true;
    }
    if (!document.getElementById("nd-live-preview-cursor")) {
        const style = document.createElement("style");
        style.id = "nd-live-preview-cursor";
        style.textContent = "canvas.nd-live-control-hover{cursor:pointer!important}";
        document.head.append(style);
    }
    let cursorCanvas = null;
    function cursor(canvas, active) {
        const next = active ? canvas : null;
        if (next === cursorCanvas) return;
        cursorCanvas?.classList.remove("nd-live-control-hover");
        cursorCanvas = next;
        cursorCanvas?.classList.add("nd-live-control-hover");
    }
    let resize, restore = () => {};
    if (html) {
        const root = document.createElement("div");
        root.style.cssText = "position:relative;width:100%;height:100%;contain:strict;background:#17191c";
        surface = document.createElement("canvas");
        surface.style.cssText = "position:relative;z-index:1;width:100%;height:100%;display:block"; root.append(surface);
        node.addDOMWidget("nd_live_preview","ND_LIVE_PREVIEW",root,{serialize:false,hideOnZoom:true,getMinHeight:()=>180});
        bindCanvasNavigation(root,node);
        const position = e => {
            const r = surface.getBoundingClientRect();
            return [(e.clientX-r.left)*surface.width/r.width,(e.clientY-r.top)*surface.height/r.height];
        };
        let sliderPointer = null;
        root.addEventListener("pointerdown", e => {
            const [x,y] = position(e);
            if (e.button !== 0 || hit(x,y) !== "volume") return;
            sliderPointer = e.pointerId; root.setPointerCapture(e.pointerId); adjustVolume(x);
        });
        root.addEventListener("pointermove", e => {
            const [x,y] = position(e);
            cursor(surface, sliderPointer === e.pointerId || (!e.buttons && !!hit(x,y)));
            if (sliderPointer === e.pointerId) adjustVolume(x);
        });
        root.addEventListener("pointerleave", () => cursor(null,false));
        root.addEventListener("lostpointercapture", () => {
            cursor(null,false);
            if (sliderPointer !== null) { sliderPointer = null; node.graph?.change?.(); }
        });
        root.addEventListener("click", e => {
            const [x,y] = position(e);
            if (hit(x,y) !== "volume") click(x,y);
        });
        resize = new ResizeObserver(([e]) => {
            const w = Math.round(e.contentRect.width), h = Math.round(e.contentRect.height);
            if (w && h && (surface.width !== w || surface.height !== h)) {
                surface.width = w; surface.height = h; invalidate();
            }
        });
        resize.observe(root);
        observer = new IntersectionObserver(([e]) => { htmlVisible = e.isIntersecting; sync(); if (htmlVisible) invalidate(); });
        observer.observe(root);
    } else {
        const draw = node.onDrawForeground, down = node.onMouseDown;
        const move = node.onMouseMove, up = node.onMouseUp;
        const leave = node.onMouseLeave;
        node.onMouseLeave = function(...args) {
            cursor(null,false);
            return leave?.apply(this,args);
        };
        let draggingVolume = false;
        node.onDrawForeground = function(ctx,...args) {
            draw?.call(this,ctx,...args);
            if (!node.flags?.collapsed) paint(ctx,node.size[0],node.size[1],TOP);
        };
        node.onMouseDown = function(e,pos,...args) {
            if (e.button === 0 && hit(pos[0],pos[1]) === "volume") {
                draggingVolume = true; node.captureInput?.(true); adjustVolume(pos[0]); return true;
            }
            if (e.button === 0 && click(pos[0],pos[1])) return true;
            return down?.call(this,e,pos,...args);
        };
        node.onMouseMove = function(e,pos,...args) {
            cursor(args[0]?.canvas ?? app.canvas?.canvas,
                draggingVolume || (!e.buttons && !node.flags?.collapsed && !!hit(pos[0],pos[1])));
            if (draggingVolume) { adjustVolume(pos[0]); return; }
            return move?.call(this,e,pos,...args);
        };
        node.onMouseUp = function(e,pos,...args) {
            if (draggingVolume) {
                draggingVolume = false; cursor(app.canvas?.canvas,!!hit(pos[0],pos[1])); node.captureInput?.(false); node.graph?.change?.(); return;
            }
            return up?.call(this,e,pos,...args);
        };
        restore = () => {
            if (draggingVolume) node.captureInput?.(false);
            node.onMouseLeave = leave;
            node.onDrawForeground = draw; node.onMouseDown = down; node.onMouseMove = move; node.onMouseUp = up;
        };
    }
    // The same decoded frame survives viewport crossings. Media events handle
    // new frames; the low-rate check covers mode, wiring and canvas visibility.
    const off = subscribe(sync), timer = setInterval(sync,180);
    const offHost = host.subscribe(kind => {
        if (kind === "rebuild" || kind === "theme") colors = tokensOf(host.ui);
        else if (kind === "lang") {
            waiting = host.tr("Waiting for the live preview");
            connect = host.tr("Connect the live pin of an ND UI Live Bridge");
        } else return;
        invalidate();
    });
    const modeChanged = () => {
        cursor(null,false);
        panelOpen = document.documentElement.classList.contains("ndk-um-open");
        sync(); invalidate();
    };
    window.addEventListener("nd-uimode",modeChanged);
    document.addEventListener("visibilitychange",sync);
    node.__ndLivePreviewDispose = () => {
        cursor(null,false);
        dead = true; off(); offHost(); unregister(); clearInterval(timer); clearMedia(); raster = null;
        cancelAnimationFrame(pending); observer?.disconnect(); resize?.disconnect(); restore();
        window.removeEventListener("nd-uimode",modeChanged);
        document.removeEventListener("visibilitychange",sync);
    };
    if (!node.size || node.size[0] < 280) node.setSize([360,290]);
    sync();
}
