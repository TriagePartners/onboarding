# Triage Partners — Contractor Onboarding Portal

A branded, mobile-friendly onboarding site for new 1099 and C2C contractors.

**Recruiters** open `recruiter.html`, pick **1099 / C2C** and the **customer**, and get a link.
**Candidates** open that link and walk through 7 steps:

1. Basic info (name, contact, phone type & carrier, DOB, last 4 SSN, address, citizenship, LLC/company)
2. Driver's license — front & back photos
3. W-9 — download the IRS form, upload the completed copy (photos of the pages get merged into one PDF)
4. Certificate of Insurance — annotated example + checklist for their contract type, upload
5. Review & e-sign the **correct MSA and SOW only** (signature is stamped on the signature line + a signature-record page is added)
6. Badge photo — do/don't examples, camera capture, crop-to-frame, automatic checks (photo date, resolution, background)
7. Review & submit

On submit the packet goes **browser → Web3Forms → onboarding inbox → Power Automate → SharePoint**.
Nothing is stored in GitHub.

| What you want to do | Where |
|---|---|
| Step-by-step setup (free demo first, then the Pro upgrade) | **[SETUP.md](SETUP.md)** |
| Update an MSA/SOW, add a customer, retire a SOW | `config/contracts.js` + the `contracts/` folder |
| Change COI checklists, photo rules, license tips, dropdowns | `config/requirements.js` |
| Web3Forms key, support email, link expiry, logo | `config/settings.js` |

Three modes, set in `config/settings.js`:

| Mode | How | What gets sent |
|---|---|---|
| Preview | no Web3Forms key | nothing. The last screen lets you download every file it built |
| **Demo (free)** | key + `plan: "free"` | form details → email → Power Automate → SharePoint tracker. Documents stay on the device |
| Full (Pro, $149/yr) | key + `plan: "pro"` | form details **plus** all documents → SharePoint folder per candidate |

Third-party libraries (in `vendor/`): PDF.js (Apache-2.0), pdf-lib (MIT), JSZip (MIT).
