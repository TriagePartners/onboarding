/* =====================================================================
   Triage Partners — Contractor Onboarding Portal (candidate side)
   Everything runs in the candidate's browser. Nothing is stored on
   GitHub. On submit, the packet is sent to Web3Forms, which emails it
   to the onboarding inbox, where Power Automate files it in SharePoint.
   ===================================================================== */
(function () {
  "use strict";
  const S = TP.settings, R = window.TP_REQUIREMENTS || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = TP.esc;

  if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = "pdf.worker.min.js";

  /* ------------------------------------------------------------------
     State
  ------------------------------------------------------------------ */
  const st = {
    invite: null, type: null, sow: null, msa: null,
    info: {},
    slots: {},             // w9Upload, coi, autoDec  -> {sources:[File], blob, name, kind, level, preview}
    coiLater: false,
    signature: null,       // {pngBytes, dataUrl}
    docs: [],              // [{key, meta, bytes, sha256, pdf, read, maxPage, signedAt, signedBlob}]
    activeDoc: 0,
    packet: null,          // built files for submit
    submitted: false,
    stepIdx: 0
  };

  /* ------------------------------------------------------------------
     Reference lists
  ------------------------------------------------------------------ */
  const STATES = [["AL","Alabama"],["AK","Alaska"],["AZ","Arizona"],["AR","Arkansas"],["CA","California"],["CO","Colorado"],["CT","Connecticut"],["DE","Delaware"],["DC","District of Columbia"],["FL","Florida"],["GA","Georgia"],["HI","Hawaii"],["ID","Idaho"],["IL","Illinois"],["IN","Indiana"],["IA","Iowa"],["KS","Kansas"],["KY","Kentucky"],["LA","Louisiana"],["ME","Maine"],["MD","Maryland"],["MA","Massachusetts"],["MI","Michigan"],["MN","Minnesota"],["MS","Mississippi"],["MO","Missouri"],["MT","Montana"],["NE","Nebraska"],["NV","Nevada"],["NH","New Hampshire"],["NJ","New Jersey"],["NM","New Mexico"],["NY","New York"],["NC","North Carolina"],["ND","North Dakota"],["OH","Ohio"],["OK","Oklahoma"],["OR","Oregon"],["PA","Pennsylvania"],["PR","Puerto Rico"],["RI","Rhode Island"],["SC","South Carolina"],["SD","South Dakota"],["TN","Tennessee"],["TX","Texas"],["UT","Utah"],["VT","Vermont"],["VA","Virginia"],["WA","Washington"],["WV","West Virginia"],["WI","Wisconsin"],["WY","Wyoming"]];

  /* ------------------------------------------------------------------
     Boot
  ------------------------------------------------------------------ */
  function boot() {
    $("#portalTitle").textContent = S.portalTitle || "Contractor Onboarding";
    if (S.logo) $("#logo").src = S.logo;
    $("#logo").onerror = () => { $("#logo").outerHTML = '<span style="font:700 28px Rajdhani,sans-serif;letter-spacing:.04em;color:#fff">TRIAGE <span style="color:#F32735">PARTNERS</span></span>'; };
    $$(".supportEmail").forEach(e => e.textContent = S.supportEmail || "");
    $("#foot").innerHTML = `${esc(S.companyName || "")} &middot; Questions? <a href="mailto:${esc(S.supportEmail)}">${esc(S.supportEmail)}</a>${S.supportPhone ? " &middot; " + esc(S.supportPhone) : ""}`;

    const params = new URLSearchParams(location.search);
    if (TP.privateLinks()) {
      const t = (params.get("t") || "").replace(/[^A-Za-z0-9]/g, "");
      if (!t) return badLink("This link is no longer valid", "Please ask your recruiter for a new onboarding link.");
      return openPrivateLink(t);
    }
    const inv = TP.parseInvite(params);
    const sow = inv ? TP.findSow(inv.s) : null;
    if (!inv || !sow || !TP.msaFor(sow)) return badLink();
    if (S.linkExpiryDays && inv.d) {
      const age = (Date.now() - new Date(inv.d).getTime()) / 864e5;
      if (age > S.linkExpiryDays) return badLink("This link has expired", "Onboarding links are good for " + S.linkExpiryDays + " days. Please ask your recruiter for a new one.");
    }
    startPortal(inv, sow, null);
  }

  /* Private link: ask the "Open link" flow for this link's details and contracts.
     The flow checks the link exists, is still active and hasn't expired. */
  async function openPrivateLink(t) {
    overlay(true, "Opening your onboarding packet…", "This takes a few seconds.");
    let r;
    try { r = await TP.callFlow(S.openLinkUrl, { token: t }, 90000); }
    catch (e) { overlay(false); return badLink("We couldn't open your packet", "Check your internet connection and refresh the page. If it keeps happening, contact your recruiter."); }
    overlay(false);
    if (!r.ok) {
      if (r.status === 403 || r.status === 404 || r.status === 410) return badLink("This link has expired or was already used", "Please ask your recruiter for a new onboarding link.");
      return badLink("We couldn't open your packet", "Please refresh the page in a minute. If it keeps happening, contact your recruiter.");
    }
    const j = r.body || {}, c = j.candidate || {}, rc = j.recruiter || {};
    const sow = TP.findSow(j.sowId);
    if (!sow || !TP.msaFor(sow) || !j.msa || !j.sow) return badLink("This link can't be opened", "Please ask your recruiter for a new onboarding link.");
    const inv = { v: 3, t, s: sow.id, f: c.first || "", m: c.middle || "", l: c.last || "", e: c.email || "", p: c.phone || "",
      r: rc.name || "", re: rc.email || "", d: (j.created || "").slice(0, 10) };
    startPortal(inv, sow, { MSA: j.msa, SOW: j.sow });
  }

  function startPortal(inv, sow, embedded) {
    st.invite = inv; st.sow = sow; st.type = sow.type; st.msa = TP.msaFor(sow);
    st.docs = [
      { key: "MSA", meta: st.msa, read: false, maxPage: 0 },
      { key: "SOW", meta: { title: "Statement of Work — " + sow.label, number: sow.number + (sow.sowNo ? " (SOW No. " + sow.sowNo + ")" : ""), file: sow.file }, read: false, maxPage: 0 }
    ];
    if (embedded) { st.docs[0].b64 = embedded.MSA; st.docs[1].b64 = embedded.SOW; }

    $("#app").classList.remove("hidden");
    const mode = TP.mode();
    if (!TP.full()) $("#demoBanner").classList.remove("hidden");
    if (mode === "free") $("#demoBanner").innerHTML = '<span class="ico">&#9432;</span><div><b>Demo version.</b> Your form details are sent to the onboarding team. Documents are prepared on this device but not uploaded in the demo.</div>';
    if (mode === "preview") $("#demoBanner").innerHTML = '<span class="ico">&#9888;</span><div><b>Preview mode</b> &mdash; this page isn\'t connected yet, so nothing will be sent. Add the Web3Forms key in <code>settings.js</code>.</div>';
    $("#heroEyebrow").textContent = `Contractor Onboarding · ${st.type} · ${st.sow.customer}`;
    $("#helpBody").innerHTML = (inv.r ? `Your recruiter: <b style="color:#111">${esc(inv.r)}</b>${inv.re ? `<br><a href="mailto:${esc(inv.re)}">${esc(inv.re)}</a>` : ""}<br><br>` : "") +
      `Onboarding team:<br><a href="mailto:${esc(S.supportEmail)}">${esc(S.supportEmail)}</a>${S.supportPhone ? "<br>" + esc(S.supportPhone) : ""}`;
    buildStepper();
    setupWelcome(); setupInfo(); setupUploads(); setupW9(); setupCoi(); setupContracts(); setupReview();
    $$("[data-next]").forEach(b => b.addEventListener("click", next));
    $$("[data-prev]").forEach(b => b.addEventListener("click", prev));
    window.addEventListener("beforeunload", e => { if (!st.submitted && st.stepIdx > 0) { e.preventDefault(); e.returnValue = ""; } });
    go(0);
  }

  function badLink(title, msg) {
    $("#badlink").classList.remove("hidden");
    if (title) $("#badlinkTitle").textContent = title;
    if (msg) $("#badlinkMsg").textContent = msg;
    $("#badlinkContact").innerHTML = S.supportEmail ? `Need help? <a href="mailto:${esc(S.supportEmail)}">${esc(S.supportEmail)}</a>` : "";
    if (TP.isDemo()) $("#badlinkContact").innerHTML += `<br><br><a class="btn btn-primary btn-sm" href="recruiter.html">Demo: create a test link</a>`;
  }

  /* ------------------------------------------------------------------
     Step navigation
  ------------------------------------------------------------------ */
  let steps = [];
  function buildStepper() {
    steps = $$("section.step").filter(s => !s.dataset.nostep);
    $("#stepper").innerHTML = steps.map((s, i) => `<li data-i="${i}"><span class="dot">${i === 0 ? "&#9679;" : i}</span><span class="lbl">${s.dataset.label}</span></li>`).join("");
    $$("#stepper li").forEach(li => li.addEventListener("click", () => {
      const i = +li.dataset.i; if (li.classList.contains("done") || i < st.stepIdx) go(i);
    }));
  }
  let furthest = 0;
  function go(i) {
    $$("section.step").forEach(s => s.classList.add("hidden"));
    const sec = steps[i] || $('section[data-step="done"]');
    sec.classList.remove("hidden");
    st.stepIdx = i; furthest = Math.max(furthest, i);
    $$("#stepper li").forEach((li, j) => {
      li.classList.toggle("active", j === i);
      li.classList.toggle("done", j < furthest && j !== i);
      li.querySelector(".dot").innerHTML = j < furthest && j !== i ? "&#10003;" : (j === 0 ? "&#9679;" : j);
    });
    $("#progress").style.width = (Math.min(i, steps.length - 1) / (steps.length - 1) * 100) + "%";
    const li = $$("#stepper li")[i], nav = $(".stepper"); if (li) nav.scrollLeft = li.offsetLeft - nav.clientWidth / 2 + li.clientWidth / 2;
    window.scrollTo({ top: 0, behavior: "smooth" });
    const name = sec.dataset.step;
    if (name === "contracts") onEnterContracts();
    if (name === "review") onEnterReview();
  }
  function next() {
    const name = steps[st.stepIdx].dataset.step;
    const v = validators[name] ? validators[name]() : true;
    if (v !== true) { TP.toast(v); return; }
    go(st.stepIdx + 1);
  }
  function prev() { if (st.stepIdx > 0) go(st.stepIdx - 1); }

  /* ------------------------------------------------------------------
     Welcome
  ------------------------------------------------------------------ */
  function setupWelcome() {
    const inv = st.invite;
    if (inv.f) $("#welcomeName").textContent = "Welcome, " + inv.f + "!";
    $("#welcomeType").textContent = TP.typeLabel(st.type);
    $("#welcomeCustomer").textContent = st.sow.label;
    $("#needContracts").textContent = `${st.msa.number} MSA & ${st.sow.number} SOW`;
    if (inv.r) $("#recruiterLine").innerHTML = `Your recruiter: <b>${esc(inv.r)}</b>`;
  }

  /* ------------------------------------------------------------------
     Step 1 — Basic info
  ------------------------------------------------------------------ */
  function fillSelect(sel, items, placeholder) {
    sel.innerHTML = `<option value="">${placeholder || "Select…"}</option>` + items.map(x => Array.isArray(x) ? `<option value="${esc(x[0])}">${esc(x[1])}</option>` : `<option>${esc(x)}</option>`).join("");
  }
  function setupInfo() {
    const inv = st.invite;
    if (inv.f) $("#firstName").value = inv.f;
    if (inv.m) $("#middleName").value = inv.m;
    if (inv.l) $("#lastName").value = inv.l;
    if (inv.e) $("#email").value = inv.e;
    if (inv.p) { const d = String(inv.p).replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "").slice(0, 10); $("#phone").value = d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : d; }

    if (st.type === "C2C") {
      $("#bizTitle").textContent = "Company";
      $("#llcLabel").innerHTML = 'Company legal name <span class="req">*</span>';
      $("#llc").required = true;
      $("#llcHint").innerHTML = "Your company's legal name. It must match your W-9, your COI and your contract <b>exactly</b>.";
      $("#title").placeholder = "e.g. Owner, President";
    } else {
      $("#title").value = "Independent Contractor";
    }
    $("#phone").addEventListener("input", e => {
      const d = e.target.value.replace(/\D/g, "").replace(/^1/, "").slice(0, 10);
      e.target.value = d.length > 6 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : d.length > 3 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : d;
    });
    $$("#infoForm input, #infoForm select").forEach(el => {
      el.addEventListener("input", () => { el.closest(".field")?.classList.remove("invalid"); updateContractName(); });
      el.addEventListener("change", updateContractName);
    });
    updateContractName();
  }
  function readInfo() {
    const v = id => ($("#" + id).value || "").trim();
    const i = {
      firstName: v("firstName"), middleName: v("middleName"), lastName: v("lastName"),
      email: v("email"), phone: v("phone"),
      businessName: v("llc"), title: v("title")
    };
    i.fullName = [i.firstName, i.middleName, i.lastName].filter(Boolean).join(" ");
    i.contractName = i.businessName || i.fullName;   // "Subcontractor (Name on W9)"
    st.info = i; return i;
  }
  function updateContractName() {
    const i = readInfo();
    $("#contractNamePreview").innerHTML = `<span class="ico">&#128221;</span><div>Your contract will be issued to <b>${esc(i.contractName || "—")}</b>. This must match the name on your W-9 and the <i>Insured</i> on your COI.</div>`;
  }

  /* ------------------------------------------------------------------
     Upload tiles (W-9, COI)
  ------------------------------------------------------------------ */
  const LEVELS = [{ max: 1800, q: 0.82 }, { max: 1500, q: 0.72 }, { max: 1250, q: 0.62 }, { max: 1050, q: 0.55 }];

  function loadImage(fileOrBlob) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(fileOrBlob), img = new Image();
      img.onload = () => res(img); img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("unreadable")); };
      img.src = url;
    });
  }
  async function compressImage(file, level) {
    const L = LEVELS[Math.min(level, LEVELS.length - 1)];
    const img = await loadImage(file);
    const s = Math.min(1, L.max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", L.q));
    return { blob, w: c.width, h: c.height, img };
  }
  const isPdf = f => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

  /* Doc slots: any mix of PDFs and photos becomes ONE PDF. */
  async function buildDocPdf(sources, level) {
    const { PDFDocument } = PDFLib;
    if (sources.length === 1 && isPdf(sources[0])) return { blob: sources[0], pages: null, ext: "pdf" };
    const out = await PDFDocument.create();
    for (const f of sources) {
      if (isPdf(f)) {
        const src = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach(p => out.addPage(p));
      } else {
        const { blob, w, h } = await compressImage(f, level);
        const jpg = await out.embedJpg(await blob.arrayBuffer());
        const pw = 612, ph = 792, m = 24, sc = Math.min((pw - 2 * m) / w, (ph - 2 * m) / h);
        const page = out.addPage([pw, ph]);
        page.drawImage(jpg, { x: (pw - w * sc) / 2, y: (ph - h * sc) / 2, width: w * sc, height: h * sc });
      }
    }
    const bytes = await out.save();
    return { blob: new Blob([bytes], { type: "application/pdf" }), pages: out.getPageCount(), ext: "pdf" };
  }

  async function buildSlot(slot) {
    if (slot.kind === "image") {
      const { blob } = await compressImage(slot.sources[0], slot.level);
      slot.blob = blob; slot.ext = "jpg";
    } else {
      const r = await buildDocPdf(slot.sources, slot.level);
      slot.blob = r.blob; slot.ext = r.ext; slot.pages = r.pages;
    }
  }

  function setupUploads() {
    $$(".drop[data-slot]").forEach(tile => {
      const key = tile.dataset.slot, kind = tile.dataset.kind;
      const accept = kind === "image" ? "image/*" : "application/pdf,image/*";
      const btns = document.createElement("div"); btns.className = "d-btns";
      btns.innerHTML = kind === "image"
        ? `<button type="button" class="btn btn-primary btn-sm" data-act="cam">&#128247; Take photo</button><button type="button" class="btn btn-ghost btn-sm" data-act="pick">Choose file</button>`
        : `<button type="button" class="btn btn-primary btn-sm" data-act="pick">Choose file</button><button type="button" class="btn btn-ghost btn-sm" data-act="cam">&#128247; Photograph it</button>`;
      const inPick = Object.assign(document.createElement("input"), { type: "file", accept, className: "hidden", multiple: kind === "doc" });
      const inCam = Object.assign(document.createElement("input"), { type: "file", accept: "image/*", className: "hidden" });
      inCam.setAttribute("capture", tile.dataset.capture || "environment");
      const body = document.createElement("div"); body.className = "d-body";
      tile.append(btns, inPick, inCam, body);
      tile._parts = { btns, body, intro: $$(".dl-frame, .d-title, .d-sub", tile) };
      btns.addEventListener("click", e => { const a = e.target.closest("[data-act]")?.dataset.act; if (a === "cam") inCam.click(); if (a === "pick") inPick.click(); });
      const handle = files => { if (files && files.length) addFiles(tile, key, kind, Array.from(files)); };
      inPick.addEventListener("change", () => { handle(inPick.files); inPick.value = ""; });
      inCam.addEventListener("change", () => { handle(inCam.files); inCam.value = ""; });
      ["dragenter", "dragover"].forEach(ev => tile.addEventListener(ev, e => { e.preventDefault(); tile.classList.add("drag"); }));
      ["dragleave", "drop"].forEach(ev => tile.addEventListener(ev, e => { e.preventDefault(); tile.classList.remove("drag"); }));
      tile.addEventListener("drop", e => handle(e.dataTransfer.files));
    });
  }

  async function addFiles(tile, key, kind, files) {
    const existing = st.slots[key];
    let sources = kind === "doc" && existing && !tile._replace ? existing.sources.concat(files) : (kind === "doc" ? files : files.slice(0, 1));
    tile._replace = false;
    for (const f of sources) {
      if (isPdf(f) && f.size > 3 * 1048576) return TP.toast(`"${f.name}" is over 3 MB. Please upload a smaller PDF or a photo instead.`);
      if (!isPdf(f) && !/^image\//.test(f.type) && !/\.(heic|heif|jpe?g|png|webp)$/i.test(f.name)) return TP.toast("Please upload a PDF or a photo.");
    }
    tile._parts.body.innerHTML = `<div class="spinner" style="width:28px;height:28px;border-width:3px;margin:10px auto"></div>`;
    const slot = { key, kind, sources, level: 0 };
    try { await buildSlot(slot); }
    catch (e) {
      console.error(e);
      tile._parts.body.innerHTML = "";
      return TP.toast("We couldn't read that file. If it's an iPhone HEIC photo, use \"Take photo\" or save it as JPG.");
    }
    st.slots[key] = slot;
    renderTile(tile, slot); markCovs();
  }

  function renderTile(tile, slot) {
    const { body, intro, btns } = tile._parts;
    intro.forEach(e => e.classList.add("hidden"));
    tile.classList.add("has");
    if (slot.preview) URL.revokeObjectURL(slot.preview);
    let prev = "";
    if (slot.kind === "image") {
      slot.preview = URL.createObjectURL(slot.blob);
      prev = `<img class="preview" src="${slot.preview}" alt="">`;
    } else {
      const first = slot.sources.find(f => !isPdf(f));
      if (first && slot.sources.length === 1) { slot.preview = URL.createObjectURL(first); prev = `<img class="preview" src="${slot.preview}" alt="">`; }
      else prev = `<div style="font-size:2.4rem">&#128196;</div>`;
    }
    const label = tile.querySelector(".d-title").textContent;
    const count = slot.kind === "doc" && slot.sources.length > 1 ? ` &middot; ${slot.sources.length} files combined` : "";
    body.innerHTML = `<span class="pill ok">&#10003; Added</span> ${prev}
      <div class="fileinfo"><b>${esc(label)}</b><br>${slot.pages ? slot.pages + " page" + (slot.pages > 1 ? "s" : "") + " &middot; " : ""}${TP.fmtBytes(slot.blob.size)}${count}</div>
      <div class="d-btns">${slot.kind === "doc" ? '<button type="button" class="btn btn-ghost btn-sm" data-act2="add">+ Add a page</button>' : ""}<button type="button" class="btn btn-ghost btn-sm" data-act2="replace">Replace</button><button type="button" class="btn-link small" data-act2="remove" style="color:var(--err)">Remove</button></div>`;
    btns.classList.add("hidden");
    body.querySelectorAll("[data-act2]").forEach(b => b.addEventListener("click", () => {
      const a = b.dataset.act2;
      if (a === "add") tile.querySelector('input[type=file][multiple]').click();
      if (a === "replace") { tile._replace = true; tile.querySelector('input[type=file]:not([capture])').click(); }
      if (a === "remove") { delete st.slots[slot.key]; resetTile(tile); markCovs(); }
    }));
  }
  function resetTile(tile) {
    const { body, intro, btns } = tile._parts;
    body.innerHTML = ""; intro.forEach(e => e.classList.remove("hidden")); btns.classList.remove("hidden"); tile.classList.remove("has");
  }

  /* ---------------- W-9: fill-in form -> official IRS PDF ---------------- */
  const W9_CLASSES = [
    { v: "1", label: "Individual / sole proprietor" }, { v: "2", label: "C corporation" }, { v: "3", label: "S corporation" },
    { v: "4", label: "Partnership" }, { v: "5", label: "Trust / estate" }, { v: "6", label: "LLC" }, { v: "7", label: "Other" }
  ];
  const w9 = { mode: "fill", tinType: "SSN", prefilled: false };
  function w9Class() { return ($('input[name="w9class"]:checked') || {}).value || ""; }
  function setupW9() {
    $("#w9Class").innerHTML = W9_CLASSES.map(c => `<label class="check"><input type="radio" name="w9class" value="${c.v}"><span>${c.label}</span></label>`).join("");
    $$("#w9Mode .choice").forEach(b => b.addEventListener("click", () => {
      w9.mode = b.dataset.mode;
      $$("#w9Mode .choice").forEach(x => x.classList.toggle("on", x === b));
      $("#w9Fill").classList.toggle("hidden", w9.mode !== "fill");
      $("#w9Upload").classList.toggle("hidden", w9.mode !== "upload");
    }));
    const syncClass = () => {
      const c = w9Class(), llc = $("#w9Llc").value;
      $$("#w9Class .check").forEach(l => l.classList.toggle("on", l.querySelector("input").checked));
      $("#w9LlcWrap").classList.toggle("hidden", c !== "6");
      $("#w9OtherWrap").classList.toggle("hidden", c !== "7");
      $("#w9ForeignWrap").classList.toggle("hidden", !(c === "4" || c === "5" || (c === "6" && llc === "P")));
      $("#w9ClassField").classList.remove("invalid");
      // sensible default for TIN type
      if (c === "1") setTinType("SSN"); else if (["2", "3", "4", "5"].includes(c) || (c === "6" && llc)) setTinType("EIN");
    };
    $("#w9Class").addEventListener("change", syncClass);
    $("#w9Llc").addEventListener("change", syncClass);
    $$("#w9TinType button").forEach(b => b.addEventListener("click", () => setTinType(b.dataset.t)));
    $("#w9Tin").addEventListener("input", e => {
      const d = e.target.value.replace(/\D/g, "").slice(0, 9);
      e.target.value = w9.tinType === "SSN" ? (d.length > 5 ? `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d)
                                            : (d.length > 2 ? `${d.slice(0, 2)}-${d.slice(2)}` : d);
      e.target.closest(".field").classList.remove("invalid");
    });
    $("#w9TinToggle").addEventListener("click", () => { const i = $("#w9Tin"); i.type = i.type === "password" ? "text" : "password"; $("#w9TinToggle").textContent = i.type === "password" ? "Show" : "Hide"; });
    $("#w9Backup").addEventListener("change", e => { $("#w9Item2").classList.toggle("struck", e.target.checked); e.target.closest(".check").classList.toggle("on", e.target.checked); });
    $("#w9Cert").addEventListener("change", e => e.target.closest(".check").classList.toggle("on", e.target.checked));
    $$("#w9Form input[type=text]").forEach(el => el.addEventListener("input", () => el.closest(".field")?.classList.remove("invalid")));
    $("#w9Preview").addEventListener("click", async () => {
      const v = validateW9(); if (v !== true) return TP.toast(v);
      const win = window.open("", "_blank");
      try { const blob = await buildW9Pdf(st.refId || "PREVIEW"); const url = URL.createObjectURL(blob); if (win) win.location = url; else location.href = url; }
      catch (e) { console.error(e); if (win) win.close(); TP.toast("Couldn't build the W-9 preview."); }
    });
    // prefill when the step opens
    new MutationObserver(() => { if (!document.querySelector('section[data-step="w9"]').classList.contains("hidden")) onEnterW9(); })
      .observe(document.querySelector('section[data-step="w9"]'), { attributes: true, attributeFilter: ["class"] });
  }
  function setTinType(t) {
    if (w9.tinType !== t) $("#w9Tin").value = "";
    w9.tinType = t;
    $$("#w9TinType button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
    $("#w9TinLabel").innerHTML = (t === "SSN" ? "Social Security Number" : "Employer Identification Number") + ' <span class="req">*</span>';
    $("#w9Tin").placeholder = t === "SSN" ? "123-45-6789" : "12-3456789";
    $("#w9TinWhich").innerHTML = t === "SSN" ? "Individuals, sole proprietors and single-member LLCs usually use their SSN." : "Corporations, partnerships and LLCs taxed as a corporation or partnership use their EIN.";
  }
  function onEnterW9() {
    const i = readInfo();
    if (st.signature) $("#w9SigImg").src = st.signature.dataUrl;
    if (w9.prefilled) return;
    w9.prefilled = true;
    if (st.type === "C2C") { $("#w9Name").value = i.businessName || i.fullName; }
    else { $("#w9Name").value = i.fullName; $("#w9Biz").value = i.businessName || ""; if (!i.businessName) { $('input[name="w9class"][value="1"]').checked = true; } }
    $("#w9Class").dispatchEvent(new Event("change"));
    setTinType(w9.tinType);
  }
  function readW9() {
    const v = id => ($("#" + id).value || "").trim();
    return { name: v("w9Name"), biz: v("w9Biz"), cls: w9Class(), llc: $("#w9Llc").value, other: v("w9Other"),
      foreign: $("#w9Foreign").checked && !$("#w9ForeignWrap").classList.contains("hidden"),
      exempt: v("w9Exempt"), fatca: v("w9Fatca"), addr: v("w9Addr"), city: v("w9City"),
      tinType: w9.tinType, tin: v("w9Tin").replace(/\D/g, ""), backup: $("#w9Backup").checked, cert: $("#w9Cert").checked };
  }
  function validateW9() {
    const d = readW9(); let bad = null;
    const mark = (el, ok) => { const f = el.closest(".field"); if (f) f.classList.toggle("invalid", !ok); if (!ok && !bad) bad = f || el; };
    mark($("#w9Name"), !!d.name);
    mark($("#w9Class"), !!d.cls);
    if (d.cls === "6") mark($("#w9Llc"), !!d.llc);
    if (d.cls === "7") mark($("#w9Other"), !!d.other);
    mark($("#w9Addr"), !!d.addr); mark($("#w9City"), !!d.city);
    let tinOk = d.tin.length === 9 && !/^(\d)\1{8}$/.test(d.tin);
    $("#w9TinErr").textContent = "Enter all 9 digits";
    mark($("#w9Tin"), tinOk);
    if (bad) { bad.scrollIntoView({ behavior: "smooth", block: "center" }); return "Please fix the highlighted W-9 fields"; }
    if (!st.signature) return "Please sign your agreements first (Step 4)";
    if (!d.cert) { $("#w9CertWrap").scrollIntoView({ behavior: "smooth", block: "center" }); return "Check the certification box to sign your W-9"; }
    return true;
  }
  async function buildW9Pdf(refId) {
    const { PDFDocument, StandardFonts, rgb } = PDFLib, d = readW9();
    const bytes = await (await fetch("fw9.pdf", { cache: "no-cache" })).arrayBuffer();
    const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const form = src.getForm(), P = "topmostSubform[0].Page1[0].";
    const txt = (n, v) => { try { form.getTextField(P + n).setText(winAnsi(v || "")); } catch (e) { console.warn("W-9 field", n, e.message); } };
    txt("f1_01[0]", d.name); txt("f1_02[0]", d.biz);
    try { form.getCheckBox(P + `Boxes3a-b_ReadOrder[0].c1_1[${+d.cls - 1}]`).check(); } catch (e) { console.warn(e); }
    if (d.cls === "6") txt("Boxes3a-b_ReadOrder[0].f1_03[0]", d.llc);
    if (d.cls === "7") txt("Boxes3a-b_ReadOrder[0].f1_04[0]", d.other);
    if (d.foreign) { try { form.getCheckBox(P + "Boxes3a-b_ReadOrder[0].c1_2[0]").check(); } catch (e) { } }
    txt("f1_05[0]", d.exempt); txt("f1_06[0]", d.fatca);
    txt("Address_ReadOrder[0].f1_07[0]", d.addr); txt("Address_ReadOrder[0].f1_08[0]", d.city);
    try { const r = form.getTextField(P + "f1_09[0]"); r.enableMultiline(); r.setText("Triage Partners, LLC\n205 S. Hoover Blvd., Ste. 305\nTampa, FL 33609"); r.setFontSize(8); } catch (e) { }
    if (d.tinType === "SSN") { txt("f1_11[0]", d.tin.slice(0, 3)); txt("f1_12[0]", d.tin.slice(3, 5)); txt("f1_13[0]", d.tin.slice(5)); }
    else { txt("f1_14[0]", d.tin.slice(0, 2)); txt("f1_15[0]", d.tin.slice(2)); }
    form.flatten();
    const out = await PDFDocument.create();
    const [page] = await out.copyPages(src, [0]); out.addPage(page);
    const font = await out.embedFont(StandardFonts.Helvetica), ink = rgb(0.05, 0.16, 0.30);
    const H = page.getHeight();
    // Part II: cross out item 2 if subject to backup withholding
    if (d.backup) [[36, 560.6, 485.5], [45, 572.3, 495.1], [45, 206.5, 504.7]].forEach(([x1, x2, yc]) =>
      page.drawLine({ start: { x: x1, y: H - yc }, end: { x: x2, y: H - yc }, thickness: 0.9, color: rgb(0.1, 0.1, 0.1) }));
    // signature + date on the "Sign Here" line
    const sig = await out.embedPng(st.signature.pngBytes), sh = 19, sw = Math.min(235, sh * st.signature.w / st.signature.h);
    page.drawImage(sig, { x: 124, y: H - 597, width: sw, height: sw * st.signature.h / st.signature.w });
    const now = new Date(), mmdd = `${String(now.getMonth() + 1).padStart(2, "0")}/${String(now.getDate()).padStart(2, "0")}/${now.getFullYear()}`;
    page.drawText(mmdd, { x: 408, y: H - 596, size: 10, font, color: ink });
    page.drawText(winAnsi(`Electronically signed ${now.toISOString()} by ${st.info.fullName} via ${S.companyName || "Triage Partners"} onboarding portal. Ref ${refId}.`),
      { x: 36, y: 14, size: 6.5, font, color: rgb(0.35, 0.38, 0.42) });
    return new Blob([await out.save()], { type: "application/pdf" });
  }

  function setupCoi() {
    const c = (R.coi || {})[st.type]; if (!c) return;
    $("#coiIntro").textContent = c.intro;
    $("#coiImg").src = c.example;
    $("#coiPdfLink").href = c.examplePdf;
    $("#coiChecklist").innerHTML = c.checklist.map((t, i) => `<li><input type="checkbox" id="coiReq${i}"><label for="coiReq${i}">${t}</label></li>`).join("");
    // per-coverage uploads
    if (st.type === "C2C") $("#covOther").classList.remove("hidden");
    else { $("#autoTitle").textContent = "Auto COI or declarations page"; $("#autoSub").textContent = "Your auto declarations page works if auto limits aren't on a COI"; }
    $$("[data-same]").forEach(cb => cb.addEventListener("change", () => {
      cb.closest(".check").classList.toggle("on", cb.checked);
      cb.closest(".cov").querySelector(".drop").classList.toggle("hidden", cb.checked);
      markCovs();
    }));
    $$("#wcType button").forEach(b => b.addEventListener("click", () => setWcType(b.dataset.t)));
    setWcType("coi");
    if (S.coiAllowLater) { $("#coiLaterWrap").classList.remove("hidden"); $("#coiLaterEmail").textContent = S.supportEmail; }
    $("#coiLater").addEventListener("change", e => { st.coiLater = e.target.checked; e.target.closest(".check").classList.toggle("on", e.target.checked); });
    $("#coiExample").addEventListener("click", () => {
      const lb = document.createElement("div"); lb.className = "lightbox";
      lb.innerHTML = `<button class="close" aria-label="Close">&times;</button><img src="${c.example}" alt="Example COI">`;
      lb.addEventListener("click", e => { if (e.target === lb || e.target.classList.contains("close")) lb.remove(); });
      document.body.appendChild(lb);
    });
  }

  let wcType = "coi";
  function setWcType(t) {
    wcType = t;
    $$("#wcType button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
    const ex = t === "exempt";
    $("#wcTitle").textContent = ex ? "WC exemption certificate" : "Workers' comp COI";
    $("#wcHint").innerHTML = ex
      ? "Some states let owners with no employees file for a workers' comp exemption (Florida's <i>Certificate of Election to Be Exempt</i>, for example). Upload the certificate your state issued you. <b>No certificate? Then you need a workers' comp policy and COI.</b>"
      : "Your workers' comp and employer's liability certificate. Owner-only and exempt in your state? Choose <b>State exemption certificate</b>.";
    const same = $('[data-same="wc"]');
    $("#wcSameWrap").classList.toggle("hidden", ex);
    if (ex && same.checked) { same.checked = false; same.dispatchEvent(new Event("change")); }
    markCovs();
  }
  function covDone(k) {
    const same = $(`[data-same="${k}"]`);
    if (same && same.checked && !(k === "wc" && wcType === "exempt")) return true;
    return !!st.slots[{ gl: "coiGL", auto: "coiAuto", wc: "coiWC", other: "coiOther" }[k]];
  }
  function markCovs() { $$(".cov").forEach(c => c.classList.toggle("done", covDone(c.dataset.cov))); }

  /* ------------------------------------------------------------------
     Step 5 — Contracts (view, read-tracking, signature)
  ------------------------------------------------------------------ */
  let sigCtx, sigDrawn = false, sigMode = "draw";
  function setupContracts() {
    $("#esignConsent").addEventListener("change", e => {
      e.target.closest(".check").classList.toggle("on", e.target.checked);
      $("#contractArea").classList.toggle("hidden", !e.target.checked);
      if (e.target.checked) { sizeSigPad(); loadDocs().then(() => showDoc(firstUnsigned())); }
    });
    // signature pad
    const pad = $("#sigPad"); sigCtx = pad.getContext("2d");
    let drawing = false, last = null;
    const pos = e => { const r = pad.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    pad.addEventListener("pointerdown", e => { drawing = true; last = pos(e); pad.setPointerCapture(e.pointerId); e.preventDefault(); });
    pad.addEventListener("pointermove", e => {
      if (!drawing) return; const p = pos(e);
      sigCtx.beginPath(); sigCtx.moveTo(last.x, last.y); sigCtx.lineTo(p.x, p.y); sigCtx.stroke(); last = p;
      if (!sigDrawn) { sigDrawn = true; onSigChange(); }
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(ev => pad.addEventListener(ev, () => { if (drawing) { drawing = false; onSigChange(); } }));
    $("#sigClear").addEventListener("click", () => { sizeSigPad(); sigDrawn = false; onSigChange(); });
    $$(".sig-modes button").forEach(b => b.addEventListener("click", () => {
      sigMode = b.dataset.mode;
      $$(".sig-modes button").forEach(x => x.classList.toggle("on", x === b));
      $("#sigPad").classList.toggle("hidden", sigMode !== "draw");
      $("#sigTyped").classList.toggle("hidden", sigMode !== "type");
      $("#sigClear").classList.toggle("hidden", sigMode !== "draw");
      $("#sigHint").textContent = sigMode === "draw" ? "Use your finger or mouse to sign above" : "Your typed name, shown in a signature style";
      onSigChange();
    }));
    window.addEventListener("resize", () => { if (!sigDrawn) sizeSigPad(); });
    $("#readAck").addEventListener("change", e => { e.target.closest(".check").classList.toggle("on", e.target.checked); updateSignBtn(); });
    $("#signBtn").addEventListener("click", signActive);
    $("#jumpEnd").addEventListener("click", () => { const pgs = $$("#viewer .pg"); pgs[pgs.length - 1]?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  }
  function sizeSigPad() {
    const pad = $("#sigPad"), dpr = window.devicePixelRatio || 1, w = pad.clientWidth || 600, h = pad.clientHeight || 150;
    pad.width = w * dpr; pad.height = h * dpr;
    sigCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sigCtx.lineWidth = 2.4; sigCtx.lineCap = "round"; sigCtx.lineJoin = "round"; sigCtx.strokeStyle = "#0d2a4d";
  }
  function hasSignature() { return sigMode === "type" ? !!(st.info.fullName) : sigDrawn; }
  function onSigChange() { updateSignBtn(); }

  function onEnterContracts() {
    const i = readInfo();
    $("#sigAsName").textContent = i.fullName;
    $("#sigAsTitle").textContent = i.title ? ", " + i.title : "";
    $("#sigAsCo").textContent = i.businessName ? " — " + i.businessName : "";
    $("#sigTyped").textContent = i.fullName;
    if ($("#esignConsent").checked) { sizeSigPad(); sigDrawn = false; onSigChange(); showDoc(st.activeDoc); }
  }

  async function sha256Hex(buf) {
    if (!crypto.subtle) return "unavailable";
    const h = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
  let docsLoading = null;
  function loadDocs() {
    if (docsLoading) return docsLoading;
    docsLoading = Promise.all(st.docs.map(async d => {
      if (d.b64) d.bytes = Uint8Array.from(atob(d.b64), ch => ch.charCodeAt(0));   // private link: contract came from SharePoint
      else {
        const res = await fetch(d.meta.file, { cache: "no-cache" });
        if (!res.ok) throw new Error("Could not load " + d.meta.file);
        d.bytes = new Uint8Array(await res.arrayBuffer());
      }
      d.sha256 = await sha256Hex(d.bytes.slice().buffer);
      d.pdf = await pdfjsLib.getDocument({ data: d.bytes.slice() }).promise;
    })).catch(e => { $("#viewer").innerHTML = `<div class="loading">Sorry — a document failed to load. Please refresh the page or contact ${esc(S.supportEmail)}.</div>`; console.error(e); throw e; });
    renderDocTabs();
    return docsLoading;
  }
  function firstUnsigned() { const i = st.docs.findIndex(d => !d.signedAt); return i < 0 ? 0 : i; }
  function renderDocTabs() {
    $("#docTabs").innerHTML = st.docs.map((d, i) => `<button type="button" class="doc-tab ${i === st.activeDoc ? "active" : ""}" data-i="${i}">
      <span class="st">${d.signedAt ? '<span class="pill ok">&#10003; Signed</span>' : d.read ? '<span class="pill">Ready to sign</span>' : '<span class="pill warn">To read</span>'}</span>
      <div class="t1">${i + 1}. ${d.key === "MSA" ? "Master Services Agreement" : "Statement of Work"}</div>
      <div class="t2">${esc(d.meta.number)}</div></button>`).join("");
    $$("#docTabs .doc-tab").forEach(b => b.addEventListener("click", () => showDoc(+b.dataset.i)));
  }

  let pageObs, readObs;
  async function showDoc(i) {
    st.activeDoc = i; renderDocTabs();
    const d = st.docs[i];
    $("#docTitle").textContent = d.meta.title;
    $("#docDownload").href = d.b64 ? "#" : d.meta.file;
    const v = $("#viewer"); v.innerHTML = `<div class="loading">Loading document&hellip;</div>`; v.scrollTop = 0;
    await docsLoading;
    if (st.activeDoc !== i) return;
    if (d.b64) { d.blobUrl = d.blobUrl || URL.createObjectURL(new Blob([d.bytes], { type: "application/pdf" })); $("#docDownload").href = d.blobUrl; }
    const n = d.pdf.numPages; $("#docPages").textContent = n + " pages";
    v.innerHTML = "";
    const width = Math.min(v.clientWidth - 28, 860);
    pageObs?.disconnect(); readObs?.disconnect();
    pageObs = new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting) renderPage(d, en.target); }), { root: v, rootMargin: "600px 0px" });
    readObs = new IntersectionObserver(ents => ents.forEach(en => {
      if (!en.isIntersecting) return;
      const p = +en.target.dataset.p; if (p > d.maxPage) d.maxPage = p;
      $("#readFill").style.width = (d.maxPage / n * 100) + "%";
      if (p === n && !d.read) { d.read = true; renderDocTabs(); updateSignPanel(); }
    }), { root: v, threshold: 0.35 });
    const first = await d.pdf.getPage(1), vp = first.getViewport({ scale: 1 });
    for (let p = 1; p <= n; p++) {
      const div = document.createElement("div"); div.className = "pg"; div.dataset.p = p;
      div.style.width = width + "px"; div.style.height = (width * vp.height / vp.width) + "px";
      div.innerHTML = `<span class="pgno">${p} / ${n}</span>`;
      v.appendChild(div); pageObs.observe(div); readObs.observe(div);
    }
    $("#readFill").style.width = (d.maxPage / n * 100) + "%";
    updateSignPanel();
  }
  async function renderPage(d, div) {
    if (div.dataset.done) return; div.dataset.done = "1";
    const page = await d.pdf.getPage(+div.dataset.p);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vp1 = page.getViewport({ scale: 1 }), scale = div.clientWidth / vp1.width * dpr;
    const vp = page.getViewport({ scale });
    const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
    div.style.height = "auto"; div.prepend(c);
    await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
  }
  function updateSignPanel() {
    const d = st.docs[st.activeDoc];
    if (d.signedAt) {
      $("#signPanel").classList.add("hidden");
      $("#signedStamp").classList.remove("hidden");
      $("#signedStamp").innerHTML = `<img src="${st.signature.dataUrl}" alt="signature"><div><b>Signed</b> ${esc(d.meta.number)}<br><span class="small muted">${d.signedAt.toLocaleString()}</span></div>`;
    } else {
      $("#signPanel").classList.remove("hidden"); $("#signedStamp").classList.add("hidden");
      const ack = $("#readAck"); ack.disabled = !d.read; ack.checked = false; ack.closest(".check").classList.remove("on");
      $("#readAckText").innerHTML = d.read ? `I have read and agree to the <b>${esc(d.meta.title)}</b> (${esc(d.meta.number)}).` : "Scroll to the end of the document to continue";
    }
    updateSignBtn();
  }
  function updateSignBtn() {
    const d = st.docs[st.activeDoc]; if (!d) return;
    const ok = d.read && $("#readAck").checked && hasSignature();
    $("#signBtn").disabled = !ok;
    $("#signBtn").textContent = !hasSignature() ? "Create your signature above first" : "✍ Sign " + (d.key === "MSA" ? "the MSA" : "the SOW");
  }
  function captureSignature() {
    // returns trimmed PNG of the current signature (drawn or typed)
    let src;
    if (sigMode === "draw") src = $("#sigPad");
    else {
      src = document.createElement("canvas"); src.width = 1000; src.height = 220;
      const x = src.getContext("2d"); x.fillStyle = "#0d2a4d";
      x.font = `96px "Brush Script MT","Segoe Script","Lucida Handwriting","Apple Chancery",cursive`;
      x.textBaseline = "middle"; x.fillText(st.info.fullName, 20, 115, 960);
    }
    const ctx = src.getContext("2d", { willReadFrequently: true }), { width: w, height: h } = src, data = ctx.getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 20) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    if (maxX <= minX) return null;
    const pad = 6, cw = maxX - minX + pad * 2, ch = maxY - minY + pad * 2;
    const out = document.createElement("canvas"); out.width = cw; out.height = ch;
    out.getContext("2d").drawImage(src, minX - pad, minY - pad, cw, ch, 0, 0, cw, ch);
    const dataUrl = out.toDataURL("image/png");
    const bin = atob(dataUrl.split(",")[1]);
    return { dataUrl, pngBytes: Uint8Array.from(bin, c => c.charCodeAt(0)), w: cw, h: ch, mode: sigMode };
  }
  function signActive() {
    const d = st.docs[st.activeDoc];
    const sig = captureSignature(); if (!sig) return TP.toast("Please sign in the box first.");
    st.signature = sig;
    d.signedAt = new Date();
    st.signedBlobs = null;
    renderDocTabs(); updateSignPanel();
    TP.toast((d.key === "MSA" ? "MSA" : "SOW") + " signed");
    const nxt = st.docs.findIndex(x => !x.signedAt);
    if (nxt >= 0) setTimeout(() => showDoc(nxt), 700);
  }

  /* Stamp the signature into the PDF and append a signature-record page. */
  function winAnsi(s) { return String(s || "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7E -ÿ–—•]/g, "?"); }
  async function findTextItems(pdf) {
    const pages = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const tc = await (await pdf.getPage(p)).getTextContent();
      pages.push(tc.items.filter(it => it.str && it.str.trim()).map(it => ({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: it.height || 10 })));
    }
    return pages;
  }
  async function buildSignedPdf(d, refId) {
    const { PDFDocument, StandardFonts, rgb } = PDFLib;
    const doc = await PDFDocument.load(d.bytes.slice(), { ignoreEncryption: true });
    const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const sigImg = await doc.embedPng(st.signature.pngBytes);
    const i = st.info, pages = doc.getPages(), items = await findTextItems(d.pdf);
    const ink = rgb(0.05, 0.16, 0.30);
    const dateStr = d.signedAt.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    let stamped = false;

    // 0) Effective Date = the day the contractor signs; Expiration Date = 3 years later (cover page + SOW header table)
    const longDate = d.signedAt.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    const shortDate = `${d.signedAt.getMonth() + 1}/${d.signedAt.getDate()}/${d.signedAt.getFullYear()}`;
    // Expiration Date = 3 years after signing
    const exp = new Date(d.signedAt); exp.setFullYear(exp.getFullYear() + 3);
    const expLong = exp.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    const expShort = `${exp.getMonth() + 1}/${exp.getDate()}/${exp.getFullYear()}`;
    for (let p = 0; p < Math.min(items.length, 6); p++) {
      items[p].forEach(L => {
        const lbl = L.s.trim(), isExp = /Expiration Date\s*:?\s*$/i.test(lbl);
        if (!isExp && !/Effective Date\s*:?\s*$/i.test(lbl)) return;
        const vals = items[p].filter(R => R.x > L.x + 60 && Math.abs(R.y - L.y) < 9);
        if (!vals.length) return;
        const old = vals.map(v => v.s).join(""), x0 = Math.min(...vals.map(v => v.x)), slash = /\//.test(old);
        if (!old.replace(/[\[\]\s]/g, "")) {   // empty [   ] box: write inside it
          pages[p].drawText(winAnsi(isExp ? expShort : shortDate), { x: x0 + 7, y: vals[0].y + 1, size: 10.5, font: bold, color: ink });
          return;
        }
        vals.forEach(v => pages[p].drawRectangle({ x: v.x - 1, y: v.y - 3, width: v.w + 2, height: v.h + 6, color: rgb(1, 1, 1) }));
        pages[p].drawText(winAnsi(isExp ? (slash ? expShort : expLong) : (slash ? shortDate : longDate)), { x: x0 + 2, y: vals[0].y, size: 10.5, font: bold, color: ink });
      });
    }
    // 1) "Subcontractor" fields with a [ ] box on the cover / SOW header
    for (let p = 0; p < Math.min(items.length, 6); p++) {
      items[p].forEach(L => {
        if (!/^Subcontractor(\s*\(Name on|\s*:|\s+Contact)/i.test(L.s.trim())) return;
        const box = items[p].find(R => R.x > L.x + 60 && Math.abs(R.y - L.y) < 9 && R.s.trim().startsWith("["));
        if (!box) return;
        const val = /Contact/i.test(L.s) ? i.fullName : i.contractName;
        pages[p].drawText(winAnsi(val), { x: box.x + 7, y: box.y + 1, size: 10.5, font: bold, color: ink });
      });
    }
    // 1b) "Client Contact" on the SOW header = Triage's contact person (contracts.js -> clientContact)
    const clientContact = (window.TP_CONTRACTS && window.TP_CONTRACTS.clientContact) || "";
    for (let p = 0; clientContact && p < Math.min(items.length, 6); p++) {
      items[p].forEach(L => {
        if (!/^Client Contact\s*:?\s*$/i.test(L.s.trim())) return;
        const row = items[p].filter(R => R.x > L.x + 60 && Math.abs(R.y - L.y) < 9);
        if (row.some(R => R.s.replace(/[\[\]\s]/g, ""))) return;            // already filled in the PDF
        const box = row.find(R => R.s.trim().startsWith("["));
        const sub = items[p].find(R => /^Subcontractor Contact/i.test(R.s.trim()));
        const ref = sub && items[p].find(R => R.x > sub.x + 60 && Math.abs(R.y - sub.y) < 9 && R.s.trim().startsWith("["));
        const x = box ? box.x + 7 : ref ? ref.x + 7 : L.x + 230;
        pages[p].drawText(winAnsi(clientContact), { x, y: (box || L).y + (box ? 1 : -2), size: 10.5, font: bold, color: ink });
      });
    }
    // 2) EVERY "SUBCONTRACTOR Signature" block: signature + printed name/title + date
    const skipWords = (window.TP_CONTRACTS && window.TP_CONTRACTS.skipSignatureOnPagesContaining) || [];
    const placed = [];
    for (let p = 0; p < items.length; p++) {
      const its = items[p], pageText = its.map(t => t.s).join(" ");
      if (skipWords.some(w => w && pageText.toUpperCase().includes(String(w).toUpperCase()))) continue;
      for (let k = 0; k < its.length; k++) {
        const a = its[k], joined = (a.s + " " + (its[k + 1]?.s || "")).replace(/\s+/g, " ");
        if (!/SUBCONTRACTOR/.test(a.s) || !/SUBCONTRACTOR\s*Signature/i.test(joined)) continue;
        const pg = pages[p], sx = a.x, sy = a.y;
        // "[Subcontractor Legal Name]" placeholder under the heading -> the contracting name
        const lnm = its.find(t => /^\[\s*Subcontractor Legal Name\s*\]$/i.test(t.s.trim()) && Math.abs(t.x - sx) < 40 && t.y < sy && sy - t.y < 30);
        if (lnm) {
          pg.drawRectangle({ x: lnm.x - 1, y: lnm.y - 3, width: lnm.w + 3, height: lnm.h + 4, color: rgb(1, 1, 1) });
          pg.drawText(winAnsi(i.contractName), { x: lnm.x, y: lnm.y, size: 10, font: bold, color: ink });
        }
        const maxW = 190, sh = 34, sw = Math.min(maxW, sh * st.signature.w / st.signature.h);
        pg.drawImage(sigImg, { x: sx + 4, y: sy + 15, width: sw, height: sw * st.signature.h / st.signature.w });
        // finds a label under the block; if the block breaks across pages, looks at the top of the next page
        const nextIts = items[p + 1] || [];
        const nearAt = (re, bx) => {
          const here = its.filter(t => re.test(t.s.trim()) && Math.abs(t.x - bx) < 40 && t.y < sy && sy - t.y < 190).sort((m, n) => n.y - m.y)[0];
          if (here) return { t: here, pg };
          const nx = nextIts.filter(t => re.test(t.s.trim()) && Math.abs(t.x - bx) < 40 && t.y > 520 && t.y < 735).sort((m, n) => n.y - m.y)[0];
          return nx && pages[p + 1] ? { t: nx, pg: pages[p + 1] } : null;
        };
        const pn = nearAt(/^Printed Name/i, sx);
        if (pn) pn.pg.drawText(winAnsi(i.fullName + (i.title ? " / " + i.title : "")), { x: pn.t.x, y: pn.t.y + 13, size: 9.5, font, color: ink });
        const dt = nearAt(/^(Executed\s+)?Date\b/i, sx);
        if (dt) dt.pg.drawText(dateStr, { x: dt.t.x, y: dt.t.y + 13, size: 9.5, font, color: ink });
        else if (pn) pn.pg.drawText("Date: " + dateStr, { x: pn.t.x, y: pn.t.y - 16, size: 9.5, font, color: ink });   // block has no date line
        // CLIENT side: the CEO's signature is pre-printed; date it the same day the contractor signs
        const cl = its.find(t => /^CLIENT/.test(t.s.trim()) && Math.abs(t.y - sy) < 6 && t.x < sx);
        if (cl) {
          const cdt = nearAt(/^(Executed\s+)?Date\b/i, cl.x);
          if (cdt) cdt.pg.drawText(dateStr, { x: cdt.t.x, y: cdt.t.y + 13, size: 9.5, font, color: ink });
          else { const cpn = nearAt(/^Printed Name/i, cl.x); if (cpn) cpn.pg.drawText("Date: " + dateStr, { x: cpn.t.x, y: cpn.t.y - 16, size: 9.5, font, color: ink }); }
        }
        // label the block for the signature record (nearest heading above it)
        const head = its.filter(t => t.y > sy + 40 && t.y < sy + 320 && t.x < 120 && /[A-Za-z]{4}/.test(t.s) && t.s.trim().length < 48 && !/[.,;:]$/.test(t.s.trim()) && !/Signature$/.test(t.s.trim())).sort((m, n) => m.y - n.y)[0];
        placed.push("p." + (p + 1) + (head ? " (" + head.s.trim().slice(0, 40) + ")" : ""));
        break;   // one subcontractor block per page
      }
    }
    stamped = placed.length > 0;
    // 2b) Appendix C "Part 1 — Subcontractor Information": fill what we know (never banking).
    //     Address comes from the W-9 (signed PDFs are built at review, after the W-9 step).
    for (let p = 0; p < items.length; p++) {
      const its = items[p];
      if (!its.some(t => /Part 1/.test(t.s)) || !its.some(t => /Subcontractor Information/.test(t.s))) continue;
      const hint = its.find(t => /Full name as shown on W-9/i.test(t.s));
      const lbl = its.find(t => /^Legal Business Name/i.test(t.s.trim()));
      if (!lbl) continue;
      const vx = hint ? hint.x : lbl.x + 132, pg = pages[p];
      const put = (labelRe, val, firstLineOf) => {
        let L = its.find(t => labelRe.test(t.s.trim()) && Math.abs(t.x - lbl.x) < 10);
        if (!L) return;
        if (firstLineOf) { const up = its.filter(t => Math.abs(t.x - lbl.x) < 10 && t.y > L.y && t.y - L.y < 20).sort((m, n) => m.y - n.y)[0]; if (up) L = up; }
        its.filter(t => Math.abs(t.y - L.y) < 4 && t.x >= vx - 3).forEach(h => pg.drawRectangle({ x: h.x - 1, y: h.y - 3, width: h.w + 3, height: h.h + 5, color: rgb(1, 1, 1) }));
        if (val) pg.drawText(winAnsi(val), { x: vx, y: L.y, size: 10, font, color: ink });
      };
      const wd = w9.mode === "fill" ? readW9() : { addr: "", city: "", biz: "" };
      put(/^Legal Business Name/i, i.contractName);
      put(/^DBA/i, wd.biz && wd.biz !== i.contractName ? wd.biz : "");
      put(/^Federal Tax ID/i, "See W-9 on file");
      put(/^Address Line 1/i, wd.addr);
      put(/^Address Line 2/i, "");
      put(/^City, State, ZIP/i, wd.city);
      put(/^Primary Contact Name/i, i.fullName);
      put(/^Phone:?$/i, i.phone, true);
      put(/^Email:?$/i, i.email, true);
    }
    // 2c) Appendix E "Payment Calendar Table" header: Agreement No., SOW reference, Contract Start Date
    {
      const all = items.slice(0, 6).flat().map(t => t.s).join(" ");
      const agr = (all.match(/Agreement No\.:\s*\[\s*([^\]]+?)\s*\]/) || [])[1] || "";
      const sowN = (all.match(/Statement of Work Number:\s*\[\s*([^\]]+?)\s*\]/) || [])[1] || "";
      const docN = (all.match(/Document No\.:\s*\[\s*([^\]]+?)\s*\]/) || [])[1] || "";
      for (let p = 0; p < items.length; p++) {
        const its = items[p];
        if (!its.some(t => /PAYMENT CALENDAR TABLE/i.test(t.s))) continue;
        const blankRight = L => its.find(t => t.x > L.x + 60 && Math.abs(t.y - L.y) < 4 && /^[_\/\s]+$/.test(t.s));
        const fill = (labelRe, val, wipe) => {
          const L = its.find(t => labelRe.test(t.s.trim())); if (!L || !val) return;
          const b = blankRight(L); if (!b) return;
          if (wipe) pages[p].drawRectangle({ x: b.x - 1, y: b.y - 3, width: b.w + 2, height: b.h + 4, color: rgb(1, 1, 1) });
          pages[p].drawText(winAnsi(val), { x: b.x + 2, y: b.y + (wipe ? 0 : 2), size: 10, font: bold, color: ink });
        };
        fill(/^Agreement No\.?:?$/i, agr);
        fill(/^Statement of Work$/i, [sowN, docN && "(" + docN + ")"].filter(Boolean).join(" "));
        fill(/^Contract Start Date:?$/i, shortDate, true);
      }
    }
    // 3) Signature record page
    const page = doc.addPage([612, 792]);
    let y = 740; const L = 54;
    page.drawRectangle({ x: 0, y: 762, width: 612, height: 30, color: rgb(0.067, 0.067, 0.067) });
    page.drawText("ELECTRONIC SIGNATURE RECORD", { x: L, y: 772, size: 12, font: bold, color: rgb(1, 1, 1) });
    y = 730;
    const line = (k, v) => {
      page.drawText(winAnsi(k), { x: L, y, size: 9, font: bold, color: rgb(0.35, 0.38, 0.42) });
      const words = winAnsi(v).split(" "); let ln = "", yy = y;
      words.forEach(w => { const t = ln ? ln + " " + w : w; if (font.widthOfTextAtSize(t, 9.5) > 340) { page.drawText(ln, { x: 210, y: yy, size: 9.5, font }); yy -= 13; ln = w; } else ln = t; });
      page.drawText(ln, { x: 210, y: yy, size: 9.5, font }); y = yy - 17;
    };
    line("Document", d.meta.title);
    line("Agreement No.", d.meta.number);
    line("Document file", d.meta.file.split("/").pop());
    line("Document SHA-256", d.sha256);
    line("Client", S.companyName || "Triage Partners, LLC");
    line("Subcontractor", i.contractName);
    line("Signed by", i.fullName + (i.title ? ", " + i.title : ""));
    line("Email / phone", i.email + "  /  " + i.phone);
    line("Signed at", d.signedAt.toString());
    line("Signed at (UTC)", d.signedAt.toISOString());
    line("Reference No.", refId);
    line("Signature method", st.signature.mode === "draw" ? "Drawn on screen" : "Typed name adopted as signature");
    line("Pages viewed", d.maxPage + " of " + d.pdf.numPages);
    line("Signature placed", stamped ? placed.length + " SUBCONTRACTOR signature block" + (placed.length > 1 ? "s" : "") + ": " + placed.join("; ") + "; and on this page" : "On this page");
    line("Device", navigator.userAgent);
    y -= 4;
    page.drawText("Signature", { x: L, y, size: 9, font: bold, color: rgb(0.35, 0.38, 0.42) });
    const bw = 230, bh = 70; page.drawRectangle({ x: 210, y: y - bh + 10, width: bw, height: bh, borderColor: rgb(0.8, 0.83, 0.87), borderWidth: 1 });
    const sc = Math.min((bw - 16) / st.signature.w, (bh - 16) / st.signature.h);
    page.drawImage(sigImg, { x: 218, y: y - bh + 18, width: st.signature.w * sc, height: st.signature.h * sc });
    y -= bh + 20;
    const consent = [
      "The signer agreed to conduct this transaction electronically and that their electronic signature is legally binding,",
      "the same as a handwritten signature (E-SIGN Act, 15 U.S.C. 7001 et seq., and applicable state UETA law).",
      "Before signing, the signer was shown the complete document identified above and confirmed: \"I have read and agree to",
      "the " + d.meta.title + " (" + d.meta.number + ").\"",
      "The SHA-256 value above identifies the exact document version that was presented and signed."
    ];
    consent.forEach(t => { page.drawText(winAnsi(t), { x: L, y, size: 8.5, font, color: rgb(0.25, 0.28, 0.32) }); y -= 12; });
    page.drawText(winAnsi("Generated by the " + (S.companyName || "Triage Partners") + " Contractor Onboarding Portal. This page forms part of the executed document."), { x: L, y: 40, size: 7.5, font, color: rgb(0.5, 0.53, 0.57) });
    const bytes = await doc.save();
    return new Blob([bytes], { type: "application/pdf" });
  }

  /* ------------------------------------------------------------------
     Validation
  ------------------------------------------------------------------ */
  const validators = {
    info() {
      const i = readInfo(); let bad = null;
      const mark = (id, cond) => { const f = $("#" + id).closest(".field"); f.classList.toggle("invalid", !cond); if (!cond && !bad) bad = f; };
      ["firstName", "lastName"].forEach(id => mark(id, !!$("#" + id).value.trim()));
      mark("email", /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(i.email));
      mark("phone", i.phone.replace(/\D/g, "").length === 10);
      mark("title", !!i.title);
      if (st.type === "C2C") mark("llc", !!i.businessName);
      if (bad) { bad.scrollIntoView({ behavior: "smooth", block: "center" }); return "Please fix the highlighted fields"; }
      st.signedBlobs = null; return true;
    },
    w9() {
      if (w9.mode === "upload") return st.slots.w9Upload ? true : "Upload your completed W-9";
      return validateW9();
    },
    coi() {
      if (st.coiLater) return true;
      if (!covDone("gl")) return "Upload your General Liability COI";
      if (!covDone("auto")) return "Upload your Auto COI, or tick \"Same document as General Liability\"";
      if (!covDone("wc")) return wcType === "exempt" ? "Upload your state's workers' comp exemption certificate" : "Upload your Workers' Comp COI, or tick \"Same document as General Liability\"";
      if (st.type === "C2C" && !covDone("other")) return "Upload your Umbrella and E&O COI, or tick \"Same document as General Liability\"";
      return true;
    },
    contracts() {
      if (!$("#esignConsent").checked) return "Agree to sign electronically to continue";
      const un = st.docs.find(d => !d.signedAt);
      return un ? `Please read and sign the ${un.key}` : true;
    }
  };

  /* ------------------------------------------------------------------
     Last step — Review, packet build, submit
  ------------------------------------------------------------------ */
  function setupReview() {
    $("#finalAtt").addEventListener("change", e => { e.target.closest(".check").classList.toggle("on", e.target.checked); updateSubmit(); });
    $("#submitBtn").addEventListener("click", submit);
  }
  let packetOk = false;
  function updateSubmit() { $("#submitBtn").disabled = !($("#finalAtt").checked && packetOk); }

  function newRefId() {
    const d = new Date(), p = n => String(n).padStart(2, "0");
    const rnd = Array.from(crypto.getRandomValues(new Uint8Array(4))).map(b => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join("");
    return `TP-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${rnd}`;
  }

  async function buildPacket(level) {
    const i = st.info, base = `${TP.slug(i.lastName)}_${TP.slug(i.firstName)}_${st.refId}`;
    // rebuild compressed uploads at this level
    for (const k of ["w9Upload", "coiGL", "coiAuto", "coiWC", "coiOther"]) {
      const sl = st.slots[k]; if (!sl) continue;
      if (sl.level !== level) { sl.level = level; await buildSlot(sl); }
    }
    if (!st.signedBlobs) {
      st.signedBlobs = {};
      for (const d of st.docs) st.signedBlobs[d.key] = await buildSignedPdf(d, st.refId);
    }
    const files = [];
    const add = (field, blob, suffix, ext) => files.push({ field, blob, name: `${base}_${suffix}.${ext}` });
    if (w9.mode === "fill") add("w9", await buildW9Pdf(st.refId), "W9", "pdf");
    else add("w9", st.slots.w9Upload.blob, "W9", st.slots.w9Upload.ext);
    const sameAs = k => { const cb = $(`[data-same="${k}"]`); return !!(cb && cb.checked && !(k === "wc" && wcType === "exempt")); };
    const cov = { gl: "coiGL", auto: "coiAuto", wc: "coiWC", other: "coiOther" };
    if (!st.coiLater) {
      if (st.slots.coiGL) add("coi_gl", st.slots.coiGL.blob, sameAs("auto") && sameAs("wc") ? "COI" : "COI_GL", st.slots.coiGL.ext);
      if (!sameAs("auto") && st.slots.coiAuto) add("coi_auto", st.slots.coiAuto.blob, "COI_Auto", st.slots.coiAuto.ext);
      if (!sameAs("wc") && st.slots.coiWC) add("coi_wc", st.slots.coiWC.blob, wcType === "exempt" ? "WC_Exemption_Cert" : "COI_WC", st.slots.coiWC.ext);
      if (st.type === "C2C" && !sameAs("other") && st.slots.coiOther) add("coi_other", st.slots.coiOther.blob, "COI_Umbrella_EO", st.slots.coiOther.ext);
    }
    add("signed_msa", st.signedBlobs.MSA, `MSA_${String(st.msa.number).replace(/[^\w.-]/g, "")}_Signed`, "pdf");
    add("signed_sow", st.signedBlobs.SOW, `SOW_${String(st.sow.number).replace(/[^\w.-]/g, "")}_Signed`, "pdf");

    const coiCfg = (R.coi || {})[st.type] || { checklist: [] };
    const record = {
      schema: "tp-onboarding-v1",
      referenceId: st.refId,
      submittedAt: new Date().toISOString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      workerType: st.type,
      customer: st.sow.customer,
      sowId: st.sow.id,
      msa: { number: st.msa.number, file: st.msa.file, sha256: st.docs[0].sha256, signedAt: st.docs[0].signedAt.toISOString(), pagesViewed: st.docs[0].maxPage },
      sow: { number: st.sow.number, sowNo: st.sow.sowNo || "", label: st.sow.label, file: st.sow.file, sha256: st.docs[1].sha256, signedAt: st.docs[1].signedAt.toISOString(), pagesViewed: st.docs[1].maxPage },
      recruiter: { name: st.invite.r || "", email: st.invite.re || "" },
      inviteCreated: st.invite.d || "",
      inviteToken: st.invite.t || "",
      candidate: {
        firstName: i.firstName, middleName: i.middleName, lastName: i.lastName, fullName: i.fullName,
        email: i.email, phone: i.phone,
        // Home address now comes from the W-9 (keys kept the same so the Power Automate schema keeps working)
        address: (() => { const d = w9.mode === "fill" ? readW9() : { addr: "", city: "" }; return { street: d.addr, unit: "", city: d.city, state: "", zip: "", source: w9.mode === "fill" ? "W-9" : "Not collected (W-9 uploaded)" }; })(),
        businessName: i.businessName, title: i.title, contractName: i.contractName
      },
      coi: {
        status: st.coiLater ? "Pending — agent will send" : ("Attached" + (wcType === "exempt" ? " (WC exemption)" : "")),
        autoDecPageAttached: false,   // kept for the Power Automate schema; see "auto" below
        generalLiability: st.coiLater ? "" : "Attached",
        auto: st.coiLater ? "" : (sameAs("auto") ? "Same document as GL" : "Attached (COI or declarations page)"),
        workersComp: st.coiLater ? "" : (wcType === "exempt" ? "State exemption certificate attached" : sameAs("wc") ? "Same document as GL" : "Attached"),
        umbrellaEO: st.type !== "C2C" || st.coiLater ? "" : (sameAs("other") ? "Same document as GL" : "Attached"),
        checklistConfirmedByCandidate: coiCfg.checklist.map((t, k) => ({ item: t.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&"), checked: !!$("#coiReq" + k)?.checked }))
      },
      w9: (() => { const d = readW9(); return w9.mode === "fill"
        ? { method: "Filled in portal (IRS Form W-9 Rev. March 2024)", line1Name: d.name, line2Business: d.biz, taxClassification: (W9_CLASSES.find(c => c.v === d.cls) || {}).label + (d.cls === "6" ? " (" + d.llc + ")" : d.cls === "7" ? " (" + d.other + ")" : ""), tinType: d.tinType, tinLast4: d.tin.slice(-4), backupWithholding: d.backup, foreignPartners: d.foreign, exemptPayeeCode: d.exempt, fatcaCode: d.fatca }
        : { method: "Uploaded by candidate" }; })(),
      signature: { method: st.signature.mode },
      files: files.map(f => ({ field: f.field, name: f.name, bytes: f.blob.size })),
      userAgent: navigator.userAgent
    };
    const json = new Blob([JSON.stringify(record, null, 2)], { type: "application/json" });
    files.unshift({ field: "submission_json", blob: json, name: `${base}_submission.json` });
    return { files, record, total: files.reduce((a, f) => a + f.blob.size, 0) };
  }

  async function onEnterReview() {
    packetOk = false; updateSubmit();
    $("#submitErr").classList.add("hidden");
    if (!st.refId) st.refId = newRefId();
    {
      st.packet = null;
      overlay(true, "Preparing your signed documents…");
      try {
        const max = TP.maxBytes();
        let level = 0, pk = await buildPacket(level);
        while (pk.total > max && level < LEVELS.length - 1) { level++; overlay(true, "Optimizing file sizes…"); pk = await buildPacket(level); }
        st.packet = pk;
      } catch (e) {
        console.error(e); overlay(false);
        $("#submitErr").classList.remove("hidden"); $("#submitErr").innerHTML = `<span class="ico">&#9888;</span><div>Something went wrong preparing your documents. Please go back and try again, or contact ${esc(S.supportEmail)}.</div>`;
        return;
      }
      overlay(false);
    }
    renderReview();
  }

  function renderReview() {
    const i = st.info, pk = st.packet, max = TP.maxBytes();
    const mode = TP.mode(), full = TP.full(), nDocs = pk.files.length - 1;
    $("#planNote").classList.toggle("hidden", full);
    if (!full) $("#planNote").innerHTML = `<span class="tag">Demo version</span><br>Your form details will be sent. Your ${nDocs} documents (${TP.fmtBytes(pk.total)}) are prepared and signed below, but in the demo they stay on this device. Document upload turns on with the full version.`;
    const sec = (title, step, inner) => `<div class="review-sec"><header>${title}<button class="btn-link small" data-goto="${step}">Edit</button></header>${inner}</div>`;
    const dl = rows => `<dl>${rows.filter(r => r[1] !== undefined).map(r => `<dt>${r[0]}</dt><dd>${esc(r[1] || "—")}</dd>`).join("")}</dl>`;
    const thumb = (label, blob, isImg) => {
      const url = URL.createObjectURL(blob);
      return `<a class="thumb" href="${url}" target="_blank" rel="noopener"><div class="box">${isImg ? `<img src="${url}" alt="">` : "PDF"}</div>${label}</a>`;
    };
    const f = k => pk.files.find(x => x.field === k);
    let docs = thumb("W-9", f("w9").blob, false);
    if (f("coi_gl")) docs += thumb(f("coi_auto") || f("coi_wc") ? "GL COI" : "COI", f("coi_gl").blob, false);
    if (f("coi_auto")) docs += thumb("Auto", f("coi_auto").blob, false);
    if (f("coi_wc")) docs += thumb(wcType === "exempt" ? "WC exemption" : "WC COI", f("coi_wc").blob, false);
    if (f("coi_other")) docs += thumb("Umbrella / E&O", f("coi_other").blob, false);
    const signed = thumb("Signed MSA", f("signed_msa").blob, false) + thumb("Signed SOW", f("signed_sow").blob, false);

    $("#reviewBody").innerHTML =
      sec("Agreement", 0, dl([["Contract type", TP.typeLabel(st.type)], ["Customer / SOW", st.sow.label], ["Issued to", i.contractName], ["Recruiter", st.invite.r]])) +
      sec("Basic information", 1, dl([["Legal name", i.fullName], ["Email", i.email], ["Phone", i.phone],
        [st.type === "C2C" ? "Company" : "LLC", i.businessName || "None"], ["Title", i.title]])) +
      sec("Documents", 2, `<div class="thumbs">${docs}</div>${st.coiLater ? '<div class="callout warn small" style="margin:0 14px 12px"><span class="ico">!</span><div>COI pending — your agent will email it.</div></div>' : ""}`) +
      sec("Signed agreements", 5, `<div class="thumbs">${signed}</div><div class="small muted" style="padding:0 14px 10px">Tap to preview the signed copies.</div>`);
    $$("#reviewBody [data-goto]").forEach(b => b.addEventListener("click", () => {
      const map = { 0: "welcome", 1: "info", 2: "coi", 5: "contracts" }, name = map[b.dataset.goto];
      go(steps.findIndex(s => s.dataset.step === name));
    }));
    const pct = Math.min(100, pk.total / max * 100);
    $("#sizeText").textContent = `${TP.fmtBytes(pk.total)} of ${TP.fmtBytes(max)} max`;
    const m = $("#sizeMeter"); m.className = "meter" + (pct >= 100 ? " err" : pct > 85 ? " warn" : ""); m.firstElementChild.style.width = pct + "%";
    $("#sizeMeter").classList.toggle("hidden", !full); $("#sizeText").parentElement.classList.toggle("hidden", !full);
    if (full && pk.total > max) {
      const big = pk.files.slice().sort((a, b) => b.blob.size - a.blob.size).slice(0, 2).map(x => x.name.split("_").slice(-1)[0] + " (" + TP.fmtBytes(x.blob.size) + ")").join(", ");
      $("#submitErr").classList.remove("hidden");
      $("#submitErr").innerHTML = `<span class="ico">&#9888;</span><div>Your files are too large to send together. The largest are: ${esc(big)}. Please replace them with smaller files (a photo instead of a scanned PDF usually works).</div>`;
      packetOk = false;
    } else packetOk = true;
    updateSubmit();
  }

  function overlay(on, msg, sub) {
    $("#overlay").classList.toggle("hidden", !on);
    if (msg) $("#overlayMsg").textContent = msg;
    $("#overlaySub").textContent = sub || "Please keep this page open.";
  }

  /* Secure path: send the whole packet straight to the Power Automate flow over HTTPS.
     Nothing is stored by a third party; the flow writes the files to SharePoint. */
  function blobToB64(blob) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] || ""); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
  }
  async function submitSecure(subject) {
    const pk = st.packet;
    try {
      const safe = JSON.parse(JSON.stringify(pk.record)); safe.plan = "secure";
      const files = [];
      for (const f of pk.files) files.push({ field: f.field, name: f.name, type: f.blob.type || "application/octet-stream", size: f.blob.size, contentBytes: await blobToB64(f.blob) });
      const payload = JSON.stringify({ app: "tp-onboarding", version: 2, subject, record: safe, files });
      // text/plain keeps this a "simple" request (no CORS preflight); the flow parses the JSON itself
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 180000);
      let res;
      try { res = await fetch(S.flowUrl, { method: "POST", headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: payload, signal: ctl.signal }); }
      finally { clearTimeout(timer); }
      let body = {}; try { body = await res.json(); } catch (e) { /* ignore */ }
      if (!res.ok || body.success === false) throw new Error(body.message || ("HTTP " + res.status));
      overlay(false); done("secure", subject);
    } catch (e) {
      console.error(e); overlay(false);
      $("#submitErr").classList.remove("hidden");
      $("#submitErr").innerHTML = `<span class="ico">&#9888;</span><div><b>We couldn't send your packet.</b> Check your internet connection and tap Submit again. If it keeps failing, email <a href="mailto:${esc(S.supportEmail)}?subject=Onboarding%20problem%20${st.refId}">${esc(S.supportEmail)}</a> and mention reference <b>${st.refId}</b>.<br><span class="small muted">${esc(e.name === "AbortError" ? "The upload timed out." : e.message)}</span></div>`;
    }
  }

  async function submit() {
    if (!st.packet || !packetOk) return;
    const pk = st.packet, i = st.info;
    $("#submitErr").classList.add("hidden");
    const subject = `${S.emailSubjectPrefix || "TP Onboarding Submission"} | ${st.type} | ${st.sow.customer} | ${i.lastName}, ${i.firstName} | ${st.refId}`;

    const mode = TP.mode();
    if (mode === "preview") {
      overlay(true, "Preview mode — preparing preview…");
      await new Promise(r => setTimeout(r, 600));
      overlay(false); return done("preview", subject);
    }
    overlay(true, mode === "pro" || mode === "secure" ? "Sending your onboarding packet…" : "Sending your details…", "This can take up to a minute on a slow connection.");
    if (mode === "secure") return submitSecure(subject);
    try {
      const fd = new FormData();
      fd.append("access_key", S.web3formsKey);
      fd.append("subject", subject);
      fd.append("from_name", (S.companyName || "Triage Partners") + " Onboarding Portal");
      fd.append("botcheck", "");
      // Only non-sensitive fields go in the email body.
      fd.append("Reference ID", st.refId);
      fd.append("Candidate", i.fullName);
      fd.append("Contract name", i.contractName);
      fd.append("Worker type", st.type);
      fd.append("Customer / SOW", `${st.sow.label} (${st.sow.number})`);
      fd.append("MSA", st.msa.number);
      fd.append("COI", pk.record.coi.status);
      fd.append("Recruiter", st.invite.r || "");
      fd.append("Recruiter email", st.invite.re || "");
      fd.append("Documents", pk.files.slice(1).map(f => `${f.name.slice(f.name.indexOf(st.refId) + st.refId.length + 1)} (${TP.fmtBytes(f.blob.size)})`).join(", ") + (mode === "pro" ? "" : "  [demo: not uploaded]"));
      // Machine-readable copy for Power Automate
      const safe = JSON.parse(JSON.stringify(pk.record)); safe.plan = mode;
      fd.append("Automation data", "TPDATA:" + TP.b64(JSON.stringify(safe)) + ":TPEND");
      if (mode !== "pro") { /* free plan: no attachments */ }
      else if (S.attachmentMode === "zip") {
        await loadScript("jszip.min.js");
        const zip = new JSZip(); pk.files.forEach(f => zip.file(f.name, f.blob));
        const zb = await zip.generateAsync({ type: "blob", compression: "STORE" });
        fd.append("packet", zb, `${TP.slug(i.lastName)}_${TP.slug(i.firstName)}_${st.refId}_Onboarding_Packet.zip`);
      } else {
        pk.files.forEach(f => fd.append(f.field, f.blob, f.name));
      }
      const res = await fetch("https://api.web3forms.com/submit", { method: "POST", body: fd });
      let body = {}; try { body = await res.json(); } catch (e) { /* ignore */ }
      if (!res.ok || body.success === false) throw new Error(body.message || ("HTTP " + res.status));
      overlay(false); done(mode, subject);
    } catch (e) {
      console.error(e); overlay(false);
      $("#submitErr").classList.remove("hidden");
      $("#submitErr").innerHTML = `<span class="ico">&#9888;</span><div><b>We couldn't send your packet.</b> Check your internet connection and tap Submit again. If it keeps failing, email <a href="mailto:${esc(S.supportEmail)}?subject=Onboarding%20problem%20${st.refId}">${esc(S.supportEmail)}</a> and mention reference <b>${st.refId}</b>.<br><span class="small muted">${esc(e.message)}</span></div>`;
    }
  }
  function loadScript(src) { return new Promise((res, rej) => { if (window.JSZip) return res(); const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }

  function done(mode, subject) {
    const demo = !(mode === "pro" || mode === "secure");
    st.submitted = true;
    $$("section.step").forEach(s => s.classList.add("hidden"));
    $('section[data-step="done"]').classList.remove("hidden");
    $(".stepper").classList.add("hidden"); $("#progress").style.width = "100%";
    $("#refCode").textContent = st.refId;
    const link = (blob, name, label) => `<a class="btn btn-ghost btn-sm" style="margin:4px 6px 4px 0" href="${URL.createObjectURL(blob)}" download="${esc(name)}">&#11015; ${label}</a>`;
    const f = k => st.packet.files.find(x => x.field === k);
    $("#doneDownloads").innerHTML = link(f("signed_msa").blob, f("signed_msa").name, "Signed MSA") + link(f("signed_sow").blob, f("signed_sow").name, "Signed SOW");
    if (mode === "free") {
      $("#doneMsg").textContent = "Your details were sent to the Triage Partners onboarding team. Your recruiter will reach out with next steps (background check, credentials and start date).";
      $("#freeNote").classList.remove("hidden");
      $("#freeNote").innerHTML = `<span class="tag">Demo version</span><br>Your details were sent to the onboarding team. In the full version, the documents below are uploaded with them automatically.`;
      $("#demoFiles .callout").classList.add("hidden");
    }
    if (demo) {
      $("#demoFiles").classList.remove("hidden");
      $("#demoFileList").innerHTML = `<li><span><b>Email subject:</b> ${esc(subject)}</span></li>` + st.packet.files.map(x => `<li><a href="${URL.createObjectURL(x.blob)}" download="${esc(x.name)}">${esc(x.name)}</a><span class="muted">${TP.fmtBytes(x.blob.size)}</span></li>`).join("") +
        `<li><b>Total</b><b>${TP.fmtBytes(st.packet.total)}</b></li>`;
    }
    window.scrollTo({ top: 0 });
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
