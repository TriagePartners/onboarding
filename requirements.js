/* =====================================================================
   REQUIREMENTS TEXT  —  checklists and wording shown to candidates.
   Edit freely; the portal reads everything from here.
   ===================================================================== */

window.TP_REQUIREMENTS = {

  /* ---------------- Certificate of Insurance ---------------- */
  coi: {
    "1099": {
      example:    "coi-1099.jpg",
      examplePdf: "COI-Example-1099.pdf",
      intro: "As an individual 1099 contractor you need three policies: General Liability, Auto and Workers' Comp. They can be on one COI or come from different insurers. For auto, your declarations page works too. If your state issued you a workers' comp exemption certificate, you can upload that instead of a WC policy.",
      checklist: [
        "<b>Insured</b> name &amp; address match your W-9 and contract (your LLC name if you have one)",
        "<b>General Liability:</b> $1,000,000 each occurrence / $2,000,000 general aggregate",
        "<b>Auto Liability:</b> $100,000 / $300,000 bodily injury and $50,000 property damage (on the COI <i>or</i> your auto declarations page)",
        "<b>Workers' Comp / Employer's Liability:</b> $1,000,000 each accident / disease-each employee / disease-policy limit <i>or</i> your state's WC exemption certificate",
        "<b>Certificate Holder:</b> Triage Partners, LLC, 205 S. Hoover Blvd., Suite 305, Tampa, FL 33609",
        "Policies are current (not expired)"
      ],
      autoDecPage: true      // Auto upload spot also accepts the auto declarations page
    },
    "C2C": {
      example:    "coi-c2c.jpg",
      examplePdf: "COI-Example-C2C.pdf",
      intro: "Subcontractor companies need all five policies below, with Triage Partners, LLC and its Affiliates named as Additional Insured on the GL, Auto and Umbrella/Excess policies. They can be on one COI or come from different insurers.",
      checklist: [
        "<b>Insured</b> is your company's legal name &amp; address, matching your MSA and W-9",
        "<b>General Liability:</b> $2,000,000 per occurrence — Triage &amp; Affiliates as Additional Insured",
        "<b>Auto Liability:</b> $2,000,000 combined single limit, covering owned, hired &amp; non-owned autos — Additional Insured",
        "<b>Umbrella / Excess:</b> $5,000,000, follow form over GL, Auto and WC/EL — Additional Insured",
        "<b>Workers' Comp</b> statutory + <b>Employer's Liability</b> $1,000,000 / $1,000,000 / $1,000,000",
        "<b>Professional Liability (E&amp;O):</b> $1,000,000 each claim / $2,000,000 aggregate; retro date no later than the MSA effective date",
        "<b>Drop, plow or bore work only:</b> Contractor's <b>Pollution Liability</b> $1,000,000 each loss / $1,000,000 aggregate (check your SOW)",
        "Additional Insured coverage is <b>primary &amp; non-contributory</b>; all insurers rated <b>A- or better</b> by A.M. Best",
        "<b>30 days'</b> prior written notice of cancellation or material change",
        "<b>Certificate Holder:</b> Triage Partners, LLC, 205 S. Hoover Blvd., Suite 305, Tampa, FL 33609"
      ],
      autoDecPage: false
    }
  },

  /* ---------------- Badge photo ---------------- */
  photo: [
    { title: "Current photo",       text: "Taken this year and never used for a badge before. Recycled photos will not be accepted." },
    { title: "Straight on",         text: "Face the camera directly. No profile or angled shots." },
    { title: "Shoulders up",        text: "A headshot from the shoulders up. No full-body shots — the farther away, the worse it looks zoomed in." },
    { title: "No hats or sunglasses", text: "Remove hats, caps, hoods and sunglasses." },
    { title: "Solid background",    text: "Stand in front of a plain, solid wall — white is best." }
  ],

  /* ---------------- Driver's license ---------------- */
  license: [
    "Lay the license flat on a dark, non-shiny surface",
    "All four corners visible — don't crop the edges",
    "No glare or flash reflection over the text or photo",
    "Text must be sharp and readable when zoomed in",
    "License must be current (not expired)"
  ],

  /* ---------------- Basic info dropdowns ---------------- */
  phoneMakes: ["iPhone", "Samsung", "Google Pixel", "Motorola", "Other Android", "Other"],
  carriers:   ["Verizon", "AT&T", "T-Mobile", "US Cellular", "Cricket", "Metro by T-Mobile", "Boost Mobile", "Visible", "Straight Talk", "Other"]
};
