/* Recruiter link builder: pick 1099/C2C + customer -> get a link that shows only the right MSA + SOW. */
(function () {
  "use strict";
  const S = TP.settings, $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s)), esc = TP.esc;
  let type = null, sowId = null;
  const store = { get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };

  function init() {
    if (S.logo) $("#logo").src = S.logo;
    $$("#typeRow .choice").forEach(b => b.addEventListener("click", () => pickType(b.dataset.type)));
    $("#rn").value = store.get("tp_rn"); $("#re").value = store.get("tp_re");
    if ((S.recruiters || []).length) {
      $("#rselWrap").classList.remove("hidden");
      $("#rsel").innerHTML = '<option value="">Select your name…</option>' + S.recruiters.map((r, i) => `<option value="${i}">${esc(r.name)}</option>`).join("") +
        '<option value="other">Someone else…</option>';
      $("#rsel").value = store.get("tp_rsel");
      $("#rsel").addEventListener("change", showOther);
      showOther();
    }
    if (TP.privateLinks()) {
      $("#pwWrap").classList.remove("hidden");
      $("#rpw").value = savedPw();
      $("#rpw").addEventListener("keydown", e => { if (e.key === "Enter") generate(); });
    }
    $("#gen").addEventListener("click", generate);
    $("#copy").addEventListener("click", () => copy($("#link").value, "Link copied"));
    $("#copyText").addEventListener("click", () => copy(smsText(), "Text message copied"));
    $("#copyEmail").addEventListener("click", () => copyHtml());
    $("#emailCand").addEventListener("click", emailCandidate);
    prefillFromUrl();
  }

  function pickType(t) {
    type = t; sowId = null;
    $$("#typeRow .choice").forEach(b => b.classList.toggle("on", b.dataset.type === t));
    const sows = TP.activeSows(t);
    $("#sowGrid").innerHTML = sows.map(s => `<button type="button" class="sow-opt" data-id="${s.id}"><b>${esc(s.label)}</b><span>SOW ${esc(s.number)}${s.sowNo ? " &middot; " + esc(s.sowNo) : ""}</span></button>`).join("") || '<p class="muted">No active SOWs for this type. Add one in contracts.js.</p>';
    $$("#sowGrid .sow-opt").forEach(b => b.addEventListener("click", () => pickSow(b.dataset.id)));
    $("#sowCard").classList.remove("hidden"); $("#packet").classList.add("hidden");
    $("#whoCard").classList.add("hidden"); $("#outCard").classList.add("hidden");
  }

  function pickSow(id) {
    sowId = id;
    $$("#sowGrid .sow-opt").forEach(b => b.classList.toggle("on", b.dataset.id === id));
    const sow = TP.findSow(id), msa = TP.msaFor(sow);
    const doc = TP.privateLinks()
      ? (d, label) => `<a><span class="pdf">PDF</span><span><b>${label}</b><br><span class="small muted">${esc(d.number)} &middot; stored securely in SharePoint</span></span></a>`
      : (d, label) => `<a href="${esc(d.file)}" target="_blank" rel="noopener"><span class="pdf">PDF</span><span><b>${label}</b><br><span class="small muted">${esc(d.number)} &middot; ${esc(d.file.split("/").pop())}</span></span></a>`;
    $("#packetDocs").innerHTML = msa ? doc(msa, "MSA — " + type) + doc(sow, "SOW — " + sow.label) : '<p class="callout err">No MSA configured for this SOW.</p>';
    $("#packet").classList.remove("hidden"); $("#whoCard").classList.remove("hidden"); $("#outCard").classList.add("hidden");
    $("#whoCard").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* Dropdown in use and a listed name picked -> hide the name/email boxes.
     No dropdown, or "Someone else…" picked -> show them. */
  const useList = () => (S.recruiters || []).length && $("#rsel").value !== "other";
  function showOther() {
    const typed = !useList();
    $("#rnWrap").classList.toggle("hidden", !typed); $("#reWrap").classList.toggle("hidden", !typed);
    if (typed && (S.recruiters || []).length && $("#rsel").value === "other") $("#rn").focus();
  }
  function recruiter() {
    if (useList()) { const r = $("#rsel").value === "" ? null : S.recruiters[+$("#rsel").value]; return r || { name: "", email: "" }; }
    return { name: $("#rn").value.trim(), email: $("#re").value.trim() };
  }

  /* Recruiter password (private links): kept in this browser until the end of the day if "Remember" is ticked */
  function savedPw() {
    try { const o = JSON.parse(localStorage.getItem("tp_rpw") || "null"); if (o && o.exp > Date.now()) return o.v || ""; localStorage.removeItem("tp_rpw"); } catch (e) { }
    return "";
  }
  function rememberPw(v) {
    try {
      if (!v || !$("#rpwRemember").checked) { localStorage.removeItem("tp_rpw"); return; }
      const end = new Date(); end.setHours(23, 59, 59, 999);
      localStorage.setItem("tp_rpw", JSON.stringify({ v, exp: end.getTime() }));
    } catch (e) { }
  }
  let busy = false;
  async function generate() {
    if (busy) return;
    const r = recruiter();
    if (useList() && !r.name) return TP.toast("Pick your name from the Recruiter list");
    if (!r.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) return TP.toast("Enter the recruiter's name and work email");
    if ((S.recruiters || []).length) store.set("tp_rsel", $("#rsel").value);
    if (!useList()) { store.set("tp_rn", r.name); store.set("tp_re", r.email); }
    const sow = TP.findSow(sowId), d = new Date(), p2 = n => String(n).padStart(2, "0");
    const listed = (S.recruiters || []).some(x => x.email.toLowerCase() === r.email.toLowerCase());
    const rc = listed ? TP.recruiterCode(r) : "";
    const full = $("#cf").value.trim().replace(/\s+/g, " "), email = $("#ce").value.trim(), phone = $("#cp").value.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
    const parts = full ? full.split(" ") : [], first = parts[0] || "", last = parts.length > 1 ? parts[parts.length - 1] : "", middle = parts.length > 2 ? parts.slice(1, -1).join(" ") : "";
    if (TP.privateLinks()) return createPrivate(r, sow, { first, middle, last, email, phone: phone.length === 10 ? phone : "" });
    let qs = "?c=" + [sow.code || sow.id, rc, String(d.getFullYear()).slice(2) + p2(d.getMonth() + 1) + p2(d.getDate())].join(".");
    if (first) qs += "&n=" + encodeURIComponent(first);
    if (middle) qs += "&m=" + encodeURIComponent(middle);
    if (last) qs += "&l=" + encodeURIComponent(last);
    if (email) qs += "&e=" + encodeURIComponent(email);
    if (phone.length === 10) qs += "&p=" + phone;
    if (!listed) qs += "&rn=" + encodeURIComponent(r.name) + "&re=" + encodeURIComponent(r.email);
    const base = location.href.replace(/recruiter\.html.*$/, "").replace(/[?#].*$/, "");
    const url = base + qs;
    $("#link").value = url; $("#open").href = url;
    lastLink = { url, first, email, r, sow };
    const body = plainEmail();
    $("#emailBody").value = body;
    $("#expiryNote").textContent = (S.linkExpiryDays ? `This link expires in ${S.linkExpiryDays} days.` : "") + (listed ? "" : "  Links for someone not on the recruiter list are longer because the name and email ride along in the link. The email button hides it either way.");
    $("#outCard").classList.remove("hidden");
    $("#outCard").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  /* Private link: the "Create link" flow checks the password, saves the link in SharePoint and returns a random code */
  async function createPrivate(r, sow, cand) {
    const pw = $("#rpw").value;
    if (!pw) { $("#rpw").focus(); return TP.toast("Enter the recruiter password"); }
    const msa = TP.msaFor(sow);
    busy = true; const btn = $("#gen"), label = btn.textContent; btn.disabled = true; btn.textContent = "Creating link…";
    let res;
    try {
      res = await TP.callFlow(S.createLinkUrl, { password: pw, sowId: sow.id, type: sow.type, msaFile: msa.file, sowFile: sow.file,
        candidate: cand, recruiter: { name: r.name, email: r.email } }, 60000);
    } catch (e) { res = { ok: false, status: 0 }; }
    busy = false; btn.disabled = false; btn.textContent = label;
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) { rememberPw(""); $("#rpw").value = ""; $("#rpw").focus(); return TP.toast("Wrong recruiter password"); }
      return TP.toast("Couldn't create the link. Check your connection and try again.");
    }
    rememberPw(pw);
    const base = location.href.replace(/recruiter\.html.*$/, "").replace(/[?#].*$/, "");
    const url = base + "?t=" + encodeURIComponent(res.body.token || "");
    $("#link").value = url; $("#open").href = url;
    lastLink = { url, first: cand.first, email: cand.email, r, sow };
    $("#emailBody").value = plainEmail();
    const exp = res.body.expires ? new Date(res.body.expires) : null;
    $("#expiryNote").textContent = (exp && !isNaN(exp) ? `This link works until ${exp.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}` : "This link expires") + " and stops working once the candidate submits.";
    $("#outCard").classList.remove("hidden");
    $("#outCard").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  let lastLink = null;
  function needs() {
    const m = TP.msaFor(lastLink.sow).number, s = lastLink.sow.number;
    return ["Your Certificate of Insurance (COI). The portal shows exactly what it needs to include",
      `A few minutes to review and sign your agreements (${m} MSA and ${s} SOW)`, "Your SSN or EIN for the W-9 (the portal fills out the form for you)"];
  }
  function plainEmail() {
    const L = lastLink;
    return `Hi ${L.first || "there"},

Welcome to Triage Partners! Please complete your onboarding packet using the secure link below. It takes about 15 minutes and works on your phone.

${L.url}

You'll need:
${needs().map(n => " - " + n).join("\n")}

Reply here or call me if you have any questions.

Thanks,
${L.r.name}`;
  }
  function htmlEmail() {
    const L = lastLink, e = TP.esc;
    return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#222;line-height:1.5">
<p>Hi ${e(L.first || "there")},</p>
<p>Welcome to Triage Partners! Please complete your onboarding packet using the secure link below. It takes about 15 minutes and works on your phone.</p>
<table role="presentation" cellspacing="0" cellpadding="0" style="margin:18px 0"><tr><td style="background:#F32735;border-radius:6px">
<a href="${e(L.url)}" style="display:inline-block;padding:12px 26px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none">Start my onboarding &rarr;</a>
</td></tr></table>
<p style="margin-bottom:4px">You'll need:</p>
<ul style="margin-top:0">${needs().map(n => `<li>${e(n)}</li>`).join("")}</ul>
<p>Reply here or call me if you have any questions.</p>
<p>Thanks,<br>${e(L.r.name)}</p>
<p style="font-size:11px;color:#888">Button not working? <a href="${e(L.url)}" style="color:#888">Open your onboarding page here</a>.</p>
</div>`;
  }
  async function copyHtml(msg) {
    if (!lastLink) return;
    const html = htmlEmail(), text = plainEmail();
    msg = msg || "Email copied. Paste it into a new Outlook message";
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
    } catch (e) {
      const div = document.createElement("div"); div.contentEditable = "true"; div.innerHTML = html; div.style.position = "fixed"; div.style.left = "-9999px";
      document.body.appendChild(div); const rg = document.createRange(); rg.selectNodeContents(div); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg);
      document.execCommand("copy"); sel.removeAllRanges(); div.remove();
    }
    TP.toast(msg);
  }
  /* A mailto: link can only carry plain text, which is why the link used to show up raw.
     So: copy the button version first, then open a new email with just the To and Subject filled in. */
  async function emailCandidate() {
    if (!lastLink) return;
    await copyHtml("Email copied. Click in the message body and press Ctrl+V");
    const to = encodeURIComponent(lastLink.email || ""), subj = encodeURIComponent("Your Triage Partners onboarding link");
    location.href = `mailto:${to}?subject=${subj}`;
  }
  /* Prefill from a monday.com Formula column link:
     recruiter.html?w=1099&cu=Frontier&n=John Smith&e=john@x.com&p=8135551234&r=Vicki
     w = work type (only 1099 gets a link; W-2 and C2C show a "no link needed" note)
     cu = customer as written in monday (matched to a SOW's customer, label or code)
     n = full name, e = email, p = phone, r = recruiter name/code/email (optional) */
  function prefillFromUrl() {
    const q = new URLSearchParams(location.search);
    if (!q.get("w") && !q.get("cu")) return;
    const norm = x => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const w = norm(q.get("w"));
    if (w && !/1099/.test(w)) {
      $("#noLink").classList.remove("hidden");
      $("#noLink").innerHTML = `<span class="ico">&#9432;</span><div><b>No onboarding link needed.</b> ${esc(q.get("n") || "This tech")} is listed as <b>${esc(q.get("w"))}</b>. W-2 and C2C techs don't use the portal; Ops handles their credentials.</div>`;
      $("#typeRow").classList.add("hidden");
      return;
    }
    pickType("1099");
    const cu = norm(q.get("cu")), sows = TP.activeSows("1099");
    const exact = sows.find(s => norm(s.code) === cu || norm(s.customer) === cu || norm(s.label) === cu || norm(s.id) === cu);
    const prefix = cu ? sows.filter(s => norm(s.customer).startsWith(cu) || cu.startsWith(norm(s.customer)))
                            .sort((x, y) => norm(y.customer).length - norm(x.customer).length)[0] : null;
    const hit = exact || prefix;
    if (q.get("n")) $("#cf").value = q.get("n").trim();
    if (q.get("e")) $("#ce").value = q.get("e").trim();
    if (q.get("p")) $("#cp").value = q.get("p").trim();
    const r = norm(q.get("r"));
    if (r && (S.recruiters || []).length) {
      const i = S.recruiters.findIndex(x => norm(x.name) === r || norm(x.email) === r || norm(TP.recruiterCode(x)) === r || norm(x.name).startsWith(r) || r.startsWith(norm(x.name)));
      if (i >= 0) { $("#rsel").value = String(i); showOther(); }
    }
    if (!hit) { TP.toast(`Pick the customer: "${q.get("cu") || "(blank)"}" didn't match a SOW`); return; }
    pickSow(hit.id);
    const ready = recruiter().name && recruiter().email && (!TP.privateLinks() || $("#rpw").value);
    if (ready) generate(); else TP.toast(TP.privateLinks() ? "Check your name and enter the recruiter password, then click Create onboarding link" : "Pick your name, then click Create onboarding link");
  }
  function smsText() {
    const f = $("#cf").value.trim().split(/\s+/)[0];
    return `Hi${f ? " " + f : ""}, this is ${recruiter().name} with Triage Partners. Here's your secure onboarding link (about 15 min, works on your phone): ${$("#link").value}`;
  }
  function copy(text, msg) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => TP.toast(msg)).catch(() => {
      const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); TP.toast(msg);
    });
  }
  document.addEventListener("DOMContentLoaded", init);
})();
