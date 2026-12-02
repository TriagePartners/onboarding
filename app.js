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
  const THIS_YEAR = new Date().getFullYear();

  if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = "pdf.worker.min.js";

  /* ------------------------------------------------------------------
     State
  ------------------------------------------------------------------ */
  const st = {
    invite: null, type: null, sow: null, msa: null,
    info: {},
    slots: {},             // dlFront, dlBack, w9, coi, autoDec, photo  -> {sources:[File], blob, name, kind, level, preview}
    coiLater: false,
    signature: null,       // {pngBytes, dataUrl}
    docs: [],              // [{key, meta, bytes, sha256, pdf, read, maxPage, signedAt, signedBlob}]
    activeDoc: 0,
    photo: { exifDate: null, qc: [] },
    packet: null,          // built files for submit
    submitted: false,
    stepIdx: 0
  };

  /* ------------------------------------------------------------------
     Reference lists
  ------------------------------------------------------------------ */
  const STATES = [["AL","Alabama"],["AK","Alaska"],["AZ","Arizona"],["AR","Arkansas"],["CA","California"],["CO","Colorado"],["CT","Connecticut"],["DE","Delaware"],["DC","District of Columbia"],["FL","Florida"],["GA","Georgia"],["HI","Hawaii"],["ID","Idaho"],["IL","Illinois"],["IN","Indiana"],["IA","Iowa"],["KS","Kansas"],["KY","Kentucky"],["LA","Louisiana"],["ME","Maine"],["MD","Maryland"],["MA","Massachusetts"],["MI","Michigan"],["MN","Minnesota"],["MS","Mississippi"],["MO","Missouri"],["MT","Montana"],["NE","Nebraska"],["NV","Nevada"],["NH","New Hampshire"],["NJ","New Jersey"],["NM","New Mexico"],["NY","New York"],["NC","North Carolina"],["ND","North Dakota"],["OH","Ohio"],["OK","Oklahoma"],["OR","Oregon"],["PA","Pennsylvania"],["PR","Puerto Rico"],["RI","Rhode Island"],["SC","South Carolina"],["SD","South Dakota"],["TN","Tennessee"],["TX","Texas"],["UT","Utah"],["VT","Vermont"],["VA","Virginia"],["WA","Washington"],["WV","West Virginia"],["WI","Wisconsin"],["WY","Wyoming"]];
  const COUNTRIES = ["United States","Afghanistan","Albania","Algeria","Andorra","Angola","Antigua and Barbuda","Argentina","Armenia","Australia","Austria","Azerbaijan","Bahamas","Bahrain","Bangladesh","Barbados","Belarus","Belgium","Belize","Benin","Bhutan","Bolivia","Bosnia and Herzegovina","Botswana","Brazil","Brunei","Bulgaria","Burkina Faso","Burundi","Cabo Verde","Cambodia","Cameroon","Canada","Central African Republic","Chad","Chile","China","Colombia","Comoros","Congo","Costa Rica","Côte d'Ivoire","Croatia","Cuba","Cyprus","Czechia","Democratic Republic of the Congo","Denmark","Djibouti","Dominica","Dominican Republic","Ecuador","Egypt","El Salvador","Equatorial Guinea","Eritrea","Estonia","Eswatini","Ethiopia","Fiji","Finland","France","Gabon","Gambia","Georgia","Germany","Ghana","Greece","Grenada","Guatemala","Guinea","Guinea-Bissau","Guyana","Haiti","Honduras","Hungary","Iceland","India","Indonesia","Iran","Iraq","Ireland","Israel","Italy","Jamaica","Japan","Jordan","Kazakhstan","Kenya","Kiribati","Kosovo","Kuwait","Kyrgyzstan","Laos","Latvia","Lebanon","Lesotho","Liberia","Libya","Liechtenstein","Lithuania","Luxembourg","Madagascar","Malawi","Malaysia","Maldives","Mali","Malta","Marshall Islands","Mauritania","Mauritius","Mexico","Micronesia","Moldova","Monaco","Mongolia","Montenegro","Morocco","Mozambique","Myanmar","Namibia","Nauru","Nepal","Netherlands","New Zealand","Nicaragua","Niger","Nigeria","North Korea","North Macedonia","Norway","Oman","Pakistan","Palau","Palestine","Panama","Papua New Guinea","Paraguay","Peru","Philippines","Poland","Portugal","Qatar","Romania","Russia","Rwanda","Saint Kitts and Nevis","Saint Lucia","Saint Vincent and the Grenadines","Samoa","San Marino","Sao Tome and Principe","Saudi Arabia","Senegal","Serbia","Seychelles","Sierra Leone","Singapore","Slovakia","Slovenia","Solomon Islands","Somalia","South Africa","South Korea","South Sudan","Spain","Sri Lanka","Sudan","Suriname","Sweden","Switzerland","Syria","Taiwan","Tajikistan","Tanzania","Thailand","Timor-Leste","Togo","Tonga","Trinidad and Tobago","Tunisia","Turkey","Turkmenistan","Tuvalu","Uganda","Ukraine","United Arab Emirates","United Kingdom","Uruguay","Uzbekistan","Vanuatu","Vatican City","Venezuela","Vietnam","Yemen","Zambia","Zimbabwe"];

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
    const inv = params.get("i") ? TP.decodeInvite(params.get("i")) : null;
    const sow = inv ? TP.findSow(inv.s) : null;
    if (!inv || !sow || !TP.msaFor(sow)) return badLink();
    if (S.linkExpiryDays && inv.d) {
      const age = (Date.now() - new Date(inv.d).getTime()) / 864e5;
      if (age > S.linkExpiryDays) return badLink("This link has expired", "Onboarding links are good for " + S.linkExpiryDays + " days. Please ask your recruiter for a new one.");
    }
    st.invite = inv; st.sow = sow; st.type = sow.type; st.msa = TP.msaFor(sow);
    st.docs = [
      { key: "MSA", meta: st.msa, read: false, maxPage: 0 },
      { key: "SOW", meta: { title: "Statement of Work — " + sow.label, number: sow.number + (sow.sowNo ? " (SOW No. " + sow.sowNo + ")" : ""), file: sow.file }, read: false, maxPage: 0 }
    ];

    $("#app").classList.remove("hidden");
    const mode = TP.mode();
    if (mode !== "pro") $("#demoBanner").classList.remove("hidden");
    if (mode === "free") $("#demoBanner").innerHTML = '<span class="ico">&#9432;</span><div><b>Demo version.</b> Your form details are sent to the onboarding team. Documents are prepared on this device but not uploaded in the demo.</div>';
    if (mode === "preview") $("#demoBanner").innerHTML = '<span class="ico">&#9888;</span><div><b>Preview mode</b> &mdash; this page isn\'t connected yet, so nothing will be sent. Add the Web3Forms key in <code>settings.js</code>.</div>';
    $("#heroEyebrow").textContent = `Contractor Onboarding · ${st.type} · ${st.sow.customer}`;
    $("#helpBody").innerHTML = (inv.r ? `Your recruiter: <b style="color:#111">${esc(inv.r)}</b>${inv.re ? `<br><a href="mailto:${esc(inv.re)}">${esc(inv.re)}</a>` : ""}<br><br>` : "") +
      `Onboarding team:<br><a href="mailto:${esc(S.supportEmail)}">${esc(S.supportEmail)}</a>${S.supportPhone ? "<br>" + esc(S.supportPhone) : ""}`;
    buildStepper();
    setupWelcome(); setupInfo(); setupUploads(); setupLicense(); setupW9(); setupCoi(); setupContracts(); setupPhoto(); setupReview();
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
    fillSelect($("#state"), STATES);
    fillSelect($("#citizenship"), COUNTRIES);
    fillSelect($("#phoneMake"), R.phoneMakes || []);
    fillSelect($("#carrier"), R.carriers || []);
    const inv = st.invite;
    if (inv.f) $("#firstName").value = inv.f;
    if (inv.l) $("#lastName").value = inv.l;
    if (inv.e) $("#email").value = inv.e;
    $("#dob").max = new Date().toISOString().slice(0, 10);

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
    $("#ssn4").addEventListener("input", e => e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4));
    $("#zip").addEventListener("input", e => e.target.value = e.target.value.replace(/[^\d-]/g, "").slice(0, 10));
    $("#ssnToggle").addEventListener("click", () => {
      const i = $("#ssn4"); i.type = i.type === "password" ? "text" : "password";
      $("#ssnToggle").textContent = i.type === "password" ? "Show" : "Hide";
    });
    $("#carrier").addEventListener("change", e => $("#carrierOtherWrap").classList.toggle("hidden", e.target.value !== "Other"));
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
      email: v("email"), phone: v("phone"), phoneMake: v("phoneMake"),
      carrier: v("carrier") === "Other" ? (v("carrierOther") || "Other") : v("carrier"),
      dob: v("dob"), ssnLast4: v("ssn4"), citizenship: v("citizenship"),
      street: v("street"), unit: v("unit"), city: v("city"), state: v("state"), zip: v("zip"),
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
  function ageOn(dob) {
    const d = new Date(dob + "T00:00:00"), n = new Date();
    let a = n.getFullYear() - d.getFullYear();
    if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
    return a;
  }

  /* ------------------------------------------------------------------
     Upload tiles (license, W-9, COI)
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
    renderTile(tile, slot);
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
      if (a === "remove") { delete st.slots[slot.key]; resetTile(tile); }
    }));
  }
  function resetTile(tile) {
    const { body, intro, btns } = tile._parts;
    body.innerHTML = ""; intro.forEach(e => e.classList.remove("hidden")); btns.classList.remove("hidden"); tile.classList.remove("has");
  }

  /* ------------------------------------------------------------------
     Step 2/3/4 content
  ------------------------------------------------------------------ */
  function setupLicense() { $("#dlTips").innerHTML = (R.license || []).map(t => `<li>${esc(t)}</li>`).join(""); }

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
    $("#w9Addr").value = [i.street, i.unit].filter(Boolean).join(", ");
    $("#w9City").value = `${i.city}, ${i.state} ${i.zip}`;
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
    if (tinOk && d.tinType === "SSN" && st.info.ssnLast4 && d.tin.slice(-4) !== st.info.ssnLast4) { tinOk = false; $("#w9TinErr").textContent = `Last 4 don't match what you entered in Step 1 (${st.info.ssnLast4})`; }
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
    try { const r = form.getTextField(P + "f1_09[0]"); r.enableMultiline(); r.setText("Triage Partners, LLC\n205 S. Hoover Blvd., Ste. 401\nTampa, FL 33609"); r.setFontSize(8); } catch (e) { }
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
    if (c.autoDecPage) $("#autoDecDrop").classList.remove("hidden");
    if (S.coiAllowLater) { $("#coiLaterWrap").classList.remove("hidden"); $("#coiLaterEmail").textContent = S.supportEmail; }
    $("#coiLater").addEventListener("change", e => { st.coiLater = e.target.checked; e.target.closest(".check").classList.toggle("on", e.target.checked); });
    $("#coiExample").addEventListener("click", () => {
      const lb = document.createElement("div"); lb.className = "lightbox";
      lb.innerHTML = `<button class="close" aria-label="Close">&times;</button><img src="${c.example}" alt="Example COI">`;
      lb.addEventListener("click", e => { if (e.target === lb || e.target.classList.contains("close")) lb.remove(); });
      document.body.appendChild(lb);
    });
  }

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
      const res = await fetch(d.meta.file, { cache: "no-cache" });
      if (!res.ok) throw new Error("Could not load " + d.meta.file);
      d.bytes = new Uint8Array(await res.arrayBuffer());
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
    $("#docDownload").href = d.meta.file;
    const v = $("#viewer"); v.innerHTML = `<div class="loading">Loading document&hellip;</div>`; v.scrollTop = 0;
    await docsLoading;
    if (st.activeDoc !== i) return;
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
        const maxW = 190, sh = 34, sw = Math.min(maxW, sh * st.signature.w / st.signature.h);
        pg.drawImage(sigImg, { x: sx + 4, y: sy + 15, width: sw, height: sw * st.signature.h / st.signature.w });
        const near = re => its.filter(t => re.test(t.s.trim()) && Math.abs(t.x - sx) < 40 && t.y < sy && sy - t.y < 190).sort((m, n) => n.y - m.y)[0];
        const pn = near(/^Printed Name/i);
        if (pn) pg.drawText(winAnsi(i.fullName + (i.title ? " / " + i.title : "")), { x: pn.x, y: pn.y + 13, size: 9.5, font, color: ink });
        const dt = near(/^(Executed\s+)?Date\b/i);
        if (dt) pg.drawText(dateStr, { x: dt.x, y: dt.y + 13, size: 9.5, font, color: ink });
        else if (pn) pg.drawText("Date: " + dateStr, { x: pn.x, y: pn.y - 16, size: 9.5, font, color: ink });   // block has no date line
        // label the block for the signature record (nearest heading above it)
        const head = its.filter(t => t.y > sy + 40 && t.y < sy + 320 && t.x < 120 && /[A-Za-z]{4}/.test(t.s) && t.s.trim().length < 48 && !/[.,;:]$/.test(t.s.trim()) && !/Signature$/.test(t.s.trim())).sort((m, n) => m.y - n.y)[0];
        placed.push("p." + (p + 1) + (head ? " (" + head.s.trim().slice(0, 40) + ")" : ""));
        break;   // one subcontractor block per page
      }
    }
    stamped = placed.length > 0;
    // 2b) Appendix C "Part 1 — Subcontractor Information": fill what we know (never banking details)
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
      put(/^Legal Business Name/i, i.contractName);
      put(/^Federal Tax ID/i, "See W-9 on file");
      put(/^Address Line 1/i, i.street);
      put(/^Address Line 2/i, i.unit || "");
      put(/^City, State, ZIP/i, `${i.city}, ${i.state} ${i.zip}`);
      put(/^Primary Contact Name/i, i.fullName);
      put(/^Phone:?$/i, i.phone, true);
      put(/^Email:?$/i, i.email, true);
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
     Step 6 — Badge photo (crop + automatic checks)
  ------------------------------------------------------------------ */
  const crop = { img: null, base: 1, zoom: 1, x: 0, y: 0, W: 270, H: 360 };
  function personSvg(o) {
    const bg = o.bg || "#ffffff";
    const skin = "#e7c3a1", shirt = o.shirt || "#2E75B6", hair = "#4a3426";
    let s = `<svg viewBox="0 0 90 120" xmlns="http://www.w3.org/2000/svg"><rect width="90" height="120" fill="${bg}"/>`;
    if (o.busy) s += `<rect x="0" y="0" width="30" height="120" fill="#c9a36b"/><rect x="58" y="10" width="32" height="40" fill="#6a8f5a"/><circle cx="70" cy="80" r="16" fill="#d9775a"/><rect x="5" y="15" width="18" height="24" fill="#7d6bb0"/>`;
    if (o.far) {
      s += `<g transform="translate(36 30) scale(.2)"><circle cx="45" cy="40" r="22" fill="${skin}"/><path d="M8 210 L18 80 Q45 66 72 80 L82 210Z" fill="${shirt}"/><rect x="22" y="200" width="18" height="160" fill="#333"/><rect x="50" y="200" width="18" height="160" fill="#333"/></g>`;
      s += `<line x1="0" y1="104" x2="90" y2="104" stroke="#ccc"/>`;
    } else if (o.profile) {
      s += `<path d="M10 120 Q14 88 44 84 Q74 88 80 120Z" fill="${shirt}"/><rect x="38" y="66" width="14" height="22" fill="${skin}"/>`;
      s += `<ellipse cx="44" cy="50" rx="17" ry="21" fill="${skin}"/><path d="M60 48 l7 6 l-7 2z" fill="${skin}"/><path d="M27 44 Q30 24 48 26 Q58 28 60 38 Q48 34 40 40 Q34 52 30 56Z" fill="${hair}"/><circle cx="54" cy="46" r="1.6" fill="#333"/>`;
    } else {
      s += `<path d="M6 120 Q10 86 45 82 Q80 86 84 120Z" fill="${shirt}"/><rect x="38" y="64" width="14" height="22" fill="${skin}"/>`;
      s += `<ellipse cx="45" cy="48" rx="19" ry="23" fill="${skin}"/>`;
      if (!o.hat) s += `<path d="M26 44 Q26 22 45 22 Q64 22 64 44 Q60 32 45 31 Q30 32 26 44Z" fill="${hair}"/>`;
      if (o.hat) s += `<path d="M24 38 Q26 18 45 18 Q64 18 66 38Z" fill="#c0392b"/><path d="M22 38 h52 q-4 5 -12 5 h-40z" fill="#962d22"/>`;
      if (o.glasses) s += `<rect x="31" y="43" width="12" height="8" rx="3" fill="#111"/><rect x="47" y="43" width="12" height="8" rx="3" fill="#111"/><line x1="43" y1="46" x2="47" y2="46" stroke="#111" stroke-width="1.5"/>`;
      else s += `<circle cx="38" cy="47" r="1.8" fill="#333"/><circle cx="52" cy="47" r="1.8" fill="#333"/>`;
      s += `<path d="M39 58 q6 4 12 0" stroke="#a0522d" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    }
    return s + `</svg>`;
  }
  function setupPhoto() {
    $("#thisYear").textContent = "in " + THIS_YEAR;
    const ex = [
      { good: true, cap: "Like this", o: {} },
      { cap: "Profile / angled", o: { profile: true } },
      { cap: "Too far away", o: { far: true } },
      { cap: "Hat / sunglasses", o: { hat: true, glasses: true } },
      { cap: "Busy background", o: { busy: true } }
    ];
    $("#photoExamples").innerHTML = ex.map(e => `<figure><div class="frame ${e.good ? "good" : ""}">${personSvg(e.o)}<span class="badge">${e.good ? "&#10003;" : "&#10005;"}</span></div><figcaption>${e.cap}</figcaption></figure>`).join("");
    $("#photoRules").innerHTML = (R.photo || []).map((r, i) => `<div class="rule"><b><span class="num">${i + 1}</span>${esc(r.title)}</b>${esc(r.text)}</div>`).join("");

    $("#photoTake").addEventListener("click", () => $("#photoInputCam").click());
    $("#photoUpload").addEventListener("click", () => $("#photoInputGal").click());
    ["#photoInputCam", "#photoInputGal"].forEach(id => $(id).addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) loadPhoto(f); }));
    $("#photoRetake").addEventListener("click", () => { delete st.slots.photo; crop.img = null; $("#photoEdit").classList.add("hidden"); $("#photoPick").classList.remove("hidden"); $$(".photoAtt").forEach(c => { c.checked = false; c.closest(".check").classList.remove("on"); }); });
    $$(".photoAtt").forEach(c => c.addEventListener("change", () => c.closest(".check").classList.toggle("on", c.checked)));

    const box = $("#cropper"); const ptrs = new Map(); let startDist = 0, startZoom = 1, last = null;
    box.addEventListener("pointerdown", e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); box.setPointerCapture(e.pointerId); last = { x: e.clientX, y: e.clientY };
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; startDist = Math.hypot(a.x - b.x, a.y - b.y); startZoom = crop.zoom; } });
    box.addEventListener("pointermove", e => {
      if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; setZoom(startZoom * Math.hypot(a.x - b.x, a.y - b.y) / startDist); return; }
      crop.x += e.clientX - last.x; crop.y += e.clientY - last.y; last = { x: e.clientX, y: e.clientY }; applyCrop();
    });
    ["pointerup", "pointercancel"].forEach(ev => box.addEventListener(ev, e => { ptrs.delete(e.pointerId); if (ptrs.size === 1) last = [...ptrs.values()][0]; if (!ptrs.size) scheduleQc(); }));
    box.addEventListener("wheel", e => { e.preventDefault(); setZoom(crop.zoom * (e.deltaY < 0 ? 1.06 : 0.94)); }, { passive: false });
    $("#zoom").addEventListener("input", e => setZoom(+e.target.value));
  }
  function setZoom(z) {
    const old = crop.zoom; z = Math.max(1, Math.min(4, z)); if (z === old) return;
    const cx = crop.W / 2, cy = crop.H / 2;      // zoom around center
    crop.x = cx - (cx - crop.x) * z / old; crop.y = cy - (cy - crop.y) * z / old;
    crop.zoom = z; $("#zoom").value = z; applyCrop(); scheduleQc();
  }
  function applyCrop() {
    const s = crop.base * crop.zoom, w = crop.img.naturalWidth * s, h = crop.img.naturalHeight * s;
    crop.x = Math.min(0, Math.max(crop.W - w, crop.x)); crop.y = Math.min(0, Math.max(crop.H - h, crop.y));
    const el = $("#cropImg"); el.style.width = w + "px"; el.style.height = h + "px"; el.style.transform = `translate(${crop.x}px, ${crop.y}px)`;
  }
  async function loadPhoto(file) {
    let img;
    try { img = await loadImage(file); } catch (e) { return TP.toast("That photo format isn't supported. Use \"Take photo\" or choose a JPG/PNG."); }
    st.photo.exifDate = await readExifDate(file);
    crop.img = img; crop.zoom = 1; $("#zoom").value = 1;
    crop.base = Math.max(crop.W / img.naturalWidth, crop.H / img.naturalHeight);
    // start a bit zoomed toward the top-center, where faces usually are
    const s = crop.base; crop.x = (crop.W - img.naturalWidth * s) / 2; crop.y = (crop.H - img.naturalHeight * s) / 2;
    $("#cropImg").src = img.src;
    $("#photoPick").classList.add("hidden"); $("#photoEdit").classList.remove("hidden");
    st.slots.photo = { key: "photo", kind: "crop", sources: [file], level: 0 };
    applyCrop(); scheduleQc();
  }
  function renderCrop(outW) {
    const outH = Math.round(outW * crop.H / crop.W), c = document.createElement("canvas"); c.width = outW; c.height = outH;
    const s = crop.base * crop.zoom, k = outW / crop.W, x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, outW, outH);
    x.drawImage(crop.img, -crop.x / s, -crop.y / s, crop.W / s, crop.H / s, 0, 0, outW, outH);
    return c;
  }
  let qcTimer;
  function scheduleQc() { clearTimeout(qcTimer); qcTimer = setTimeout(runQc, 220); }
  function runQc() {
    if (!crop.img) return;
    const qc = [];
    // 1. photo date
    const ed = st.photo.exifDate;
    if (ed) {
      const yr = +ed.slice(0, 4);
      qc.push(yr >= THIS_YEAR ? { s: "ok", t: `Photo taken ${ed.slice(0, 10).replace(/:/g, "-")}` } : { s: "err", t: `This photo appears to be from ${yr}. Please take a new photo this year.`, block: true });
    } else qc.push({ s: "warn", t: "Couldn't read the photo's date — confirm below that it was taken this year." });
    // 2. resolution
    const srcW = crop.W / (crop.base * crop.zoom);
    if (srcW < 360) qc.push({ s: "err", t: "Too low quality when zoomed in. Take the photo closer (shoulders up) instead of zooming.", block: true });
    else if (srcW < 600) qc.push({ s: "warn", t: "Image quality is borderline. A closer photo will look sharper on the badge." });
    else qc.push({ s: "ok", t: "Image quality is good" });
    // 3. background — sample the top band and the outer sides around the head
    const small = renderCrop(90), d = small.getContext("2d").getImageData(0, 0, 90, 120).data, lum = [];
    for (let y = 0; y < 120; y++) for (let x = 0; x < 90; x++) {
      const inTop = y < 10, inSide = y < 80 && (x < 10 || x > 79);
      if (!inTop && !inSide) continue;
      const o = (y * 90 + x) * 4; lum.push(0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2]);
    }
    const mean = lum.reduce((a, b) => a + b, 0) / lum.length, sd = Math.sqrt(lum.reduce((a, b) => a + (b - mean) ** 2, 0) / lum.length);
    if (sd < 22 && mean > 185) qc.push({ s: "ok", t: "Background looks solid and light" });
    else if (sd < 28) qc.push({ s: "warn", t: "Background looks solid but darker than white. A white wall is preferred." });
    else qc.push({ s: "warn", t: "Background looks busy or uneven. Stand in front of a plain, solid (ideally white) wall." });
    st.photo.qc = qc;
    $("#photoQc").innerHTML = qc.map(q => `<li><span class="s ${q.s}">${q.s === "ok" ? "&#10003;" : q.s === "warn" ? "!" : "&#10005;"}</span><span>${esc(q.t)}</span></li>`).join("");
  }
  async function buildPhotoBlob(level) {
    const w = [900, 780, 660, 600][Math.min(level, 3)], q = [0.88, 0.8, 0.72, 0.65][Math.min(level, 3)];
    return new Promise(r => renderCrop(w).toBlob(r, "image/jpeg", q));
  }
  async function readExifDate(file) {
    try {
      const buf = await file.slice(0, 262144).arrayBuffer(), v = new DataView(buf);
      if (v.getUint16(0) !== 0xFFD8) return null;
      let off = 2;
      while (off + 4 < v.byteLength) {
        const marker = v.getUint16(off), len = v.getUint16(off + 2);
        if (marker === 0xFFE1 && v.getUint32(off + 4) === 0x45786966) return parseTiff(v, off + 10);
        if ((marker & 0xFF00) !== 0xFF00) break;
        off += 2 + len;
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  function parseTiff(v, t) {
    const le = v.getUint16(t) === 0x4949, g16 = o => v.getUint16(o, le), g32 = o => v.getUint32(o, le);
    const str = (vo, cnt) => { const o = t + g32(vo); let s = ""; for (let i = 0; i < cnt - 1; i++) s += String.fromCharCode(v.getUint8(o + i)); return s; };
    const ifd = (o, cb) => { const n = g16(o); for (let i = 0; i < n; i++) { const e = o + 2 + i * 12; cb(g16(e), g32(e + 4), e + 8); } };
    let dt = null, orig = null, exif = null;
    ifd(t + g32(t + 4), (tag, cnt, vo) => { if (tag === 0x0132) dt = str(vo, cnt); if (tag === 0x8769) exif = g32(vo); });
    if (exif) ifd(t + exif, (tag, cnt, vo) => { if (tag === 0x9003) orig = str(vo, cnt); });
    const r = orig || dt; return r && /^\d{4}:/.test(r) ? r : null;
  }

  /* ------------------------------------------------------------------
     Validation
  ------------------------------------------------------------------ */
  const validators = {
    info() {
      const i = readInfo(); let bad = null;
      const mark = (id, cond) => { const f = $("#" + id).closest(".field"); f.classList.toggle("invalid", !cond); if (!cond && !bad) bad = f; };
      ["firstName", "lastName", "street", "city"].forEach(id => mark(id, !!$("#" + id).value.trim()));
      mark("email", /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(i.email));
      mark("phone", i.phone.replace(/\D/g, "").length === 10);
      mark("phoneMake", !!i.phoneMake);
      mark("carrier", !!$("#carrier").value);
      if ($("#carrier").value === "Other") mark("carrierOther", !!$("#carrierOther").value.trim());
      mark("ssn4", /^\d{4}$/.test(i.ssnLast4));
      mark("citizenship", !!i.citizenship);
      mark("state", !!i.state);
      mark("zip", /^\d{5}(-\d{4})?$/.test(i.zip));
      mark("title", !!i.title);
      if (st.type === "C2C") mark("llc", !!i.businessName);
      let dobOk = !!i.dob;
      if (dobOk) { const a = ageOn(i.dob); dobOk = a >= (S.minimumAge || 18) && a < 100; $("#dobErr").textContent = a < (S.minimumAge || 18) ? `You must be at least ${S.minimumAge || 18}` : "Check the date"; }
      else $("#dobErr").textContent = "Required";
      mark("dob", dobOk);
      if (bad) { bad.scrollIntoView({ behavior: "smooth", block: "center" }); return "Please fix the highlighted fields"; }
      st.signedBlobs = null; return true;
    },
    license() {
      if (!st.slots.dlFront) return "Add a photo of the FRONT of your license";
      if (!st.slots.dlBack) return "Add a photo of the BACK of your license";
      return true;
    },
    w9() {
      if (w9.mode === "upload") return st.slots.w9Upload ? true : "Upload your completed W-9";
      return validateW9();
    },
    coi() {
      if (!st.slots.coi && !st.coiLater) return "Upload your Certificate of Insurance";
      return true;
    },
    contracts() {
      if (!$("#esignConsent").checked) return "Agree to sign electronically to continue";
      const un = st.docs.find(d => !d.signedAt);
      return un ? `Please read and sign the ${un.key}` : true;
    },
    photo() {
      if (!crop.img) return "Add your badge photo";
      runQc();
      const blk = st.photo.qc.find(q => q.block); if (blk) return blk.t;
      if ($$(".photoAtt").some(c => !c.checked)) return "Confirm both statements about your photo";
      return true;
    }
  };

  /* ------------------------------------------------------------------
     Step 7 — Review, packet build, submit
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
    for (const k of ["dlFront", "dlBack", "w9Upload", "coi", "autoDec"]) {
      const sl = st.slots[k]; if (!sl) continue;
      if (sl.level !== level) { sl.level = level; await buildSlot(sl); }
    }
    const photo = await buildPhotoBlob(level);
    if (!st.signedBlobs) {
      st.signedBlobs = {};
      for (const d of st.docs) st.signedBlobs[d.key] = await buildSignedPdf(d, st.refId);
    }
    const files = [];
    const add = (field, blob, suffix, ext) => files.push({ field, blob, name: `${base}_${suffix}.${ext}` });
    add("dl_front", st.slots.dlFront.blob, "DL_Front", st.slots.dlFront.ext);
    add("dl_back", st.slots.dlBack.blob, "DL_Back", st.slots.dlBack.ext);
    if (w9.mode === "fill") add("w9", await buildW9Pdf(st.refId), "W9", "pdf");
    else add("w9", st.slots.w9Upload.blob, "W9", st.slots.w9Upload.ext);
    if (st.slots.coi) add("coi", st.slots.coi.blob, "COI", st.slots.coi.ext);
    if (st.slots.autoDec) add("auto_dec", st.slots.autoDec.blob, "Auto_Dec_Page", st.slots.autoDec.ext);
    add("signed_msa", st.signedBlobs.MSA, `MSA_${String(st.msa.number).replace(/[^\w.-]/g, "")}_Signed`, "pdf");
    add("signed_sow", st.signedBlobs.SOW, `SOW_${String(st.sow.number).replace(/[^\w.-]/g, "")}_Signed`, "pdf");
    add("badge_photo", photo, "Badge_Photo", "jpg");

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
      candidate: {
        firstName: i.firstName, middleName: i.middleName, lastName: i.lastName, fullName: i.fullName,
        email: i.email, phone: i.phone, phoneType: i.phoneMake, carrier: i.carrier,
        dateOfBirth: i.dob, ssnLast4: i.ssnLast4, citizenship: i.citizenship,
        address: { street: i.street, unit: i.unit, city: i.city, state: i.state, zip: i.zip },
        businessName: i.businessName, title: i.title, contractName: i.contractName
      },
      coi: {
        status: st.slots.coi ? "Attached" : "Pending — agent will send",
        autoDecPageAttached: !!st.slots.autoDec,
        checklistConfirmedByCandidate: coiCfg.checklist.map((t, k) => ({ item: t.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&"), checked: !!$("#coiReq" + k)?.checked }))
      },
      w9: (() => { const d = readW9(); return w9.mode === "fill"
        ? { method: "Filled in portal (IRS Form W-9 Rev. March 2024)", line1Name: d.name, line2Business: d.biz, taxClassification: (W9_CLASSES.find(c => c.v === d.cls) || {}).label + (d.cls === "6" ? " (" + d.llc + ")" : d.cls === "7" ? " (" + d.other + ")" : ""), tinType: d.tinType, tinLast4: d.tin.slice(-4), backupWithholding: d.backup, foreignPartners: d.foreign, exemptPayeeCode: d.exempt, fatcaCode: d.fatca }
        : { method: "Uploaded by candidate" }; })(),
      badgePhoto: { exifDate: st.photo.exifDate, autoChecks: st.photo.qc.map(q => q.s.toUpperCase() + ": " + q.t), attestedCurrentAndUnused: true },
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
        const max = (S.maxPayloadMB || 4.6) * 1048576;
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
    const i = st.info, pk = st.packet, max = (S.maxPayloadMB || 4.6) * 1048576;
    const mode = TP.mode(), nDocs = pk.files.length - 1;
    $("#planNote").classList.toggle("hidden", mode === "pro");
    if (mode !== "pro") $("#planNote").innerHTML = `<span class="tag">Demo version</span><br>Your form details will be sent. Your ${nDocs} documents (${TP.fmtBytes(pk.total)}) are prepared and signed below, but in the demo they stay on this device. Document upload turns on with the full version.`;
    const sec = (title, step, inner) => `<div class="review-sec"><header>${title}<button class="btn-link small" data-goto="${step}">Edit</button></header>${inner}</div>`;
    const dl = rows => `<dl>${rows.filter(r => r[1] !== undefined).map(r => `<dt>${r[0]}</dt><dd>${esc(r[1] || "—")}</dd>`).join("")}</dl>`;
    const thumb = (label, blob, isImg) => {
      const url = URL.createObjectURL(blob);
      return `<a class="thumb" href="${url}" target="_blank" rel="noopener"><div class="box">${isImg ? `<img src="${url}" alt="">` : "PDF"}</div>${label}</a>`;
    };
    const f = k => pk.files.find(x => x.field === k);
    let docs = thumb("License front", f("dl_front").blob, true) + thumb("License back", f("dl_back").blob, true) + thumb("W-9", f("w9").blob, false);
    if (f("coi")) docs += thumb("COI", f("coi").blob, false);
    if (f("auto_dec")) docs += thumb("Auto dec page", f("auto_dec").blob, false);
    docs += thumb("Badge photo", f("badge_photo").blob, true);
    const signed = thumb("Signed MSA", f("signed_msa").blob, false) + thumb("Signed SOW", f("signed_sow").blob, false);

    $("#reviewBody").innerHTML =
      sec("Agreement", 0, dl([["Contract type", TP.typeLabel(st.type)], ["Customer / SOW", st.sow.label], ["Issued to", i.contractName], ["Recruiter", st.invite.r]])) +
      sec("Basic information", 1, dl([["Legal name", i.fullName], ["Email", i.email], ["Phone", i.phone], ["Phone type / carrier", i.phoneMake + " / " + i.carrier],
        ["Date of birth", i.dob ? new Date(i.dob + "T00:00:00").toLocaleDateString() : ""], ["SSN", "•••-••-" + i.ssnLast4], ["Citizenship", i.citizenship],
        ["Address", [i.street, i.unit, i.city + ", " + i.state + " " + i.zip].filter(Boolean).join(", ")], [st.type === "C2C" ? "Company" : "LLC", i.businessName || "None"], ["Title", i.title]])) +
      sec("Documents", 2, `<div class="thumbs">${docs}</div>${st.coiLater ? '<div class="callout warn small" style="margin:0 14px 12px"><span class="ico">!</span><div>COI pending — your agent will email it.</div></div>' : ""}`) +
      sec("Signed agreements", 5, `<div class="thumbs">${signed}</div><div class="small muted" style="padding:0 14px 10px">Tap to preview the signed copies.</div>`);
    $$("#reviewBody [data-goto]").forEach(b => b.addEventListener("click", () => {
      const map = { 0: "welcome", 1: "info", 2: "license", 5: "contracts" }, name = map[b.dataset.goto];
      go(steps.findIndex(s => s.dataset.step === name));
    }));
    const pct = Math.min(100, pk.total / max * 100);
    $("#sizeText").textContent = `${TP.fmtBytes(pk.total)} of ${TP.fmtBytes(max)} max`;
    const m = $("#sizeMeter"); m.className = "meter" + (pct >= 100 ? " err" : pct > 85 ? " warn" : ""); m.firstElementChild.style.width = pct + "%";
    $("#sizeMeter").classList.toggle("hidden", mode !== "pro"); $("#sizeText").parentElement.classList.toggle("hidden", mode !== "pro");
    if (mode === "pro" && pk.total > max) {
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
    overlay(true, mode === "pro" ? "Sending your onboarding packet…" : "Sending your details…", "This can take up to a minute on a slow connection.");
    try {
      const fd = new FormData();
      fd.append("access_key", S.web3formsKey);
      fd.append("subject", subject);
      fd.append("from_name", (S.companyName || "Triage Partners") + " Onboarding Portal");
      fd.append("botcheck", "");
      // Only non-sensitive fields go in the email body. DOB / SSN-4 are only inside the attached JSON.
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
      // Machine-readable copy for Power Automate (no DOB / SSN-4 — those only travel inside the Pro attachment)
      const safe = JSON.parse(JSON.stringify(pk.record)); safe.candidate.dateOfBirth = "(in attachment)"; safe.candidate.ssnLast4 = "(in attachment)"; safe.plan = mode;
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
    const demo = mode !== "pro";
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
