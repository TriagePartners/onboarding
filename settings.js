/* =====================================================================
   PORTAL SETTINGS  —  the only file you need to touch for setup.
   ===================================================================== */

window.TP_SETTINGS = {

  /* ---- Web3Forms ----------------------------------------------------
     Paste the Access Key from web3forms.com (sent to the inbox you
     register). File attachments need the Web3Forms PRO plan.
     While this is left as "YOUR_WEB3FORMS_ACCESS_KEY", the portal runs
     in DEMO MODE: nothing is sent, and you can download the files it
     would have sent so you can check them.                              */
  web3formsKey: "72448483-ccd9-42a4-b526-bf5ed3a25a49",

  /* "free" = Web3Forms FREE plan (demo): form details are emailed, the
              documents are prepared on the device but NOT sent.
     "pro"  = Web3Forms PRO plan: everything is emailed, including all
              documents (license, W-9, COI, signed MSA/SOW, badge photo). */
  plan: "free",
  demoMode: false,            // true = never send anything, even if a key is set

  /* Subject line prefix. The Power Automate flow looks for this text,
     so if you change it, change the flow's subject filter too.         */
  emailSubjectPrefix: "TP Onboarding Submission",

  /* "separate" = each document is its own email attachment (default).
     "zip"      = everything bundled into one .zip attachment (use this
                  if Web3Forms only delivers one attachment per email). */
  attachmentMode: "separate",

  /* Pro only. Web3Forms' upload limit is about 5 MB per submission. The portal
     shrinks photos to stay under this number.                          */
  maxPayloadMB: 4.6,

  /* ---- Company / contact ------------------------------------------ */
  companyName:   "Triage Partners, LLC",
  portalTitle:   "Contractor Onboarding",
  logo:          "https://triage-partners.com/wp-content/uploads/2021/12/TriagePartners_Wht@4x-8.png",  // white logo for the black header
  supportEmail:  "onboarding@triage-partners.com",   // shown to candidates
  supportPhone:  "",                                  // optional, e.g. "(813) 555-0100"

  /* ---- Rules -------------------------------------------------------- */
  linkExpiryDays: 30,          // links older than this show an "expired" message (0 = never)
  coiAllowLater:  false,       // true = candidate may submit without a COI ("agent will send it")
  minimumAge:     18,

  /* Recruiter page: list of recruiters for the dropdown (optional).
     Leave empty [] to let recruiters type their own name/email.        */
  recruiters: [
    { name: "Vicki",    email: "VVarallo@triage-partners.com", code: "VV" },
    { name: "Rachel",   email: "rverhagen@triage-partners.com", code: "RV" },
    { name: "Justin",   email: "jaustin@triage-partners.com",   code: "JA" },
    { name: "Valencia", email: "vstetler@triage-partners.com",  code: "VS" },
    { name: "Tom", email: "tgrimm@triage-partners.com",  code: "TG" },
  ]
};
