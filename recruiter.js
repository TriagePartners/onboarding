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
  }

  function pickType(t) {
    type = t; sowId = null;
    $$("#typeRow .choice").forEach(b => b.classList.toggle("on", b.dataset.type === t));
    const sows = TP.activeSows(t);
    $("#sowGrid").innerHTML = sows.map(s => `<button type="button" class="sow-opt" data-id="${s.id}"><b>${esc(s.label)}</b><span>SOW ${esc(s.number)}${s.sowNo ? " &middot; " + esc(s.sowNo) : ""}</span></button>`).join("") || '<p class="muted">No active SOWs for this type. Add one in config/contracts.js.</p>';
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
    const inv = { v: 1, s: sowId, f: $("#cf").value.trim(), l: $("#cl").value.trim(), e: $("#ce").value.trim(), r: r.name, re: r.email, d: new Date().toISOString().slice(0, 10) };
    Object.keys(inv).forEach(k => { if (inv[k] === "") delete inv[k]; });
    const base = location.href.replace(/recruiter\.html.*$/, "").replace(/[?#].*$/, "");
    const url = base + "?i=" + TP.encodeInvite(inv);
    $("#link").value = url; $("#open").href = url;
    const first = inv.f || "there", sow = TP.findSow(sowId);
    const body = `Hi ${first},

Welcome to Triage Partners! Please complete your onboarding packet using the secure link below. It takes about 15 minutes and works on your phone.

${url}

You'll need:
 - Your driver's license (front and back)
 - A completed, signed IRS Form W-9
 - Your Certificate of Insurance (COI) - the portal shows exactly what it needs to include
 - A few minutes to review and sign your agreements (${TP.msaFor(sow).number} MSA and ${sow.number} SOW)
 - A current badge photo (you can take it in the portal)

Reply here or call me if you have any questions.

Thanks,
${r.name}`;
    $("#emailBody").value = body;
    $("#mailto").href = `mailto:${encodeURIComponent(inv.e || "")}?subject=${encodeURIComponent("Your Triage Partners onboarding link")}&body=${encodeURIComponent(body)}`;
    $("#expiryNote").textContent = S.linkExpiryDays ? `This link expires in ${S.linkExpiryDays} days.` : "";
    $("#outCard").classList.remove("hidden");
    $("#outCard").scrollIntoView({ behavior: "smooth", block: "start" });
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
