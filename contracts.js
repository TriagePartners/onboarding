/* =====================================================================
   CONTRACT LIBRARY  —  edit this file when an MSA or SOW changes.
   =====================================================================

   HOW TO UPDATE A CONTRACT
   1. In Word, open the new version and choose File > Save As > PDF.
   2. Upload the PDF to the GitHub repo (Add file > Upload files).
   3. Change the "file" (and "number") below to match the new PDF.
   4. Commit. The site updates in ~1 minute. Links recruiters already
      sent will pick up the new version automatically.

   HOW TO ADD A NEW CUSTOMER SOW
   Copy one of the SOW blocks below, give it a unique "id" and a short
   unique "code" (used in the candidate link, e.g. ?c=F.CL.261203), and set
   type, customer, label, file and number. Never reuse or change a code
   once links with it have been sent.

   HOW TO RETIRE A SOW
   Set  active: false  — it disappears from the recruiter page.

   The portal finds EVERY "SUBCONTRACTOR Signature" block in each PDF and
   places the candidate's signature, name/title and date in each one.
   It also fills Appendix C Part 1 (name, address, contact) but never banking. It also
   adds a signature-record page at the end of every signed document.
   ===================================================================== */

window.TP_CONTRACTS = {

  /* Every "SUBCONTRACTOR Signature" block in a document gets signed, named and dated.
     To leave a block unsigned, add a phrase from that page here,
     e.g. ["ACH DIRECT DEPOSIT"] to skip the ACH authorization in Appendix C. */
  skipSignatureOnPagesContaining: ["ACH DIRECT DEPOSIT", "ACH credit entries"],   // AP collects the ACH form separately

  /* One MSA per worker type. */
  msa: {
    "1099": {
      title:  "Subcontractor Management Services Agreement (1099)",
      number: "M-102.2",
      file:   "M102.2_Triage_1099_MSA.pdf"
    },
    "C2C": {
      title:  "Subcontractor Management Services Agreement (C2C)",
      number: "M-103.2",
      file:   "M103.2_Triage_C2C_MSA.pdf"
    }
    /* Example of an extra MSA version that a specific SOW can point to:
    ,"C2C-M104": {
      title:  "Subcontractor Management Services Agreement (C2C)",
      number: "M104",
      file:   "M104_Triage_C2C_MSA.pdf"
    }
    */
  },

  /* One SOW per worker type + customer.
     Optional:  msa: "C2C-M104"  to pair a SOW with a different MSA than the default for its type. */
  sow: [
    /* ---------- 1099 ---------- */
    { id: "frontier-1099", code: "F",    type: "1099", customer: "Frontier",    label: "Frontier — Installation & Repair",
      number: "S-202.1", sowNo: "IR-12",   file: "S202.1_Frontier_1099_SOW.pdf",    active: true },
    { id: "breezeline-1099", code: "B",  type: "1099", customer: "Breezeline",  label: "Breezeline — Installation & Repair",
      number: "S-202.2", sowNo: "IR-14",   file: "S202.2_Breezeline_1099_SOW.pdf",  active: true },
    { id: "lumos-1099", code: "L",       type: "1099", customer: "Lumos",       label: "Lumos — Installation & Repair",
      number: "S-202.3", sowNo: "IR-15",   file: "S202.3_Lumos_1099_SOW.pdf",       active: true },
    { id: "tds-1099", code: "T",         type: "1099", customer: "TDS",         label: "TDS — Installation & Repair",
      number: "S-202.4", sowNo: "IR-17",   file: "S202.4_TDS_1099_SOW.pdf",         active: true },
    { id: "brightspeed-1099", code: "BS", type: "1099", customer: "Brightspeed", label: "Brightspeed — Installation & Repair",
      number: "S-202.5", sowNo: "IR-19",   file: "S202.5_Brightspeed_1099_SOW.pdf", active: true },

    /* ---------- C2C ---------- */
    { id: "frontier-c2c", code: "FC",       type: "C2C", customer: "Frontier",     label: "Frontier — Installation & Repair",
      number: "S203.1", sowNo: "C2CIR-11", file: "S203.1_Frontier_C2C_SOW.pdf",       active: true },
    { id: "breezeline-c2c", code: "BC",     type: "C2C", customer: "Breezeline",   label: "Breezeline — Installation & Repair",
      number: "S203.2", sowNo: "IR-13",    file: "S203.2_Breezeline_C2C_SOW.pdf",     active: true },
    { id: "lumos-c2c", code: "LC",          type: "C2C", customer: "Lumos",        label: "Lumos — Installation & Repair",
      number: "S203.3", sowNo: "IR-16",    file: "S203.3_Lumos_C2C_SOW.pdf",          active: true },
    { id: "tds-c2c", code: "TC",            type: "C2C", customer: "TDS",          label: "TDS — Installation & Repair",
      number: "S203.4", sowNo: "IR-18",    file: "S203.4_TDS_C2C_SOW.pdf",            active: true },
    { id: "brightspeed-c2c", code: "BSC",    type: "C2C", customer: "Brightspeed",  label: "Brightspeed — Installation & Repair",
      number: "S203.5", sowNo: "IR-20",    file: "S203.5_Brightspeed_C2C_SOW.pdf",    active: true },
    { id: "frontier-mdu-c2c", code: "MDU",   type: "C2C", customer: "Frontier MDU", label: "Frontier — MDU",
      number: "S203.6", sowNo: "MDU-1",    file: "S203.6_Frontier_MDU_C2C_SOW.pdf",   active: true },
    { id: "frontier-drops-c2c", code: "SWC", type: "C2C", customer: "Frontier Drops (SWC)", label: "Frontier — Buried Drops (SWC-1)",
      number: "S203.9", sowNo: "SWC-1",    file: "S203.9_Frontier_Drops_C2C_SOW_SWC-1.pdf", active: true
      /* NOTE: this SOW's cover page says Agreement No. M104. Once the M104 MSA PDF is uploaded,
         add the "C2C-M104" MSA above and put  msa: "C2C-M104"  on this line. */ }
  ]
};
