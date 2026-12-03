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
    $("#gen").addEventListener("click", generate);
    $("#copy").addEventListener("click", () => copy($("#link").value, "Link copied"));
    $("#copyText").addEventListener("click", () => copy(smsText(), "Text message copied"));
    $("#copyEmail").addEventListener("click", () => copyHtml());
    $("#emailCand").addEventListener("click", emailCandidate);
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
    const doc = (d, label) => `<a href="${esc(d.file)}" target="_blank" rel="noopener"><span class="pdf">PDF</span><span><b>${label}</b><br><span class="small muted">${esc(d.number)} &middot; ${esc(d.file.split("/").pop())}</span></span></a>`;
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

  function generate() {
    const r = recruiter();
    if (useList() && !r.name) return TP.toast("Pick your name from the Recruiter list");
    if (!r.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) return TP.toast("Enter the recruiter's name and work email");
    if ((S.recruiters || []).length) store.set("tp_rsel", $("#rsel").value);
    if (!useList()) { store.set("tp_rn", r.name); store.set("tp_re", r.email); }
    const sow = TP.findSow(sowId), d = new Date(), p2 = n => String(n).padStart(2, "0");
    const listed = (S.recruiters || []).some(x => x.email.toLowerCase() === r.email.toLowerCase());
    const rc = listed ? TP.recruiterCode(r) : "";
    const first = $("#cf").value.trim(), email = $("#ce").value.trim();
    let qs = "?c=" + [sow.code || sow.id, rc, String(d.getFullYear()).slice(2) + p2(d.getMonth() + 1) + p2(d.getDate())].join(".");
    if (first) qs += "&n=" + encodeURIComponent(first);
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
  function smsText() {
    const f = $("#cf").value.trim();
    return `Hi${f ? " " + f : ""}, this is ${recruiter().name} with Triage Partners. Here's your secure onboarding link (about 15 min, works on your phone): ${$("#link").value}`;
  }
  function copy(text, msg) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => TP.toast(msg)).catch(() => {
      const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); TP.toast(msg);
    });
  }
  document.addEventListener("DOMContentLoaded", init);
})();
