/* =====================================================================
   CONTRACT LIBRARY  —  edit this file when an MSA or SOW changes.
   =====================================================================

   HOW TO UPDATE A CONTRACT
   1. In Word, open the new version and choose File > Save As > PDF.
   2. Upload the PDF into the /contracts folder of the GitHub repo.
   3. Change the "file" (and "number") below to match the new PDF.
   4. Commit. The site updates in ~1 minute. Links recruiters already
      sent will pick up the new version automatically.

   HOW TO ADD A NEW CUSTOMER SOW
   Copy one of the SOW blocks below, give it a unique "id", and set
   type, customer, label, file and number.

   HOW TO RETIRE A SOW
   Set  active: false  — it disappears from the recruiter page.

   The portal finds the "SUBCONTRACTOR Signature" line in each PDF and
   places the candidate's signature, name/title and date there. It also
   adds a signature-record page at the end of every signed document.
   ===================================================================== */

window.TP_CONTRACTS = {

  /* One MSA per worker type. */
  msa: {
    "1099": {
      title:  "Subcontractor Management Services Agreement (1099)",
      number: "M-102.2",
      file:   "contracts/M102.2_Triage_1099_MSA.pdf"
    },
    "C2C": {
      title:  "Subcontractor Management Services Agreement (C2C)",
      number: "M-103.2",
      file:   "contracts/M103.2_Triage_C2C_MSA.pdf"
    }
    /* Example of an extra MSA version that a specific SOW can point to:
    ,"C2C-M104": {
      title:  "Subcontractor Management Services Agreement (C2C)",
      number: "M104",
      file:   "contracts/M104_Triage_C2C_MSA.pdf"
    }
    */
  },

  /* One SOW per worker type + customer.
     Optional:  msa: "C2C-M104"  to pair a SOW with a different MSA than the default for its type. */
  sow: [
    /* ---------- 1099 ---------- */
    { id: "frontier-1099",    type: "1099", customer: "Frontier",    label: "Frontier — Installation & Repair",
      number: "S-202.1", sowNo: "IR-12",   file: "contracts/S202.1_Frontier_1099_SOW.pdf",    active: true },
    { id: "breezeline-1099",  type: "1099", customer: "Breezeline",  label: "Breezeline — Installation & Repair",
      number: "S-202.2", sowNo: "IR-14",   file: "contracts/S202.2_Breezeline_1099_SOW.pdf",  active: true },
    { id: "lumos-1099",       type: "1099", customer: "Lumos",       label: "Lumos — Installation & Repair",
      number: "S-202.3", sowNo: "IR-15",   file: "contracts/S202.3_Lumos_1099_SOW.pdf",       active: true },
    { id: "tds-1099",         type: "1099", customer: "TDS",         label: "TDS — Installation & Repair",
      number: "S-202.4", sowNo: "IR-17",   file: "contracts/S202.4_TDS_1099_SOW.pdf",         active: true },
    { id: "brightspeed-1099", type: "1099", customer: "Brightspeed", label: "Brightspeed — Installation & Repair",
      number: "S-202.5", sowNo: "IR-19",   file: "contracts/S202.5_Brightspeed_1099_SOW.pdf", active: true },

    /* ---------- C2C ---------- */
    { id: "frontier-c2c",       type: "C2C", customer: "Frontier",     label: "Frontier — Installation & Repair",
      number: "S203.1", sowNo: "C2CIR-11", file: "contracts/S203.1_Frontier_C2C_SOW.pdf",       active: true },
    { id: "breezeline-c2c",     type: "C2C", customer: "Breezeline",   label: "Breezeline — Installation & Repair",
      number: "S203.2", sowNo: "IR-13",    file: "contracts/S203.2_Breezeline_C2C_SOW.pdf",     active: true },
    { id: "lumos-c2c",          type: "C2C", customer: "Lumos",        label: "Lumos — Installation & Repair",
      number: "S203.3", sowNo: "IR-16",    file: "contracts/S203.3_Lumos_C2C_SOW.pdf",          active: true },
    { id: "tds-c2c",            type: "C2C", customer: "TDS",          label: "TDS — Installation & Repair",
      number: "S203.4", sowNo: "IR-18",    file: "contracts/S203.4_TDS_C2C_SOW.pdf",            active: true },
    { id: "brightspeed-c2c",    type: "C2C", customer: "Brightspeed",  label: "Brightspeed — Installation & Repair",
      number: "S203.5", sowNo: "IR-20",    file: "contracts/S203.5_Brightspeed_C2C_SOW.pdf",    active: true },
    { id: "frontier-mdu-c2c",   type: "C2C", customer: "Frontier MDU", label: "Frontier — MDU",
      number: "S203.6", sowNo: "MDU-1",    file: "contracts/S203.6_Frontier_MDU_C2C_SOW.pdf",   active: true },
    { id: "frontier-drops-c2c", type: "C2C", customer: "Frontier Drops (SWC)", label: "Frontier — Buried Drops (SWC-1)",
      number: "S203.9", sowNo: "SWC-1",    file: "contracts/S203.9_Frontier_Drops_C2C_SOW_SWC-1.pdf", active: true
      /* NOTE: this SOW's cover page says Agreement No. M104. Once the M104 MSA PDF is uploaded,
         add the "C2C-M104" MSA above and put  msa: "C2C-M104"  on this line. */ }
  ]
};
