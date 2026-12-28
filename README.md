# Triage Partners — Contractor Onboarding Portal

A branded, mobile-friendly onboarding site for new 1099 and C2C contractors.

**Recruiters** open `recruiter.html`, pick **1099 / C2C** and the **customer**, and get a link.
**Candidates** open that link and walk through 5 steps:

1. Basic info (name, email, phone, address, LLC/company)
2. Certificate of Insurance — annotated example + checklist for their contract type, upload
3. Review & e-sign the **correct MSA and SOW only** (signature is stamped on the signature line + a signature-record page is added)
4. W-9 — fill it out in the portal (we build the official IRS PDF) or upload a completed one
5. Review & submit

Driver's license, badge photo, DOB, SSN-4, citizenship and phone type/carrier are collected outside the portal.

On submit the packet goes **browser → Web3Forms → onboarding inbox → Power Automate → SharePoint**.
Nothing is stored in GitHub.

| What you want to do | Where |
|---|---|
| Step-by-step setup (free demo first, then the Pro upgrade) | **[SETUP.md](SETUP.md)** |
| Update an MSA/SOW, add a customer, retire a SOW | `contracts.js` + upload the PDF |
| Change COI checklists | `requirements.js` |
| Web3Forms key, support email, link expiry, logo, recruiter list | `settings.js` |

Three modes, set in `settings.js`:

| Mode | How | What gets sent |
|---|---|---|
| Preview | no Web3Forms key | nothing. The last screen lets you download every file it built |
| **Demo (free)** | key + `plan: "free"` | form details → email → Power Automate → SharePoint tracker. Documents stay on the device |
| Full (Pro, $149/yr) | key + `plan: "pro"` | form details **plus** all documents → SharePoint folder per candidate |

Third-party libraries: PDF.js (Apache-2.0), pdf-lib (MIT), JSZip (MIT).
