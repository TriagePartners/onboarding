/* Shared helpers for the candidate portal and the recruiter page. */
(function () {
  const S = window.TP_SETTINGS || {};
  const C = window.TP_CONTRACTS || { msa: {}, sow: [] };

  function b64urlEncode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = ""; bytes.forEach(b => bin += String.fromCharCode(b));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlDecode(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const bin = atob(s);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  const TP = {
    settings: S,
    contracts: C,

    /* Invite links carry: worker type, SOW id, candidate name/email, recruiter, created date.
       They are not secret — they only decide which documents the candidate sees. */
    encodeInvite(o) { return b64urlEncode(JSON.stringify(o)); },
    decodeInvite(s) { try { return JSON.parse(b64urlDecode(s)); } catch (e) { return null; } },

    findSow(id) { return (C.sow || []).find(x => x.id === id) || null; },
    msaFor(sow) {
      if (!sow) return null;
      const key = sow.msa || sow.type;
      return C.msa[key] || null;
    },
    activeSows(type) { return (C.sow || []).filter(x => x.type === type && x.active !== false); },
    typeLabel(t) { return t === "C2C" ? "Company-to-Company (C2C)" : "1099 Independent Contractor"; },
    /* "preview" = not connected (nothing sent) · "free" = details only · "pro" = details + documents */
    mode() {
      if (S.demoMode || !S.web3formsKey || /YOUR_WEB3FORMS/i.test(S.web3formsKey)) return "preview";
      return String(S.plan || "free").toLowerCase() === "pro" ? "pro" : "free";
    },
    isDemo() { return TP.mode() === "preview"; },
    b64(str) { const bytes = new TextEncoder().encode(str); let bin = ""; bytes.forEach(b => bin += String.fromCharCode(b)); return btoa(bin); },

    esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); },
    fmtBytes(n) { if (n < 1024) return n + " B"; if (n < 1048576) return (n / 1024).toFixed(0) + " KB"; return (n / 1048576).toFixed(2) + " MB"; },
    toast(msg) {
      const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
      document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
    },
    slug(s) { return String(s || "").normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_").slice(0, 40); }
  };
  window.TP = TP;
})();
