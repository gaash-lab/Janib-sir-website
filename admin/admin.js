/* Website editor: forms for data/*.json.
   Every page of the editor is described by a schema (PAGES below); the renderer edits the JSON objects in place,
   so fields the editor doesn't know about are kept untouched. Saving goes through admin/server.py. */
"use strict";
(function () {

const FILES = ["site", "home", "publications", "projects", "students", "talks", "teaching"];
const S = { data: {}, saved: {}, broken: {}, dirty: new Set(), canSave: false, page: "site",
            open: new WeakSet(), seen: new WeakSet(), filters: {} };
const NOW = new Date();
const THIS_YEAR = NOW.getFullYear();
const THIS_MONTH = THIS_YEAR + "-" + String(NOW.getMonth() + 1).padStart(2, "0");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DATE_RE = /^(\d{4}|20XX)(-\d{2}(-\d{2})?)?$/;
const $ = (s) => document.querySelector(s);
let uidN = 0;
const uid = () => "f" + (++uidN);

/* ---------- small helpers ---------- */
function h(tag, a, ...kids) {
  const el = document.createElement(tag);
  if (a) for (const k in a) {
    const v = a[k];
    if (v == null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "value" || k === "checked" || k === "disabled") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}
const str = (v) => (v == null ? "" : String(v));
// The site inserts text as HTML, so "&" is stored as "&amp;". Show a plain "&" in the forms and convert back on save.
const dec = (s) => str(s).replace(/&amp;/g, "&");
const enc = (s) => s.replace(/&(?![a-zA-Z][a-zA-Z0-9]*;|#\d+;|#x[0-9a-fA-F]+;)/g, "&amp;");
const strip = (s) => dec(s).replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const clone = (o) => JSON.parse(JSON.stringify(o));
const numOrStr = (v) => (/^-?\d+$/.test(v.trim()) ? Number(v.trim()) : v);
function isEmpty(v) {
  if (v === "" || v == null || v === false) return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") return Object.values(v).every(isEmpty);
  return false;
}
function fmtMonth(d) {
  const m = /^(\d{4})-(\d{2})/.exec(str(d));
  return m ? MONTHS[+m[2] - 1].slice(0, 3) + " " + m[1] : str(d);
}
const monthYear = () => MONTHS[NOW.getMonth()] + " " + THIS_YEAR;
function siteUrl(v) {
  if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(v)) return v;
  return "../" + (v.startsWith("#") ? "index.html" + v : v.replace(/^\.?\//, ""));
}
const datalists = {};
function listId(values) {
  const key = values.join("|");
  if (!datalists[key]) {
    datalists[key] = uid();
    document.body.append(h("datalist", { id: datalists[key] }, values.map((v) => h("option", { value: v }))));
  }
  return datalists[key];
}
function pref(name, def) {
  try { const v = localStorage.getItem("siteEditor." + name); return v == null ? def : v === "1"; } catch (e) { return def; }
}
function setPref(name, v) { try { localStorage.setItem("siteEditor." + name, v ? "1" : "0"); } catch (e) { /* ignore */ } }

/* ---------- JSON output, in the same compact style as the hand-written files ---------- */
const prim = (x) => x === null || typeof x !== "object";
// Anything that fits on one line (152 characters, counting indent and key) is written compactly; the rest is expanded.
function fmt(v, ind, keyLen) {
  ind = ind || "";
  if (prim(v)) return JSON.stringify(v);
  const flat = JSON.stringify(v);
  if (ind.length + (keyLen || 0) + flat.length <= 152) return flat;
  const ni = ind + "  ";
  if (Array.isArray(v)) return "[\n" + v.map((x) => ni + fmt(x, ni, 0)).join(",\n") + "\n" + ind + "]";
  const ks = Object.keys(v).filter((k) => v[k] !== undefined);
  return "{\n" + ks.map((k) => ni + JSON.stringify(k) + ": " + fmt(v[k], ni, JSON.stringify(k).length + 2)).join(",\n") + "\n" + ind + "}";
}

/* ---------- change tracking ---------- */
let dirtyTimer;
function changed() { clearTimeout(dirtyTimer); dirtyTimer = setTimeout(flushDirty, 150); }
function flushDirty() {
  clearTimeout(dirtyTimer);
  S.dirty = new Set(FILES.filter((f) => S.data[f] !== undefined && JSON.stringify(S.data[f]) !== S.saved[f]));
  updateChrome();
}
function setVal(obj, f, v) {
  if (f.optional && isEmpty(v)) delete obj[f.k]; else obj[f.k] = v;
  changed();
}

/* ---------- field renderers ---------- */
function renderFields(obj, fields, onChange) {
  const box = h("div", { class: "fields" });
  for (const f of fields) { const el = renderField(obj, f, onChange); if (el) box.append(el); }
  return box;
}
function fieldWrap(f, kids, helpTop) {
  const help = f.help ? h("div", { class: "fhelp" }, f.help) : null;
  return h("div", { class: "field" + (f.w ? " w" + f.w : "") }, helpTop ? [kids[0], help, kids.slice(1)] : [kids, help]);
}
function lbl(f, id) {
  if (f.label == null) return null;
  return h(id ? "label" : "div", { for: id, class: id ? null : "lbl" }, f.label, f.optional ? h("span", { class: "opt" }, " (optional)") : null);
}
function renderField(obj, f, onChange) {
  const t = f.t || "text";
  const id = uid();
  switch (t) {
    case "custom": return f.render(obj, onChange);
    case "bool": {
      const cb = h("input", { type: "checkbox", id, checked: !!obj[f.k] });
      cb.addEventListener("change", () => { setVal(obj, f, cb.checked); onChange && onChange(); });
      return fieldWrap(f, [f.w ? h("div", { class: "lbl" }, " ") : null, h("label", { class: "check", for: id }, cb, f.label)]);
    }
    case "html": case "textarea": {
      const ta = h("textarea", { id, rows: f.rows || 3, class: f.tall ? "tall" : null, placeholder: f.ph || null });
      ta.value = dec(obj[f.k]);
      const mark = () => ta.classList.toggle("is-ph", /^\s*\[[^\]]*\]\s*$/.test(ta.value));
      mark();
      ta.addEventListener("input", () => { mark(); setVal(obj, f, enc(ta.value)); onChange && onChange(); });
      return fieldWrap(f, [lbl(f, id), t === "html" ? htmlToolbar(ta) : null, ta]);
    }
    case "lines": {
      const ta = h("textarea", { id, rows: f.rows || Math.max(2, (obj[f.k] || []).length + 1) });
      ta.value = (obj[f.k] || []).map(dec).join("\n");
      ta.addEventListener("input", () => {
        setVal(obj, f, ta.value.split("\n").map((s) => s.trim()).filter(Boolean).map(enc));
        onChange && onChange();
      });
      return fieldWrap(f, [lbl(f, id), ta]);
    }
    case "paras": return fieldWrap(f, [lbl(f), parasField(obj, f, onChange)], true);
    case "rows": return fieldWrap(f, [lbl(f), rowsField(obj, f, onChange)], true);
    case "list": return fieldWrap(f, [lbl(f), listField(obj, f, onChange)], true);
    case "object": return fieldWrap(f, [lbl(f), objectField(obj, f, onChange)], true);
    case "select": return fieldWrap(f, [lbl(f, id), selectInput(obj, f, onChange, id)]);
    case "url": return fieldWrap(f, [lbl(f, id), urlField(obj, f, onChange, id)]);
    case "image": {
      const img = h("img", { class: "photo-preview", alt: "" });
      const show = () => { img.src = obj[f.k] ? siteUrl(obj[f.k]) + "?t=" + Date.now() : ""; img.style.visibility = obj[f.k] ? "" : "hidden"; };
      show();
      const ctl = urlField(obj, f, () => { show(); onChange && onChange(); }, id);
      return fieldWrap(f, [lbl(f, id), h("div", { class: "inline" }, img, ctl)]);
    }
    default: return fieldWrap(f, [lbl(f, id), textInput(obj, f, onChange, id)]);
  }
}
function textInput(obj, f, onChange, id) {
  const raw = f.raw || f.t === "url" || f.t === "image" || f.t === "date" || f.t === "num";
  const inp = h("input", {
    type: "text", id, class: f.mono ? "mono" : null, placeholder: f.ph || null,
    list: f.suggest ? listId(f.suggest) : null, spellcheck: raw ? "false" : null,
    inputmode: f.t === "num" ? "numeric" : null, "aria-label": f.label || f.ph || null,
    value: raw ? str(obj[f.k]) : dec(obj[f.k]),
  });
  const mark = () => {
    inp.classList.toggle("is-ph", /\[[^\]]*\]|20XX/.test(inp.value));
    if (f.t === "date") inp.classList.toggle("invalid", inp.value !== "" && !DATE_RE.test(inp.value));
  };
  mark();
  inp.addEventListener("input", () => {
    mark();
    const v = f.t === "num" ? numOrStr(inp.value) : raw ? inp.value.trim() : enc(inp.value);
    setVal(obj, f, v);
    onChange && onChange();
  });
  return inp;
}
function urlField(obj, f, onChange, id) {
  const inp = textInput(obj, { ...f, t: "url" }, onChange, id);
  if (!f.ph) inp.placeholder = "https://…";
  const open = h("button", { type: "button", class: "icon-btn", title: "Open this link in a new tab",
    onclick: () => { if (inp.value) window.open(siteUrl(inp.value), "_blank", "noopener"); } }, "↗");
  const up = S.canSave ? h("button", { type: "button", class: f.compact ? "icon-btn" : "btn small",
    title: "Upload a file from this computer and link to it",
    onclick: async () => {
      const p = await upload(f.accept);
      if (p) { inp.value = p; inp.dispatchEvent(new Event("input")); }
    } }, f.compact ? "⤒" : "Upload…") : null;
  return h("div", { class: "inline" }, inp, up, open);
}
function selectInput(obj, f, onChange, id) {
  const opts = (typeof f.opts === "function" ? f.opts() : f.opts).map((o) => (typeof o === "string" ? { v: o, l: o } : o));
  const cur = str(obj[f.k]);
  if (cur && !opts.some((o) => o.v === cur)) opts.push({ v: cur, l: cur });
  if (!cur) opts.unshift({ v: "", l: "— choose —" });
  const sel = h("select", { id, "aria-label": f.label || null }, opts.map((o) => h("option", { value: o.v }, strip(o.l))));
  sel.value = cur;
  sel.addEventListener("change", () => { setVal(obj, f, sel.value); onChange && onChange(); });
  return sel;
}
function htmlToolbar(ta) {
  function wrap(a, b) {
    const s = ta.selectionStart, e = ta.selectionEnd;
    const sel = ta.value.slice(s, e) || "text";
    ta.setRangeText(a + sel + b, s, e, "end");
    ta.setSelectionRange(s + a.length, s + a.length + sel.length);
    ta.focus();
    ta.dispatchEvent(new Event("input"));
  }
  const b = (label, title, fn) => h("button", { type: "button", title, onclick: fn }, label);
  return h("div", { class: "toolbar" },
    b(h("b", {}, "B"), "Bold", () => wrap("<b>", "</b>")),
    b(h("i", {}, "I"), "Italic", () => wrap("<i>", "</i>")),
    b("Link", "Turn the selected text into a link", () => {
      const url = prompt("Link address (https://…)");
      if (url) wrap('<a href="' + url.trim().replace(/"/g, "%22") + '" target="_blank" rel="noopener">', "</a>");
    }));
}
function actionBtn(label, title, disabled, fn, cls) {
  return h("button", { type: "button", class: "icon-btn " + (cls || ""), title, "aria-label": title, disabled,
    onclick: (e) => { e.stopPropagation(); fn(); } }, label);
}
function swap(arr, i, j) { const t = arr[i]; arr[i] = arr[j]; arr[j] = t; changed(); }
function itemActions(arr, i, redraw, o) {
  o = o || {};
  const act = h("div", { class: "item-actions", onclick: (e) => e.stopPropagation() });
  (o.extra || []).forEach((x) => act.append(x));
  if (o.move !== false) act.append(
    actionBtn("↑", "Move up", i === 0, () => { swap(arr, i, i - 1); redraw(); }),
    actionBtn("↓", "Move down", i === arr.length - 1, () => { swap(arr, i, i + 1); redraw(); }));
  if (o.dup) act.append(actionBtn("⧉", "Duplicate", false, () => {
    const c = clone(arr[i]); arr.splice(i + 1, 0, c); S.open.add(c); changed(); redraw();
  }));
  if (o.del !== false) act.append(actionBtn("✕", "Delete", false, () => {
    if (o.confirm && !isEmpty(arr[i]) && !confirm(o.confirm(arr[i]))) return;
    arr.splice(i, 1); changed(); redraw();
  }, "del"));
  return act;
}

function parasField(obj, f, onChange) {
  const box = h("div", { class: "rows" });
  const redraw = () => { draw(); onChange && onChange(); };
  function draw() {
    box.replaceChildren();
    const arr = obj[f.k] || [];
    arr.forEach((s, i) => {
      const ta = h("textarea", { rows: f.rows || 3, "aria-label": (f.label || "") + " " + (i + 1) });
      ta.value = dec(s);
      const mark = () => ta.classList.toggle("is-ph", /^\s*\[[^\]]*\]\s*$/.test(ta.value));
      mark();
      ta.addEventListener("input", () => { mark(); arr[i] = enc(ta.value); changed(); onChange && onChange(); });
      box.append(h("div", { class: "row" }, h("div", { class: "cell" }, htmlToolbar(ta), ta),
        itemActions(arr, i, redraw, { confirm: () => "Delete this paragraph?" })));
    });
    box.append(h("div", {}, h("button", { type: "button", class: "btn small add", onclick: () => {
      if (!obj[f.k]) obj[f.k] = [];
      obj[f.k].push(""); changed(); redraw();
      const tas = box.querySelectorAll("textarea"); tas[tas.length - 1].focus();
    } }, f.addLabel || "+ Add")));
  }
  draw();
  return box;
}

function rowsField(obj, f, onChange) {
  const box = h("div", { class: "rows" });
  const redraw = () => {
    if (f.optional && obj[f.k] && !obj[f.k].length) delete obj[f.k];
    changed(); draw(); onChange && onChange();
  };
  function draw() {
    box.replaceChildren();
    const arr = obj[f.k] || [];
    if (arr.length && f.head !== false) box.append(h("div", { class: "rows-head" },
      f.cols.map((c) => h("span", { class: c.w || null }, c.label || "")), h("span", { class: "pad" })));
    arr.forEach((it, i) => {
      const cells = f.cols.map((c) => {
        const cf = { ...c, label: null, ph: c.ph || c.label, compact: true };
        const ctl = c.t === "url" ? urlField(it, cf, onChange) : c.t === "select" ? selectInput(it, cf, onChange) : textInput(it, cf, onChange);
        return h("div", { class: "cell " + (c.w || "") }, ctl);
      });
      box.append(h("div", { class: "row" }, cells, itemActions(arr, i, redraw)));
    });
    if (!arr.length && f.emptyText) box.append(h("div", { class: "rows-empty" }, f.emptyText));
    box.append(h("div", {}, h("button", { type: "button", class: "btn small add", onclick: () => {
      if (!obj[f.k]) obj[f.k] = [];
      obj[f.k].push(f.make ? f.make() : Object.fromEntries(f.cols.map((c) => [c.k, ""])));
      redraw();
      const rows = box.querySelectorAll(".row"); const r = rows[rows.length - 1];
      r && r.querySelector("input").focus();
    } }, f.addLabel || "+ Add")));
  }
  draw();
  return box;
}

function objectField(obj, f, onChange) {
  const sub = obj[f.k] && typeof obj[f.k] === "object" ? obj[f.k] : {};
  return renderFields(sub, f.fields, () => {
    if (f.optional && isEmpty(sub)) delete obj[f.k]; else obj[f.k] = sub;
    changed(); onChange && onChange();
  });
}

function sumNodes(s) {
  const out = (s.tags || []).filter(Boolean).map((t) => h("span", { class: "tag " + (t.c || "") }, t.l));
  out.push(s.t ? s.t : h("span", { class: "empty" }, "(empty — click to fill in)"));
  if (s.s) out.push(h("span", { class: "sub" }, "  ·  " + s.s));
  return out;
}

function listField(obj, f, onChange) {
  const key = S.page + ":" + f.k + ":" + (f.key || "");
  const st = S.filters[key] || (S.filters[key] = { q: "", sel: "" });
  const itemsBox = h("div", { class: "items" });
  const countEl = h("span", { class: "count" });
  const elMap = new Map();
  const redraw = () => { draw(); onChange && onChange(); };
  const fieldsFor = (it) => (typeof f.fields === "function" ? f.fields(it) : f.fields);
  function reveal(it) {
    const el = elMap.get(it);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const inp = el.querySelector(".item-body input, .item-body textarea");
    inp && inp.focus({ preventScroll: true });
  }

  const tools = [];
  let search = null;
  if (f.search) {
    search = h("input", { type: "search", placeholder: f.search, value: st.q, "aria-label": f.search });
    search.addEventListener("input", () => { st.q = search.value; draw(); });
    tools.push(search);
  }
  if (f.filter) {
    const sel = h("select", { "aria-label": "Filter" },
      h("option", { value: "" }, f.filter.all), f.filter.opts().map((o) => h("option", { value: o.v }, strip(o.l))));
    sel.value = st.sel;
    sel.addEventListener("change", () => { st.sel = sel.value; draw(); });
    tools.push(sel);
  }
  if (tools.length) tools.push(countEl);

  function itemEl(arr, i) {
    const it = arr[i];
    if (!S.seen.has(it)) { S.seen.add(it); if (f.defaultOpen) S.open.add(it); }
    const ctx = { arr, i, redraw, reveal };
    const acts = itemActions(arr, i, redraw, {
      move: !f.sortView && !f.fixed, del: !f.fixed, dup: !f.fixed && f.dup !== false,
      extra: f.actions ? f.actions(it, ctx) : [],
      confirm: (x) => 'Delete "' + short(f.sum(x).t || "this entry", 60) + '"?',
    });
    if (f.flat) {
      const el = h("div", { class: "item flat" }, renderFields(it, fieldsFor(it), onChange), acts);
      elMap.set(it, el);
      return el;
    }
    const el = h("div", { class: "item" + (S.open.has(it) ? " open" : "") });
    const sumEl = h("div", { class: "summary" });
    const fillSum = () => sumEl.replaceChildren(...sumNodes(f.sum(it)));
    fillSum();
    let body = null;
    const openBody = () => {
      body = h("div", { class: "item-body" }, renderFields(it, fieldsFor(it), () => { fillSum(); onChange && onChange(); }));
      el.append(body);
    };
    const head = h("div", { class: "item-head", role: "button", tabindex: "0", "aria-expanded": String(S.open.has(it)) },
      h("span", { class: "caret" }, "▶"), sumEl, acts);
    const toggle = () => {
      if (S.open.has(it)) { S.open.delete(it); el.classList.remove("open"); body && body.remove(); body = null; }
      else { S.open.add(it); el.classList.add("open"); openBody(); }
      head.setAttribute("aria-expanded", String(S.open.has(it)));
    };
    head.addEventListener("click", toggle);
    head.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === head) { e.preventDefault(); toggle(); } });
    el.append(head);
    if (S.open.has(it)) openBody();
    elMap.set(it, el);
    return el;
  }

  function draw() {
    const arr = obj[f.k] || [];
    let idx = arr.map((_, i) => i);
    if (st.q) {
      const words = st.q.toLowerCase().split(/\s+/).filter(Boolean);
      idx = idx.filter((i) => { const t = dec(JSON.stringify(arr[i])).toLowerCase(); return words.every((w) => t.includes(w)); });
    }
    if (f.filter && st.sel) idx = idx.filter((i) => f.filter.test(arr[i], st.sel));
    if (f.sortView) idx.sort((a, b) => f.sortView(arr[a], arr[b]) || a - b);
    itemsBox.replaceChildren();
    elMap.clear();
    let lastG = null;
    for (const i of idx) {
      if (f.groupBy) {
        const g = f.groupBy(arr[i]);
        if (g !== lastG) { itemsBox.append(h("div", { class: "group-h" }, g)); lastG = g; }
      }
      itemsBox.append(itemEl(arr, i));
    }
    const noun = f.noun || "entries";
    countEl.textContent = idx.length === arr.length ? arr.length + " " + noun : idx.length + " of " + arr.length + " shown";
    if (!arr.length) itemsBox.append(h("div", { class: "rows-empty" }, f.emptyText || "Nothing here yet."));
    else if (!idx.length) itemsBox.append(h("div", { class: "rows-empty" }, "Nothing matches the filter."));
  }

  const add = f.fixed ? null : h("div", { class: "list-add" }, h("button", { type: "button", class: "btn add", onclick: () => {
    const n = f.make ? f.make(st) : {};
    if (!obj[f.k]) obj[f.k] = [];
    if (f.addAt === "top") obj[f.k].unshift(n); else obj[f.k].push(n);
    S.seen.add(n); S.open.add(n);
    st.q = ""; if (search) search.value = "";
    changed(); redraw(); reveal(n);
  } }, f.addLabel || "+ Add"));

  draw();
  return h("div", { class: "list" }, tools.length ? h("div", { class: "list-tools" }, tools) : null,
    f.addAt === "top" ? add : null, itemsBox, f.addAt === "top" ? null : add);
}

/* ---------- uploads, dialogs, toasts ---------- */
function upload(accept) {
  return new Promise((res) => {
    const inp = h("input", { type: "file", accept: accept || null });
    inp.addEventListener("change", async () => {
      const file = inp.files[0];
      if (!file) return res(null);
      toast("Uploading " + file.name + "…");
      try {
        const r = await fetch("/api/upload?name=" + encodeURIComponent(file.name), {
          method: "POST", headers: { "X-Site-Editor": "1", "Content-Type": "application/octet-stream" }, body: file });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error);
        toast("Uploaded to " + j.path + ". Upload the files/ folder too when you publish.");
        res(j.path);
      } catch (e) { toast("Upload failed: " + e.message, true); res(null); }
    });
    inp.click();
  });
}
let toastT;
function toast(msg, err) {
  const t = $("#toast");
  t.replaceChildren(...[msg].flat());
  t.className = "show" + (err ? " err" : "");
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.className = ""; }, err ? 8000 : 4500);
}
function openDialog(o) {
  return new Promise((res) => {
    const dlg = $("#dlg");
    const msg = h("span", { class: "msg" });
    let done = false;
    const close = (v) => { if (done) return; done = true; dlg.close(); res(v); };
    const btns = o.buttons.map((b) => h("button", { type: "button", class: "btn " + (b.cls || ""), onclick: () => {
      if (b.onClick) { const r = b.onClick(msg); if (r === false) return; close(r === undefined ? b.value : r); }
      else close(b.value);
    } }, b.label));
    dlg.replaceChildren(h("div", { class: "dlg" },
      h("div", { class: "dlg-h" }, h("h3", {}, o.title), h("button", { type: "button", class: "icon-btn", title: "Close", onclick: () => close(null) }, "✕")),
      h("div", { class: "dlg-b" }, o.body),
      h("div", { class: "dlg-f" }, msg, btns)));
    dlg.onclose = () => { if (!done) { done = true; res(null); } };
    dlg.showModal();
  });
}
function jsonError(e, text) {
  const m = /position (\d+)/.exec(e.message);
  if (!m) return e.message;
  const line = text.slice(0, +m[1]).split("\n").length;
  return e.message.replace(/ in JSON at position \d+.*/, "") + " (line " + line + ")";
}

/* ---------- schema helpers ---------- */
const LINK_LABELS = ["video", "slides", "pdf", "notes", "code", "DOI", "arXiv", "link", "tutorial"];
const linkRows = (k, label, extra) => ({ k: k || "links", label: label === undefined ? "Links" : label, t: "rows", addLabel: "+ Add link",
  cols: [{ k: "label", label: "Link text", w: "narrow", suggest: LINK_LABELS }, { k: "url", label: "Address", t: "url" }],
  make: () => ({ label: "", url: "" }), ...extra });
const pageText = (help) => ({ id: "page", title: "Page heading", help: help || "The title and the line under it at the top of the page.",
  fields: [{ k: "title", label: "Title" }, { k: "intro", label: "Introduction", t: "html" }] });
function acadYear(session, year) {
  const y = Number(year);
  if (!y) return "";
  const a = /spring/i.test(session) ? y - 1 : y;
  return a + "-" + String((a + 1) % 100).padStart(2, "0");
}
function courseId(c) {
  const base = str(c.code || strip(c.title)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "course";
  return base + "-" + str(c.session || "term").toLowerCase() + "-" + str(c.year || THIS_YEAR);
}
function inputWithButton(obj, f, onChange, btnLabel, btnTitle, compute) {
  const id = uid();
  const inp = textInput(obj, f, onChange, id);
  const btn = h("button", { type: "button", class: "btn small", title: btnTitle, onclick: () => {
    inp.value = compute(); inp.dispatchEvent(new Event("input"));
  } }, btnLabel);
  return fieldWrap(f, [lbl(f, id), h("div", { class: "inline" }, inp, btn)]);
}
const sections = () => (S.data.publications.sections || []);
const talkSections = () => (S.data.talks.sections || []);

function rerender() { const y = window.scrollY; renderPage(); window.scrollTo(0, y); }

/* ---------- the pages ---------- */
const UNIT_FIELDS = [
  { k: "title", label: "Unit title", w: 4 },
  { k: "selfReading", label: "Self reading", t: "bool", optional: true, w: 2 },
  { k: "reference", label: "Reading (e.g. TB-Chapter 9)", w: 6 },
  { t: "custom", render: lecturesField },
];
function lecturesField(unit, onChange) {
  const box = h("div", { class: "field" });
  const redraw = () => { draw(); onChange && onChange(); };
  function draw() {
    const arr = unit.lectures || [];
    const list = h("div", { class: "lectures" });
    arr.forEach((lec, i) => {
      list.append(h("div", { class: "lecture" },
        textInput(lec, { k: "no", t: "num", ph: "No.", label: "Lecture number" }, onChange),
        textInput(lec, { k: "topic", ph: "Topic", label: "Topic" }, onChange),
        h("div", { class: "date" }, textInput(lec, { k: "date", t: "date", ph: "YYYY-MM-DD", label: "Date" }, onChange)),
        itemActions(arr, i, redraw, { confirm: (l) => 'Delete lecture "' + short(strip(l.topic) || "untitled", 50) + '"?' }),
        h("div", { class: "links-cell" }, rowsField(lec, linkRows("links", null, { head: false, addLabel: "+ Link",
          make: () => ({ label: "video", url: "" }) }), onChange))));
    });
    box.replaceChildren(h("div", { class: "lbl" }, "Lectures (" + arr.length + ")"),
      h("div", { class: "fhelp", style: "margin:0 0 6px" }, "Number, topic and date (YYYY-MM-DD; leave empty if unknown). Non-lecture rows like a quiz can use \"-\" as the number."),
      list,
      h("button", { type: "button", class: "btn small add", onclick: () => {
        if (!unit.lectures) unit.lectures = [];
        const nums = unit.lectures.map((l) => l.no).filter((n) => typeof n === "number");
        unit.lectures.push({ no: nums.length ? Math.max(...nums) + 1 : 1, topic: "", date: "", links: [] });
        changed(); redraw();
        const rows = box.querySelectorAll(".lecture"); rows[rows.length - 1].querySelectorAll("input")[1].focus();
      } }, "+ Add lecture"));
  }
  draw();
  return box;
}

function memberFields(alumni) {
  return [
    { k: "name", label: "Name", w: 4 },
    { k: "year", label: alumni ? "Year graduated" : "Year joined", w: 2, ph: String(THIS_YEAR) },
    { k: "topic", label: alumni ? "Thesis / project title" : "Research topic", t: "html", rows: 2 },
    { k: "url", label: "Personal page (the name becomes a link)", t: "url", w: 3 },
    { k: "topicUrl", label: "Link for the thesis title", t: "url", w: 3, optional: true },
    { k: "note", label: "Note", w: 3, ph: "e.g. joined 2024" },
    { k: "coAdvisor", label: "Co-advisor", w: 3, optional: true, ph: "Prof. X" },
    alumni ? { k: "now", label: "Current position", optional: true, ph: "Software Engineer, Google" } : null,
    { k: "placeholder", label: "Placeholder (shown greyed out until real details are filled in)", t: "bool", optional: true },
  ].filter(Boolean);
}

function nextSemester(c, ctx) {
  const n = clone(c);
  n.year = (Number(c.year) || THIS_YEAR) + 1;
  n.academicYear = acadYear(n.session, n.year);
  let id = courseId(n), k = 2;
  while (ctx.arr.some((x) => x.id === id)) id = courseId(n) + "-" + (k++);
  n.id = id;
  n.announcements = [];
  (n.units || []).forEach((u) => (u.lectures || []).forEach((l) => { if ("date" in l) l.date = ""; }));
  ctx.arr.unshift(n);
  S.seen.add(n); S.open.add(n);
  changed(); ctx.redraw(); ctx.reveal(n);
  toast("Created " + n.title + " (" + n.session + " " + n.year + "). Announcements and lecture dates were cleared; check the rest.");
}

const PAGES = [
  {
    id: "site", file: "site", title: "Site settings", view: "index.html",
    intro: "Name, photo, profile links, menu and contact details. These appear on every page.",
    cards: [
      { id: "identity", title: "Name and position", fields: [
        { k: "name", label: "Name", w: 3 },
        { k: "eyebrow", label: "Small line above the name", w: 3 },
        { k: "position", label: "Position", t: "text" },
        { k: "affiliations", label: "Affiliations", t: "lines", help: "One per line." },
        { k: "photo", label: "Photo", t: "image", accept: "image/*", help: "Upload a new picture (a portrait shape, about 4:5, works best)." },
        { k: "cv", label: "CV", t: "url", accept: ".pdf", help: "Upload your CV as a PDF. A \"CV →\" link then appears on the home and publications pages. Leave empty to hide it." },
        { k: "lastUpdated", label: "\"Last updated\" (bottom of every page)", w: 3 },
        { t: "custom", render: () => {
          const cb = h("input", { type: "checkbox", checked: pref("autoDate", true) });
          cb.addEventListener("change", () => setPref("autoDate", cb.checked));
          return h("div", { class: "field w3" }, h("div", { class: "lbl" }, " "),
            h("label", { class: "check" }, cb, "Set it to the current month whenever I save"));
        } },
        { k: "highlightAuthors", label: "Names shown in bold in publication author lists", t: "lines", help: "One spelling per line, exactly as written in the papers." },
        { k: "description", label: "Description for search engines", t: "textarea", rows: 2 },
      ] },
      { id: "profiles", title: "Profile links", help: "Shown under your name on the home page.", fields: [
        { k: "profiles", label: null, t: "rows", addLabel: "+ Add profile link",
          cols: [{ k: "label", label: "Name", w: "narrow", suggest: ["Google Scholar", "DBLP", "ORCID", "ResearchGate", "LinkedIn", "GitHub", "YouTube"] }, { k: "url", label: "Address", t: "url" }] },
      ] },
      { id: "menu", title: "Menu", help: "The menu bar on every page, in this order.", fields: [
        { k: "nav", label: null, t: "rows", addLabel: "+ Add menu item",
          cols: [{ k: "label", label: "Text", w: "narrow" }, { k: "href", label: "Page", raw: true, suggest: ["index.html", "publications.html", "projects.html", "talks.html", "students.html", "teaching.html", "index.html#research", "index.html#contact"] }] },
      ] },
      { id: "contact", title: "Contact details", path: "contact", fields: [
        { k: "address", label: "Postal address", t: "lines", help: "One line per row." },
        { k: "office", label: "Office (shown under your name on the home page)", w: 6 },
        { k: "email", label: "Email", raw: true, w: 3 },
        { k: "phone", label: "Phone", raw: true, w: 3 },
      ] },
      { id: "footer", title: "Footer", fields: [{ k: "footer", label: "Footer text", t: "html", rows: 2 }] },
    ],
  },
  {
    id: "home", file: "home", title: "Home page", view: "index.html",
    intro: "Everything in the numbered sections of the home page.",
    cards: [
      { id: "about", title: "About", fields: [
        { k: "lede", label: "Opening paragraph", t: "html", tall: true },
        { k: "bio", label: "Biography paragraphs", t: "paras", addLabel: "+ Add paragraph", rows: 5 },
        { k: "aboutNote", label: "Note for students (end of About)", t: "html", rows: 2 },
        { k: "cta", label: "Links under About", t: "rows", help: "The CV link uses the CV file from Site settings.", addLabel: "+ Add link",
          cols: [{ k: "label", label: "Text", w: "narrow" }, { k: "href", label: "Page", raw: true }] },
      ] },
      { id: "news", title: "News", help: "Newest first. Dates are year-month, e.g. " + THIS_MONTH + ", shown as \"" + fmtMonth(THIS_MONTH) + "\".", fields: [
        { k: "news", label: null, t: "list", flat: true, addAt: "top", addLabel: "+ Add news item",
          make: () => ({ date: THIS_MONTH, text: "" }), sum: (x) => ({ t: strip(x.text) }),
          fields: [{ k: "date", label: "Date", t: "date", ph: "YYYY-MM", w: 1 }, { k: "text", label: "News", t: "html", rows: 2, w: 5 }] },
      ] },
      { id: "research", title: "Research", path: "research", fields: [
        { k: "intro", label: "Introduction", t: "html", rows: 2 },
        { k: "areas", label: "Research areas", t: "list", noun: "areas", addLabel: "+ Add research area",
          make: () => ({ title: "", text: "" }), sum: (a) => ({ t: strip(a.title), s: short(strip(a.text), 80) }),
          fields: [{ k: "title", label: "Title" }, { k: "text", label: "Description", t: "html", rows: 4 }] },
      ] },
      { id: "teaching", title: "Teaching (short text)", help: "The courses themselves are edited under Teaching in the left menu.", fields: [
        { k: "teaching", label: "Text", t: "html", rows: 3 },
      ] },
      { id: "students", title: "Students (short text)", path: "students", help: "The student lists are edited under Students in the left menu.", fields: [
        { k: "text", label: "Text", t: "html", rows: 2 },
        { k: "prospective", label: "Prospective students", t: "html", rows: 2 },
      ] },
      { id: "experience", title: "Experience", help: "Newest first.", fields: [
        { k: "experience", label: null, t: "list", flat: true, addAt: "top", addLabel: "+ Add position",
          make: () => ({ years: "", text: "" }), sum: (x) => ({ t: strip(x.text) }),
          fields: [{ k: "years", label: "Years", w: 2, ph: "August 2020 – Present" }, { k: "text", label: "Position", t: "html", rows: 2, w: 4 }] },
      ] },
      { id: "education", title: "Education", help: "Newest first.", fields: [
        { k: "education", label: null, t: "list", flat: true, addAt: "top", addLabel: "+ Add degree",
          make: () => ({ years: "", text: "" }), sum: (x) => ({ t: strip(x.text) }),
          fields: [{ k: "years", label: "Years", w: 2 }, { k: "text", label: "Degree", t: "html", rows: 2, w: 4 }] },
      ] },
      { id: "awards", title: "Awards and honours", help: "Newest first.", fields: [
        { k: "awards", label: null, t: "list", flat: true, addAt: "top", addLabel: "+ Add award",
          make: () => ({ year: String(THIS_YEAR), text: "" }), sum: (x) => ({ t: strip(x.text) }),
          fields: [{ k: "year", label: "Year", w: 1 }, { k: "text", label: "Award", t: "html", rows: 2, w: 5 }] },
      ] },
      { id: "service", title: "Service", help: "Committees, reviewing and similar roles. Text in [square brackets] is a placeholder shown greyed out.", fields: [
        { k: "service", label: null, t: "paras", rows: 2, addLabel: "+ Add role" },
      ] },
    ],
  },
  {
    id: "publications", file: "publications", title: "Publications", view: "publications.html",
    intro: "The site sorts papers by year and numbers them automatically (C14, J18, …), so the order here doesn't matter.",
    cards: [
      { id: "papers", title: "Papers", fields: [
        { k: "papers", label: null, t: "list", noun: "papers", addAt: "top", addLabel: "+ Add paper", search: "Search title, author, venue…",
          filter: { all: "All types", opts: () => sections().map((s) => ({ v: s.type, l: s.title })), test: (p, v) => p.type === v },
          sortView: (a, b) => {
            const order = sections().map((s) => s.type);
            return (order.indexOf(a.type) - order.indexOf(b.type)) || ((Number(b.year) || 0) - (Number(a.year) || 0));
          },
          groupBy: (p) => { const s = sections().find((x) => x.type === p.type); return s ? strip(s.title) : "Unknown type: " + p.type; },
          make: (st) => ({ year: THIS_YEAR, type: st.sel || "conference", title: "", authors: ["Janibul Bashir"], venue: "", links: [] }),
          sum: (p) => {
            const s = sections().find((x) => x.type === p.type);
            return { t: strip(p.title), s: [p.year, short(strip(p.venue), 60)].filter(Boolean).join(" · "),
              tags: [s && s.prefix ? { l: s.prefix } : null, p.source ? { l: "check", c: "warn" } : null,
                p.placeholder ? { l: "placeholder", c: "warn" } : null, p.award ? { l: strip(p.award), c: "ok" } : null] };
          },
          fields: [
            { t: "custom", render: (p, onChange) => {
              if (!p.source) return null;
              const box = h("div", { class: "field" }, h("div", { class: "notice" }, h("span", {}, "⚠ " + p.source),
                h("button", { type: "button", class: "btn small", onclick: () => { delete p.source; changed(); box.remove(); onChange && onChange(); } },
                  "It's correct: remove this note")));
              return box;
            } },
            { k: "title", label: "Title", t: "html", rows: 2 },
            { k: "authors", label: "Authors", t: "lines", help: "One author per line. Names listed under Site settings → \"Names shown in bold\" appear in bold." },
            { k: "venue", label: "Venue (journal / conference, volume, pages)", t: "html", rows: 2 },
            { k: "type", label: "Section", t: "select", w: 2, opts: () => sections().map((s) => ({ v: s.type, l: s.title })) },
            { k: "year", label: "Year", t: "num", w: 1 },
            { k: "award", label: "Award (highlighted)", w: 3, optional: true, ph: "Best Paper Award" },
            { k: "badge", label: "Badge (grey)", w: 2, optional: true, ph: "Poster", suggest: ["Workshop", "Poster", "Book chapter", "Short paper"] },
            { k: "placeholder", label: "Placeholder (greyed out)", t: "bool", optional: true, w: 4 },
            linkRows("links", "Links", { help: "e.g. DOI, pdf, arXiv, code, slides. Upload a PDF with ⤒." }),
            { k: "abstract", label: "Abstract (shown behind an \"abstract\" toggle)", t: "textarea", rows: 4, optional: true },
          ] },
      ] },
      pageText(),
      { id: "sections", title: "Sections (advanced)", help: "The sections of the page. The prefix is the letter used for numbering (C1, J1, …). Change only if you know you need to.", fields: [
        { k: "sections", label: null, t: "rows", addLabel: "+ Add section",
          cols: [{ k: "type", label: "Type", w: "narrow", raw: true }, { k: "prefix", label: "Prefix", w: "narrow", raw: true }, { k: "title", label: "Heading", w: "wide" }, { k: "count", label: "Summary wording" }] },
      ] },
    ],
  },
  {
    id: "projects", file: "projects", title: "Patents & projects", view: "projects.html",
    intro: "Patents and externally funded research projects.",
    cards: [
      { id: "patents", title: "Patents", fields: [
        { k: "patents", label: null, t: "list", noun: "patents", addAt: "top", addLabel: "+ Add patent",
          make: () => ({ title: "", number: "", office: "Indian Patent Office", inventors: "Janibul Bashir", filed: "", year: THIS_YEAR, granted: "", status: "Filed", url: "" }),
          sum: (p) => ({ t: strip(p.title), s: p.number, tags: [{ l: p.status || "?", c: p.status === "Granted" ? "ok" : "" }] }),
          fields: [
            { k: "title", label: "Title", t: "html", rows: 2 },
            { k: "inventors", label: "Inventors", w: 4 },
            { k: "status", label: "Status", t: "select", opts: ["Filed", "Published", "Granted"], w: 2 },
            { k: "number", label: "Application number", raw: true, w: 2 },
            { k: "office", label: "Patent office", w: 2 },
            { k: "year", label: "Year", t: "num", w: 2 },
            { k: "filed", label: "Filed on", t: "date", ph: "YYYY-MM-DD", w: 3 },
            { k: "granted", label: "Granted on", t: "date", ph: "YYYY-MM", w: 3 },
            { k: "url", label: "Link", t: "url" },
          ] },
      ] },
      { id: "grants", title: "Funded projects", fields: [
        { k: "grants", label: null, t: "list", noun: "projects", addAt: "top", addLabel: "+ Add project",
          make: () => ({ title: "", agency: "", scheme: "", role: "PI", amount: "", year: String(THIS_YEAR), status: "Ongoing" }),
          sum: (g) => ({ t: strip(g.title), s: [strip(g.agency), g.role, g.year].filter(Boolean).join(" · "), tags: [{ l: g.status || "?", c: g.status === "Ongoing" ? "acc" : "" }] }),
          fields: [
            { k: "title", label: "Title", t: "html", rows: 2 },
            { k: "agency", label: "Funding agency", w: 2 },
            { k: "scheme", label: "Scheme", w: 4 },
            { k: "role", label: "Role", w: 2, suggest: ["PI", "Co-PI", "Spoke Co-PI"] },
            { k: "amount", label: "Amount", w: 2, ph: "₹8 lakh" },
            { k: "year", label: "Year", w: 1 },
            { k: "status", label: "Status", t: "select", opts: ["Ongoing", "Completed"], w: 1 },
          ] },
      ] },
      pageText(),
    ],
  },
  {
    id: "students", file: "students", title: "Students", view: "students.html",
    intro: "Current students and alumni. Empty groups are hidden on the site. When a student graduates, use \"Move to…\" to move them to the matching alumni group.",
    cards: [
      { id: "groups", title: "Groups", fields: [
        { k: "groups", label: null, t: "list", fixed: true, defaultOpen: true, noun: "groups",
          sum: (g) => ({ t: strip(g.title), s: (g.members || []).length + " " + ((g.members || []).length === 1 ? "person" : "people"),
            tags: [{ l: g.category === "alumni" ? "Alumni" : "Current", c: g.category === "alumni" ? "" : "acc" }] }),
          fields: (g) => [
            { k: "title", label: "Group heading" },
            { k: "members", label: null, t: "list", key: g.id, noun: "people", addLabel: "+ Add person",
              make: () => ({ name: "", topic: "", year: String(THIS_YEAR), url: "", note: "" }),
              sum: (m) => ({ t: strip(m.name), s: [short(strip(m.topic), 70), m.year].filter(Boolean).join(" · "),
                tags: [m.placeholder ? { l: "placeholder", c: "warn" } : null] }),
              actions: (m, ctx) => {
                const groups = S.data.students.groups || [];
                const sel = h("select", { title: "Move to another group", "aria-label": "Move to another group" },
                  h("option", { value: "" }, "Move to…"),
                  groups.filter((x) => x.members !== ctx.arr).map((x) => h("option", { value: x.id }, strip(x.title))));
                sel.addEventListener("change", () => {
                  const target = groups.find((x) => x.id === sel.value);
                  if (!target) return;
                  ctx.arr.splice(ctx.arr.indexOf(m), 1);
                  (target.members || (target.members = [])).unshift(m);
                  S.open.add(target);
                  changed(); rerender();
                  toast(target.category === "alumni"
                    ? "Moved to " + strip(target.title) + ". Update the year to the graduation year and add their current position."
                    : "Moved to " + strip(target.title) + ".");
                });
                return [sel];
              },
              fields: memberFields(g.category === "alumni") },
          ] },
      ] },
      { id: "page", title: "Page heading", fields: [
        { k: "title", label: "Title" },
        { k: "intro", label: "Introduction", t: "html", rows: 2 },
        { k: "prospective", label: "Note for prospective students", t: "html", rows: 3 },
      ] },
    ],
  },
  {
    id: "talks", file: "talks", title: "Talks", view: "talks.html",
    intro: "Talks are sorted newest first on the site automatically.",
    cards: [
      { id: "talks", title: "Talks", fields: [
        { k: "talks", label: null, t: "list", noun: "talks", addAt: "top", addLabel: "+ Add talk", search: "Search talks…",
          filter: { all: "All sections", opts: () => talkSections().map((s) => ({ v: s.id, l: s.title })), test: (t, v) => t.section === v },
          sortView: (a, b) => {
            const order = talkSections().map((s) => s.id);
            return (order.indexOf(a.section) - order.indexOf(b.section)) || str(b.date).localeCompare(str(a.date));
          },
          groupBy: (t) => { const s = talkSections().find((x) => x.id === t.section); return s ? strip(s.title) : "Unknown section: " + t.section; },
          make: (st) => ({ section: st.sel || "invited", title: "", venue: "", date: THIS_MONTH, place: "", links: [] }),
          sum: (t) => ({ t: strip(t.title), s: [strip(t.venue), fmtMonth(t.date)].filter(Boolean).join(" · "),
            tags: [t.placeholder ? { l: "placeholder", c: "warn" } : null] }),
          fields: [
            { k: "title", label: "Title", t: "html", rows: 2 },
            { k: "section", label: "Section", t: "select", w: 2, opts: () => talkSections().map((s) => ({ v: s.id, l: s.title })) },
            { k: "date", label: "Date", t: "date", ph: "YYYY-MM", w: 2 },
            { k: "place", label: "City", w: 2 },
            { k: "venue", label: "Host / event" },
            linkRows("links", "Links", { help: "e.g. slides, video." }),
            { k: "placeholder", label: "Placeholder (greyed out)", t: "bool", optional: true },
          ] },
      ] },
      pageText(),
    ],
  },
  {
    id: "teaching", file: "teaching", title: "Teaching", view: "teaching.html",
    intro: "Each semester a course is taught is a separate entry with its own page. To start a new semester, open last year's course and press \"New semester\": it copies the course with the year moved on.",
    cards: [
      { id: "courses", title: "Courses", fields: [
        { k: "courses", label: null, t: "list", noun: "courses", addAt: "top", addLabel: "+ Add course", search: "Search courses…",
          filter: { all: "All years", opts: () => [...new Set((S.data.teaching.courses || []).map((c) => c.academicYear))].map((y) => ({ v: y, l: y })),
            test: (c, v) => c.academicYear === v },
          groupBy: (c) => c.academicYear || "No academic year",
          make: () => ({ id: "", title: "", code: "", session: "Autumn", year: THIS_YEAR, academicYear: acadYear("Autumn", THIS_YEAR),
            institute: "NIT Srinagar", instructor: "Dr. Janibul Bashir", days: "", venue: "", announcements: [], units: [] }),
          sum: (c) => ({ t: strip(c.title), s: [c.session, c.year].filter(Boolean).join(" "),
            tags: [c.code ? { l: c.code } : null, c.website ? { l: "external site", c: "acc" } : null] }),
          actions: (c, ctx) => [h("button", { type: "button", class: "btn small", title: "Copy this course for the next year",
            onclick: (e) => { e.stopPropagation(); nextSemester(c, ctx); } }, "New semester")],
          fields: [
            { k: "title", label: "Course title", w: 4 },
            { k: "code", label: "Code", w: 2, ph: "ITT303" },
            { k: "session", label: "Semester", t: "select", opts: ["Autumn", "Spring", "Summer"], w: 2 },
            { k: "year", label: "Year", t: "num", w: 1 },
            { t: "custom", render: (c, onChange) => inputWithButton(c, { k: "academicYear", label: "Academic year", raw: true, w: 3, ph: "2026-27" },
              onChange, "From semester", "Work it out from the semester and year", () => acadYear(c.session, c.year)) },
            { t: "custom", render: (c, onChange) => inputWithButton(c, { k: "id", label: "Page ID (must be unique)", raw: true, mono: true,
              help: "Used in the course page address: course.html?id=…" }, onChange, "Generate", "Make an ID from the code, semester and year", () => courseId(c)) },
            { k: "institute", label: "Institute", w: 3, optional: true },
            { k: "instructor", label: "Instructor", w: 3, optional: true },
            { k: "days", label: "Lecture days and times", w: 3, optional: true, ph: "Mon, Tue, Wed (10–11 am)" },
            { k: "venue", label: "Venue", w: 3, optional: true },
            { k: "description", label: "Short description (under the heading)", t: "html", rows: 2, optional: true },
            { k: "overview", label: "Overview", t: "html", rows: 3, optional: true },
            { k: "prerequisites", label: "Prerequisites", optional: true },
            { k: "playlist", label: "Video playlist", t: "object", optional: true, fields: [
              { k: "label", label: "Link text", w: 2, ph: "Video playlist" }, { k: "url", label: "Address", t: "url", w: 4 }] },
            { k: "website", label: "External course website", t: "url", optional: true,
              help: "Only if the course has its own website: the Teaching page then links there instead of this course page." },
            { k: "announcements", label: "Announcements", t: "rows", addLabel: "+ Add announcement", help: "Shown in this order, so put the newest first.",
              cols: [{ k: "text", label: "Announcement", w: "wide" }, { k: "label", label: "Link text", w: "narrow" }, { k: "url", label: "Link (optional)", t: "url" }] },
            { k: "textbooks", label: "Textbooks", t: "rows", optional: true, addLabel: "+ Add book",
              cols: [{ k: "type", label: "Type", w: "narrow", suggest: ["Text Book (TB 1)", "Text Book (TB 2)", "Reference (R1)", "Reference (R2)"] }, { k: "title", label: "Title", w: "wide" }, { k: "author", label: "Author" }] },
            { k: "references", label: "Other resources", t: "rows", optional: true, addLabel: "+ Add resource",
              cols: [{ k: "text", label: "Text", w: "wide" }, { k: "label", label: "Link text", w: "narrow" }, { k: "url", label: "Link", t: "url" }] },
            { k: "units", label: "Lecture schedule", t: "list", noun: "units", addLabel: "+ Add unit",
              help: "The schedule is split into units (topics), each with its own numbered lectures.",
              make: () => ({ title: "", reference: "", lectures: [] }),
              sum: (u) => ({ t: strip(u.title), s: (u.lectures || []).length + " lectures" + (u.reference ? " · " + strip(u.reference) : ""),
                tags: [u.selfReading ? { l: "Self reading", c: "acc" } : null] }),
              fields: UNIT_FIELDS },
          ] },
      ] },
      { id: "playlists", title: "Recorded lectures (YouTube playlists)", fields: [
        { k: "playlists", label: null, t: "rows", addLabel: "+ Add playlist", cols: [{ k: "title", label: "Title" }, { k: "url", label: "Address", t: "url" }] },
      ] },
      { id: "videos", title: "Tutorial videos", fields: [
        { k: "videos", label: null, t: "rows", addLabel: "+ Add video", cols: [{ k: "title", label: "Title" }, { k: "url", label: "Address", t: "url" }] },
      ] },
      pageText(),
    ],
  },
];
const pageOf = (file) => PAGES.find((p) => p.file === file);

/* ---------- checks before saving ---------- */
const VALIDATE = {
  teaching(d) {
    const out = [], seen = {};
    (d.courses || []).forEach((c, i) => {
      const name = strip(c.title) || "Course #" + (i + 1);
      const label = name + (c.session ? " (" + c.session + " " + c.year + ")" : "");
      if (!c.title) out.push("Course #" + (i + 1) + " has no title.");
      if (!c.id) out.push(label + ": the page ID is empty. Press \"Generate\".");
      else if (seen[c.id]) out.push("Two courses share the page ID \"" + c.id + "\": " + seen[c.id] + " and " + label + ". Each needs its own.");
      else seen[c.id] = label;
      if (!/^\d{4}-\d{2}$/.test(str(c.academicYear))) out.push(label + ": the academic year should look like 2026-27.");
    });
    return out;
  },
  publications(d) {
    const types = new Set((d.sections || []).map((s) => s.type));
    const out = [];
    (d.papers || []).forEach((p, i) => {
      const name = short(strip(p.title), 60) || "Paper #" + (i + 1);
      if (!p.title) out.push("Paper #" + (i + 1) + " has no title.");
      if (!types.has(p.type)) out.push("\"" + name + "\" has no section chosen.");
      if (typeof p.year !== "number") out.push("\"" + name + "\": the year should be a number like " + THIS_YEAR + ".");
      if (!Array.isArray(p.authors) || !p.authors.length) out.push("\"" + name + "\" has no authors.");
    });
    return out;
  },
  talks(d) {
    const ids = new Set((d.sections || []).map((s) => s.id));
    return (d.talks || []).filter((t) => !ids.has(t.section)).map((t) => "\"" + (short(strip(t.title), 60) || "A talk") + "\" has no section chosen.");
  },
};

/* ---------- saving ---------- */
async function save() {
  flushDirty();
  if (!S.dirty.size) { toast("Nothing to save."); return; }
  const files = [...S.dirty];
  const problems = files.flatMap((f) => (VALIDATE[f] ? VALIDATE[f](S.data[f]) : []));
  if (problems.length) {
    const ok = await openDialog({ title: "Please check before saving",
      body: h("div", {}, h("p", { style: "margin-top:0" }, "These look like mistakes:"), h("ul", {}, problems.slice(0, 30).map((p) => h("li", {}, p)))),
      buttons: [{ label: "Go back and fix", value: false }, { label: "Save anyway", cls: "primary", value: true }] });
    if (!ok) return;
  }
  if (pref("autoDate", true) && S.data.site && S.data.site.lastUpdated !== monthYear()) {
    S.data.site.lastUpdated = monthYear();
    if (!files.includes("site")) files.push("site");
  }
  if (!S.canSave) {
    files.forEach((f) => {
      const a = h("a", { href: URL.createObjectURL(new Blob([fmt(S.data[f]) + "\n"], { type: "application/json" })), download: f + ".json" });
      document.body.append(a); a.click(); a.remove();
    });
    toast("Downloaded " + files.map((f) => f + ".json").join(", ") + ". Copy them into the data folder, replacing the old files.");
    return;
  }
  const btn = $("#saveBtn");
  btn.disabled = true; btn.textContent = "Saving…";
  const failed = [];
  for (const f of files) {
    try {
      const r = await fetch("/api/save?file=" + f, { method: "POST",
        headers: { "Content-Type": "application/json", "X-Site-Editor": "1" }, body: fmt(S.data[f]) + "\n" });
      const j = await r.json().catch(() => ({ ok: false, error: "HTTP " + r.status }));
      if (!j.ok) throw new Error(j.error);
      S.saved[f] = JSON.stringify(S.data[f]);
    } catch (e) { failed.push(f + ".json (" + e.message + ")"); }
  }
  btn.textContent = "Save";
  flushDirty();
  if (S.page === "site") rerender();
  if (failed.length) { toast("Could not save " + failed.join(", ") + ". Is the editor window still open?", true); return; }
  const P = PAGES.find((p) => p.id === S.page);
  toast(["Saved. ", h("a", { href: "../" + P.view, target: "_blank", rel: "noopener" }, "View the page ↗")]);
}
async function discard() {
  flushDirty();
  if (!S.dirty.size) return;
  if (!confirm("Throw away all unsaved changes and reload the saved files?")) return;
  await loadData();
  S.open = new WeakSet(); S.seen = new WeakSet();
  flushDirty(); renderPage();
  toast("Changes discarded.");
}

/* ---------- raw JSON + history ---------- */
function rawEditor(file) {
  const ta = h("textarea", { class: "raw", spellcheck: "false" });
  ta.value = fmt(S.data[file]);
  openDialog({ title: "data/" + file + ".json", body: h("div", {},
    h("p", { class: "fhelp", style: "margin:0 0 8px" }, "The file as text, for anything the forms don't cover. Keep the JSON valid: double quotes, commas between items, none after the last."), ta),
    buttons: [{ label: "Cancel", value: null }, { label: "Apply", cls: "primary", onClick: (msg) => {
      let parsed;
      try { parsed = JSON.parse(ta.value); } catch (e) { msg.textContent = jsonError(e, ta.value); return false; }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) { msg.textContent = "The file must start with { and end with }."; return false; }
      S.data[file] = parsed; S.open = new WeakSet(); S.seen = new WeakSet();
      flushDirty(); rerender(); toast("Applied. Press Save to keep it.");
      return true;
    } }] });
}
async function history(file) {
  let list;
  try {
    const r = await fetch("/api/backups?file=" + file, { cache: "no-store" });
    list = (await r.json()).backups || [];
  } catch (e) { toast("Could not load the history: " + e.message, true); return; }
  const body = list.length ? h("ul", { class: "backups" }, list.map((b) => h("li", {},
    h("span", {}, b.time, h("span", { class: "fhelp" }, "  " + Math.round(b.size / 1024) + " KB")),
    h("button", { type: "button", class: "btn small", onclick: async () => {
      if (!confirm("Load the version from " + b.time + "? You can look at it and then press Save to keep it, or Discard to go back.")) return;
      try {
        const r = await fetch(b.url, { cache: "no-store" });
        S.data[file] = JSON.parse(await r.text());
      } catch (e) { toast("Could not load that version: " + e.message, true); return; }
      S.open = new WeakSet(); S.seen = new WeakSet();
      $("#dlg").close(); flushDirty(); rerender();
      toast("Loaded the version from " + b.time + ". Press Save to keep it.");
    } }, "Load this version"))))
    : h("p", {}, "No earlier versions yet. Each time you save, the previous version of the file is kept here (the last 50).");
  openDialog({ title: "Earlier versions of " + file + ".json", body: h("div", {},
    h("p", { class: "fhelp", style: "margin:0 0 8px" }, "Saved automatically before each save, in admin/backups/."), body),
    buttons: [{ label: "Close", value: null }] });
}

/* ---------- page chrome ---------- */
function updateChrome() {
  const st = $("#status");
  const names = [...S.dirty].map((f) => pageOf(f).title);
  st.replaceChildren(names.length ? h("span", { class: "dirty" }, "Unsaved changes: " + names.join(", "))
    : h("span", { class: "clean" }, S.canSave ? "All changes saved" : "No changes"));
  $("#saveBtn").disabled = !S.dirty.size;
  $("#saveBtn").textContent = S.canSave ? "Save" : "Download changed files";
  $("#discardBtn").disabled = !S.dirty.size;
  document.querySelectorAll(".side a").forEach((a) => {
    const dot = a.querySelector(".dot");
    if (dot) dot.style.display = S.dirty.has(a.dataset.file) ? "" : "none";
  });
}
function renderSide() {
  $("#side").replaceChildren(...PAGES.map((p) => h("a", { href: "#" + p.id, "data-file": p.file, class: p.id === S.page ? "on" : null },
    p.title, h("span", { class: "dot", title: "Unsaved changes", style: "display:none" }))),
    h("p", { class: "hint" }, "Changes go into the data folder when you press Save (Ctrl+S). To publish, upload the data folder, and the files folder if you uploaded files, to the web server."));
}
function renderPage() {
  const P = PAGES.find((p) => p.id === S.page) || PAGES[0];
  S.page = P.id;
  document.querySelectorAll(".side a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + P.id));
  $("#viewSite").href = "../" + P.view;
  const main = $("#main");
  main.replaceChildren();
  const tools = h("div", { class: "tools" },
    h("a", { class: "btn small ghost", href: "../" + P.view, target: "_blank", rel: "noopener" }, "View page ↗"),
    S.data[P.file] ? h("button", { type: "button", class: "btn small ghost", onclick: () => rawEditor(P.file) }, "Edit as text") : null,
    S.canSave ? h("button", { type: "button", class: "btn small ghost", onclick: () => history(P.file) }, "History") : null);
  main.append(h("div", { class: "page-head" }, h("h1", {}, P.title), tools), h("p", { class: "page-intro" }, P.intro));

  if (S.broken[P.file]) { main.append(brokenCard(P.file)); return; }
  const d = S.data[P.file];
  if (P.cards.length > 2) main.append(h("div", { class: "jumps" }, P.cards.map((c) => h("a", { href: "#" + P.id,
    onclick: (e) => { e.preventDefault(); document.getElementById("c-" + c.id).scrollIntoView({ behavior: "smooth" }); } }, c.title))));
  for (const c of P.cards) {
    let target = d;
    if (c.path) { if (!d[c.path] || typeof d[c.path] !== "object") d[c.path] = {}; target = d[c.path]; }
    main.append(h("section", { class: "card", id: "c-" + c.id }, h("h2", {}, c.title), h("p", { class: "help" }, c.help || ""),
      renderFields(target, c.fields, null)));
  }
}
function brokenCard(file) {
  const b = S.broken[file];
  if (b.missing) return h("section", { class: "card" }, h("h2", {}, "Could not load data/" + file + ".json"), h("p", {}, b.error));
  const ta = h("textarea", { class: "mono", rows: 24, spellcheck: "false" });
  ta.value = b.text;
  const msg = h("p", { class: "notice" }, "data/" + file + ".json has a typing mistake, so the site can't read it: " + b.error + ". Fix it below (look near that line), then press the button.");
  return h("section", { class: "card" }, h("h2", {}, "This file needs fixing"), msg, ta,
    h("div", { style: "margin-top:10px" }, h("button", { type: "button", class: "btn primary", onclick: () => {
      try { S.data[file] = JSON.parse(ta.value); } catch (e) { msg.textContent = "Still not right: " + jsonError(e, ta.value); return; }
      delete S.broken[file]; S.saved[file] = "";
      flushDirty(); renderPage(); toast("Fixed. Press Save to write the corrected file.");
    } }, "Check and use this")));
}

/* ---------- start-up ---------- */
async function loadData() {
  await Promise.all(FILES.map(async (f) => {
    try {
      const r = await fetch("../data/" + f + ".json", { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const text = await r.text();
      try { S.data[f] = JSON.parse(text); S.saved[f] = JSON.stringify(S.data[f]); delete S.broken[f]; }
      catch (e) { delete S.data[f]; S.broken[f] = { text, error: jsonError(e, text) }; }
    } catch (e) { delete S.data[f]; S.broken[f] = { missing: true, error: e.message }; }
  }));
}
async function start() {
  if (location.protocol === "file:") {
    $("#main").replaceChildren(h("section", { class: "card" }, h("h2", {}, "Open the editor with the launcher"),
      h("p", {}, "Browsers can't load or save the website's files from a page opened straight from disk. Close this tab and double-click edit-site.bat (Windows) or edit-site.command (Mac) in the website folder.")));
    return;
  }
  try {
    const r = await fetch("/api/ping", { cache: "no-store" });
    S.canSave = r.ok && (await r.json()).editor === 1;
  } catch (e) { S.canSave = false; }
  if (!S.canSave) $("#banner").append(h("div", { class: "bar" }, "Saving is off because this page wasn't opened through the editor. Close it and double-click ",
    h("code", {}, "edit-site.bat"), " (Windows) or ", h("code", {}, "edit-site.command"), " (Mac). Until then, \"Download changed files\" gives you the edited files to copy into the data folder."));
  await loadData();
  const want = location.hash.slice(1);
  if (PAGES.some((p) => p.id === want)) S.page = want;
  renderSide(); renderPage(); flushDirty();

  window.addEventListener("hashchange", () => {
    const id = location.hash.slice(1);
    if (PAGES.some((p) => p.id === id) && id !== S.page) { S.page = id; renderPage(); window.scrollTo(0, 0); }
  });
  $("#saveBtn").addEventListener("click", save);
  $("#discardBtn").addEventListener("click", discard);
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
  });
  window.addEventListener("beforeunload", (e) => { flushDirty(); if (S.dirty.size) { e.preventDefault(); e.returnValue = ""; } });
}
start();
})();
