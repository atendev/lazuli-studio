import { createCM } from "./cm";
import { createTT } from "./tt";

type Ed = ReturnType<typeof createCM> | ReturnType<typeof createTT>;
const $ = (id: string) => document.getElementById(id)!;
const status = $("status");
const inTauri = "__TAURI_INTERNALS__" in window;
const invoke = (cmd: string, args?: any): Promise<any> => (window as any).__TAURI_INTERNALS__.invoke(cmd, args);

const docs: Record<string, string> = {};
async function loadDoc(name: string) {
  if (!docs[name]) docs[name] = await (await fetch(`sample/${name}.md`)).text();
  return docs[name];
}

let current = "chapter-10k";
let which: "cm" | "tt" = "cm";
let cm: ReturnType<typeof createCM> | null = null;
let tt: ReturnType<typeof createTT> | null = null;
let saves = 0;
const dirty = () => { status.textContent = `${which} · ${current} · edited`; };

async function mount(w: "cm" | "tt", name: string) {
  const text = await loadDoc(name);
  which = w; current = name;
  $("cm").classList.toggle("on", w === "cm");
  $("tt").classList.toggle("on", w === "tt");
  $("t-cm").classList.toggle("on", w === "cm");
  $("t-tt").classList.toggle("on", w === "tt");
  $("d-chapter").classList.toggle("on", name === "chapter-10k");
  $("d-fid").classList.toggle("on", name === "fidelity");
  const t0 = performance.now();
  if (w === "cm") { cm ? cm.setText(text) : (cm = createCM($("cm"), text, dirty)); }
  else { tt ? tt.setText(text) : (tt = createTT($("tt"), text, dirty)); }
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  status.textContent = `${w} · ${name} · loaded in ${(performance.now() - t0).toFixed(0)} ms`;
  ed().focus();
}
const ed = (): Ed => (which === "cm" ? cm! : tt!);

function lineDiff(a: string, b: string): string {
  const A = a.split("\n"), B = b.split("\n");
  let i = 0; while (i < A.length && i < B.length && A[i] === B[i]) i++;
  let j = 0; while (j < A.length - i && j < B.length - i && A[A.length - 1 - j] === B[B.length - 1 - j]) j++;
  return `changed region: ${A.length - i - j} lines before -> ${B.length - i - j} lines after\n` +
    A.slice(i, A.length - j).map((l) => "- " + l).join("\n") + "\n" + B.slice(i, B.length - j).map((l) => "+ " + l).join("\n");
}

async function saveAndDiff() {
  const orig = await loadDoc(current);
  const out = ed().getText();
  const pre = $("diff") as HTMLElement;
  pre.hidden = false;
  pre.textContent = out === orig ? "Save is byte-identical to the file on disk." : lineDiff(orig, out);
  if (inTauri) await invoke("write_out", { name: `manual-${which}-${current}-${++saves}.md`, text: out });
}

async function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)); }
const raf = () => new Promise<number>((r) => requestAnimationFrame(r));

async function typingSync(n: number) {
  // Synchronous cost of one keystroke at the middle of the chapter: dispatch plus a forced layout, no frame wait.
  (ed() as any).placeMiddle();
  await raf(); await raf();
  const c: number[] = [];
  for (let k = 0; k < n; k++) {
    const t0 = performance.now();
    ed().typeAt((ed() as any).view?.state.selection.main.head ?? 0, "x");
    void document.body.offsetHeight;
    c.push(performance.now() - t0);
    await sleep(15);
  }
  c.sort((a, b) => a - b);
  return { median: +c[c.length >> 1].toFixed(2), p95: +c[Math.floor(c.length * 0.95)].toFixed(2), max: +c[c.length - 1].toFixed(2) };
}
async function typingLatency(n: number) {
  // Per-keystroke: time from insert dispatch until the next two frames have painted, at the middle of the chapter, same position for both engines.
  (ed() as any).placeMiddle();
  await raf(); await raf();
  const lat: number[] = [];
  for (let k = 0; k < n; k++) {
    const t0 = performance.now();
    ed().typeAt((ed() as any).view?.state.selection.main.head ?? 0, "x");
    await raf(); await raf();
    lat.push(performance.now() - t0);
  }
  lat.sort((a, b) => a - b);
  return { median: +lat[lat.length >> 1].toFixed(1), p95: +lat[Math.floor(lat.length * 0.95)].toFixed(1), max: +lat[lat.length - 1].toFixed(1) };
}
async function scrollTest() {
  const wrap = $("wrap");
  const total = wrap.scrollHeight - wrap.clientHeight;
  const frames: number[] = [];
  let last = performance.now();
  const steps = 120;
  for (let s = 0; s <= steps; s++) {
    wrap.scrollTop = (total * s) / steps;
    const now = await raf();
    frames.push(now - last); last = now;
  }
  wrap.scrollTop = 0;
  frames.sort((a, b) => a - b);
  return { totalPx: total, medianFrameMs: +frames[frames.length >> 1].toFixed(1), p95FrameMs: +frames[Math.floor(frames.length * 0.95)].toFixed(1), worstFrameMs: +frames[frames.length - 1].toFixed(1) };
}

async function fidelityRun(w: "cm" | "tt") {
  await mount(w, "fidelity");
  const orig = await loadDoc("fidelity");
  const unedited = ed().getText();
  ed().insertAfter("did not look back", ""); // no-op sanity
  const base = ed().getText();
  ed().insertAfter("Old Venn waited", " patiently");
  ed().boldWord("gate");
  const edited = ed().getText();
  return { orig, unedited, edited, uneditedIdentical: unedited === orig, base };
}

// Cold mount: a fresh editor instance in a detached-from-state pane, so neither engine gets a warm cache the other lacks.
async function coldMount(w: "cm" | "tt", name: string, runs: number): Promise<number[]> {
  const text = await loadDoc(name);
  const host = $("host");
  const panes = [$("cm"), $("tt")];
  const was = panes.map((p) => p.classList.contains("on"));
  panes.forEach((p) => p.classList.remove("on"));
  const out: number[] = [];
  for (let k = 0; k < runs; k++) {
    const el = document.createElement("div");
    el.className = "prose on";
    host.appendChild(el);
    const t0 = performance.now();
    const inst = w === "cm" ? createCM(el, text, () => {}) : createTT(el, text, () => {});
    await raf(); await raf();
    out.push(+(performance.now() - t0).toFixed(0));
    inst.destroy();
    el.remove();
    await sleep(50);
  }
  panes.forEach((p, i) => p.classList.toggle("on", was[i]));
  return out;
}

async function bench() {
  const res: any = { engine: {}, userAgent: navigator.userAgent, inTauri, webview: await invoke("webview_info") };
  for (const w of ["cm", "tt"] as const) {
    const r: any = {};
    r.coldMountMs = await coldMount(w, "chapter-10k", 5);
    await mount(w, "chapter-10k");
    r.domNodes = $(w).querySelectorAll("*").length;
    r.docChars = ed().getText().length;
    r.typingSyncMiddle = await typingSync(100);
    r.typing = await typingLatency(60);
    r.scroll = await scrollTest();
    r.spellcheckAttr = $(w).querySelector("[contenteditable]")?.getAttribute("spellcheck");
    r.contentEditable = $(w).querySelector("[contenteditable]")?.getAttribute("contenteditable");
    res.engine[w] = r;
    const f = await fidelityRun(w);
    await invoke("write_out", { name: `fidelity-${w}-unedited.md`, text: f.unedited });
    await invoke("write_out", { name: `fidelity-${w}-edited.md`, text: f.edited });
    r.fidelityUneditedIdentical = f.uneditedIdentical;
  }
  await invoke("write_out", { name: "bench.json", text: JSON.stringify(res, null, 2) });
  status.textContent = "bench written";
}

async function shots() {
  const snap = async (n: string) => { await sleep(900); await invoke("snapshot", { name: n }); await sleep(600); };
  for (const w of ["cm", "tt"] as const) {
    await mount(w, "fidelity");
    ed().focus();
    await snap(`${w}-fidelity-top`);
    $("wrap").scrollTop = 330;
    await snap(`${w}-fidelity-callout`);
    $("wrap").scrollTop = 620;
    await snap(`${w}-fidelity-mid`);
    $("wrap").scrollTop = 0;
    // misspell a word to probe spellcheck underline
    ed().insertAfter("Mara left", " teh recieve wierd");
    await sleep(1500);
    await snap(`${w}-fidelity-spell`);
    await mount(w, "chapter-10k");
    await snap(`${w}-chapter-top`);
  }
}

$("t-cm").onclick = () => mount("cm", current);
$("t-tt").onclick = () => mount("tt", current);
$("d-chapter").onclick = () => mount(which, "chapter-10k");
$("d-fid").onclick = () => mount(which, "fidelity");
$("b-save").onclick = saveAndDiff;
$("b-bench").onclick = () => bench();
($("c-spell") as HTMLInputElement).onchange = (e) => { cm?.setSpellcheck((e.target as HTMLInputElement).checked); tt?.setSpellcheck((e.target as HTMLInputElement).checked); };

(async () => {
  await mount("cm", "chapter-10k");
  (window as any).lazuli = { mount, bench, fidelityRun, ed: () => ed() };
  if (inTauri && (await invoke("shots_mode"))) { await sleep(500); await shots(); await invoke("finish"); }
  else if (inTauri && (await invoke("bench_mode"))) { await sleep(500); await bench(); await invoke("finish"); }
})();
