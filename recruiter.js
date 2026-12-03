/* Recruiter link builder: pick 1099/C2C + customer -> get a link that shows only the right MSA + SOW. */
(function () {
  "use strict";
  const S = TP.settings, $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s)), esc = TP.esc;
  let type = null, sowId = null;
  const store = { get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };

  function init() {
    if (S.logo) $("#logo").src = S.logo;
    $$("#typeRow .choice").forEach(b => b.addEventListener("click", () => pickType(b.dataset.type)));
    if ((S.recruiters || []).length) {
      $("#rnWrap").classList.add("hidden"); $("#reWrap").classList.add("hidden"); $("#rselWrap").classList.remove("hidden");
      $("#rsel").innerHTML = '<option value="">Select your name…</option>' + S.recruiters.map((r, i) => `<option value="${i}">${esc(r.name)}</option>`).join("");
      $("#rsel").value = store.get("tp_rsel");
    } else { $("#rn").value = store.get("tp_rn"); $("#re").value = store.get("tp_re"); }
    $("#gen").addEventListener("click", generate);
    $("#copy").addEventListener("click", () => copy($("#link").value, "Link copied"));
    $("#copyText").addEventListener("click", () => copy(smsText(), "Text message copied"));
    $("#copyEmail").addEventListener("click", copyHtml);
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

  function recruiter() {
    if ((S.recruiters || []).length) { const r = S.recruiters[+$("#rsel").value]; return r || { name: "", email: "" }; }
    return { name: $("#rn").value.trim(), email: $("#re").value.trim() };
  }

  function generate() {
    const r = recruiter();
    if (!r.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) return TP.toast("Enter your name and work email");
    if ((S.recruiters || []).length) store.set("tp_rsel", $("#rsel").value); else { store.set("tp_rn", r.name); store.set("tp_re", r.email); }
    const sow = TP.findSow(sowId), d = new Date(), p2 = n => String(n).padStart(2, "0");
    const listed = (S.recruiters || []).some(x => x.email === r.email);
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
    $("#mailto").href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Your Triage Partners onboarding link")}&body=${encodeURIComponent(body)}`;
    $("#expiryNote").textContent = (S.linkExpiryDays ? `This link expires in ${S.linkExpiryDays} days.` : "") + (listed ? "" : "  Tip: add your name to the recruiters list in settings.js to make links even shorter.");
    $("#outCard").classList.remove("hidden");
    $("#outCard").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  let lastLink = null;
  function needs() {
    const m = TP.msaFor(lastLink.sow).number, s = lastLink.sow.number;
    return ["Your driver's license (front and back)", "Your Certificate of Insurance (COI). The portal shows exactly what it needs to include",
      `A few minutes to review and sign your agreements (${m} MSA and ${s} SOW)`, "Your SSN or EIN for the W-9 (the portal fills out the form for you)",
      "A current badge photo (you can take it in the portal)"];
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
<p style="font-size:11px;color:#888">Button not working? Copy this link into your browser: ${e(L.url)}</p>
</div>`;
  }
  async function copyHtml() {
    if (!lastLink) return;
    const html = htmlEmail(), text = plainEmail();
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
      TP.toast("Email copied. Paste it into a new Outlook message");
    } catch (e) {
      const div = document.createElement("div"); div.contentEditable = "true"; div.innerHTML = html; div.style.position = "fixed"; div.style.left = "-9999px";
      document.body.appendChild(div); const rg = document.createRange(); rg.selectNodeContents(div); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg);
      document.execCommand("copy"); sel.removeAllRanges(); div.remove(); TP.toast("Email copied. Paste it into a new Outlook message");
    }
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
