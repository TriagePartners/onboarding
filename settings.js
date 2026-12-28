/* =====================================================================
   PORTAL SETTINGS  —  the only file you need to touch for setup.
   ===================================================================== */

window.TP_SETTINGS = {

  /* ---- Secure submission (Power Automate Premium) -------------------
     Paste the flow's "HTTP URL" here (from the trigger "When an HTTP
     request is received"). When this is filled in, the portal sends the
     whole packet (details + documents) straight to the flow over HTTPS
     and Web3Forms is NOT used at all. Leave "" to fall back to Web3Forms. */
  flowUrl: "https://defaulta9ee694286dc4c81908305b5bce088.bb.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/13/workflows/7c06f42d874d4a0a890fe96537923d06/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=4yWk0B7lTcTrRgR0ZE7gejk20xyIWzUM0JjdgCZnQWE",
  flowMaxPayloadMB: 20,       // total size limit for the documents in secure mode

  /* ---- Private links (contracts kept in SharePoint, not on GitHub) --
     createLinkUrl = HTTP URL of the "Onboarding - Create link" flow
     openLinkUrl   = HTTP URL of the "Onboarding - Open link" flow
     When both are filled in, recruiters need the recruiter password to
     make a link, links look like ?t=<random code>, they expire on the
     server, and the contract PDFs are never public.                    */
  createLinkUrl: "https://defaulta9ee694286dc4c81908305b5bce088.bb.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/12/workflows/59fef189417d4e7fbe0ff13a1c0e9916/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=ip47q7GavBKVFQ0WlUk9ngMUFmC_Vel6dB6AoqBuIng",
  openLinkUrl:   "https://defaulta9ee694286dc4c81908305b5bce088.bb.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/18/workflows/e91ea5babed34936874841522fe3f185/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=naa_mUL7gMhtku53iKo0nlWdzhTwQKYteLVuLxEh2xY",

  /* ---- Web3Forms (fallback only) ------------------------------------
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
  plan: "free",               // keep "free": documents never go to Web3Forms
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
  linkExpiryDays: 15,          // shown to recruiters; with private links the flow enforces it (set the same number there)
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
