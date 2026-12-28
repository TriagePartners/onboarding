/* =====================================================================
   CONTRACT LIBRARY  —  edit this file when an MSA or SOW changes.
   =====================================================================

   HOW TO UPDATE A CONTRACT
   1. In Word, open the new version and choose File > Save As > PDF.
   2. Upload the PDF to SharePoint: 1099Contractors site > Documents >
      Portal Contracts. (Contracts are NOT stored on GitHub, so pay
      rates stay private.)
   3. If the file name changed, change the "file" (and "number") below
      to match and commit. New links use the new version.

   HOW TO ADD A NEW CUSTOMER SOW
   Copy one of the SOW blocks below, give it a unique "id" and a short
   unique "code" (used in the candidate link, e.g. ?c=F.CL.261203), and set
   type, customer, label, file and number. Never reuse or change a code
   once links with it have been sent.

   HOW TO RETIRE A SOW
   Set  active: false  — it disappears from the recruiter page.

   The portal finds EVERY "SUBCONTRACTOR Signature" block in each PDF and
   places the candidate's signature, name/title and date in each one.
   It also fills the blanks it can: subcontractor name, effective and
   expiration dates, Client/Subcontractor Contact, the "[Subcontractor
   Legal Name]" line in each signature block, Appendix C Part 1 (name,
   address, contact, never banking) and the Appendix E header
   (Agreement No., SOW reference, contract start date). It also adds a
   signature-record page at the end of every signed document.
   ===================================================================== */

window.TP_CONTRACTS = {

  /* Triage's contact person, printed in "Client Contact" on every SOW.
     Change the name here and every SOW picks it up. */
  clientContact: "Jesse Goffar",

  /* Every "SUBCONTRACTOR Signature" block in a document gets signed, named and dated.
     To leave a block unsigned, add a phrase from that page here,
     e.g. ["ACH DIRECT DEPOSIT"] to skip the ACH authorization in Appendix C. */
    skipSignatureOnPagesContaining: [],   // sign every block, including the ACH page

  /* One MSA per worker type ("C2C" = Subcon). */
  msa: {
    "1099": {
      title:  "Master Services Agreement (1099)",
      number: "M102.3",
      file:   "M102.3_Triage_1099_MSA.pdf"
    },
    "C2C": {
      title:  "Master Services Agreement (Subcontractor)",
      number: "M103.3",
      file:   "M103.3_Triage_Subcon_MSA.pdf"
    }
  },

  /* One SOW per worker type + customer + job type.
     Optional:  msa: "<key>"  to pair a SOW with a different MSA than the default for its type. */
  sow: [
    /* ---------- 1099 ---------- */
    { id: "frontier-1099", code: "F",     type: "1099", customer: "Frontier",             label: "Frontier — Installation & Repair",
      number: "S202-FTR-IR.1",  sowNo: "IR-12", file: "S202-FTR-IR.1_Triage_1099_SOW.pdf",  active: true },
    { id: "frontier-drops-1099", code: "FD", type: "1099", customer: "Frontier Drops",     label: "Frontier — Winter Temporary Drops",
      number: "S202-FTR-DRP.1", sowNo: "SWC-2", file: "S202-FTR-DRP.1_Triage_1099_SOW.pdf", active: true },
    { id: "breezeline-1099", code: "B",   type: "1099", customer: "Breezeline",           label: "Breezeline — Installation & Repair",
      number: "S202-BRZ-IR.1",  sowNo: "IR-14", file: "S202-BRZ-IR.1_Triage_1099_SOW.pdf",  active: true },
    { id: "lumos-1099", code: "L",        type: "1099", customer: "Lumos",                label: "Lumos — Installation & Repair",
      number: "S202-LUM-IR.1",  sowNo: "IR-15", file: "S202-LUM-IR.1_Triage_1099_SOW.pdf",  active: true },
    { id: "tds-1099", code: "T",          type: "1099", customer: "TDS",                  label: "TDS — Installation & Repair",
      number: "S202-TDS-IR.1",  sowNo: "IR-17", file: "S202-TDS-IR.1_Triage_1099_SOW.pdf",  active: true },
    { id: "brightspeed-1099", code: "BS", type: "1099", customer: "Brightspeed",          label: "Brightspeed — Installation & Repair",
      number: "S202-BSP-IR.1",  sowNo: "IR-19", file: "S202-BSP-IR.1_Triage_1099_SOW.pdf",  active: true },
    { id: "apb-1099", code: "APB",        type: "1099", customer: "All Points Broadband", label: "All Points Broadband — Fiber Installation",
      number: "S202-APB-IR.1",  sowNo: "IR-22", file: "S202-APB-IR.1_Triage_1099_SOW.pdf",  active: true },

    /* ---------- C2C (Subcon) ---------- */
    { id: "frontier-c2c", code: "FC",       type: "C2C", customer: "Frontier",             label: "Frontier — Installation & Repair",
      number: "S203-FTR-IR.1",  sowNo: "IR-11", file: "S203-FTR-IR.1_Triage_Subcon_SOW.pdf",  active: true },
    { id: "frontier-mdu-c2c", code: "MDU",  type: "C2C", customer: "Frontier MDU",         label: "Frontier — MDU",
      number: "S203-FTR-MDU.1", sowNo: "MDU-1", file: "S203-FTR-MDU.1_Triage_Subcon_SOW.pdf", active: true },
    { id: "frontier-drops-c2c", code: "SWC", type: "C2C", customer: "Frontier Drops",      label: "Frontier — Buried Drops",
      number: "S203-FTR-DRP.1", sowNo: "SWC-1", file: "S203-FTR-DRP.1_Triage_Subcon_SOW.pdf", active: true },
    { id: "breezeline-c2c", code: "BC",     type: "C2C", customer: "Breezeline",           label: "Breezeline — Installation & Repair",
      number: "S203-BRZ-IR.1",  sowNo: "IR-13", file: "S203-BRZ-IR.1_Triage_Subcon_SOW.pdf",  active: true },
    { id: "lumos-c2c", code: "LC",          type: "C2C", customer: "Lumos",                label: "Lumos — Installation & Repair",
      number: "S203-LUM-IR.1",  sowNo: "IR-16", file: "S203-LUM-IR.1_Triage_Subcon_SOW.pdf",  active: true },
    { id: "tds-c2c", code: "TC",            type: "C2C", customer: "TDS",                  label: "TDS — Installation & Repair",
      number: "S203-TDS-IR.1",  sowNo: "IR-18", file: "S203-TDS-IR.1_Triage_Subcon_SOW.pdf",  active: true },
    { id: "brightspeed-c2c", code: "BSC",   type: "C2C", customer: "Brightspeed",          label: "Brightspeed — Installation & Repair",
      number: "S203-BSP-IR.1",  sowNo: "IR-20", file: "S203-BSP-IR.1_Triage_Subcon_SOW.pdf",  active: true },
    { id: "apb-c2c", code: "APBC",          type: "C2C", customer: "All Points Broadband", label: "All Points Broadband — Fiber Installation & Drops",
      number: "S203-APB-IR.1",  sowNo: "IR-21", file: "S203-APB-IR.1_Triage_Subcon_SOW.pdf",  active: true }
  ]
};
