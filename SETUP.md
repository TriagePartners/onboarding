# Setup Guide — Contractor Onboarding Portal

This guide sets up the **free demo** first (about 45 minutes, $0). After that comes the one upgrade that turns on document uploads (**Web3Forms Pro, $149/year**).

```
 Recruiter ──link──▶ Candidate fills out the portal (GitHub Pages, free)
                              │
                              ▼
                     Web3Forms emails the submission ──▶ your inbox
                              │                               │
                    FREE: form details only        Power Automate (included with M365)
                    PRO:  details + 8 documents               │
                                                              ▼
                                     SharePoint tracker list (+ document folder on Pro)
                                     + "new packet" email to the recruiter
```

| Piece | Free demo | Full version |
|---|---|---|
| GitHub Pages (hosting) | Free | Free |
| Web3Forms (delivery) | Free: 250 submissions/mo, **no attachments** | **Pro: $149/yr**, 20,000/mo, attachments |
| Power Automate (standard connectors) | Included with Microsoft 365 | Included |
| SharePoint | Included with Microsoft 365 | Included |

---

## Part A: Put the site on GitHub (15 min)

You already host `MDU-QC` under the **triagepartners** GitHub account, so this works the same way.

1. Unzip `triage-onboarding-portal.zip` on your computer.
2. Go to **github.com/triagepartners** → **New repository**.
   - Name: `onboarding`
   - Visibility: **Public** (the same as MDU-QC; free Pages needs a public repo)
   - Click **Create repository**.
3. On the new repo page, click **uploading an existing file**.
4. Open the unzipped `triage-onboarding-portal` folder, select **everything inside it**, and drag it into the browser. Include the `.nojekyll` file; turn on hidden files to see it (Windows: View → Show → Hidden items; Mac: Cmd+Shift+.).
5. Click **Commit changes**.
6. Go to **Settings → Pages**.
   - Source: **Deploy from a branch**
   - Branch: **main**, folder **/ (root)** → **Save**
7. Wait 1–2 minutes, then refresh. GitHub shows the address:
   - Candidate site: `https://triagepartners.github.io/onboarding/`
   - Recruiter page: `https://triagepartners.github.io/onboarding/recruiter.html`
8. **Test it:** open the recruiter page → 1099 → Frontier → enter your name/email → **Create onboarding link** → **Preview as candidate**.
   A yellow "Preview mode" banner shows because it isn't connected yet. Go through every step; on the last screen you can download the signed MSA/SOW and every file it built.

> The contract PDFs can be viewed by anyone who has the site address (candidates need to read them). The site tells search engines not to list it.

---

## Part B: Connect Web3Forms, free plan (5 min)

1. Go to **web3forms.com** → **Create your Access Key**.
2. Enter the email that should receive submissions.
   - **For the demo:** your own email is fine.
   - **For real use:** a shared mailbox such as `onboarding@triage-partners.com` (see Part E).
3. Open the email from Web3Forms and copy the **Access Key** (looks like `a1b2c3d4-...`).
4. In GitHub, open `config/settings.js` → click the **pencil** (Edit) → find:
   ```js
   web3formsKey: "YOUR_WEB3FORMS_ACCESS_KEY",
   ```
   and paste your key between the quotes. Leave `plan: "free",` as is.
5. Click **Commit changes**. Wait ~1 minute.
6. **Test:** create a new link on the recruiter page, go through it with fake info, and submit.
   You should get an email titled **"TP Onboarding Submission | 1099 | Frontier | …"** listing the candidate, contract, recruiter, COI status, the documents that were prepared, and a long `TPDATA:` line (that's for Power Automate).
   - Not there? Check Junk/Quarantine and ask IT to allow mail from Web3Forms.

What the candidate sees in free mode: a small "Demo version" note. Everything works, including signatures, checks and the signed PDFs, but documents stay on their device. The final screen lists the files that the full version would send.

---

## Part C: SharePoint tracker list (10 min)

1. Open your SharePoint site (e.g. Operations) → **New → List → Blank list** → name it **Onboarding Tracker**.
2. Add these columns (**+ Add column**). All are **Single line of text** unless noted:

   | Column | Type |
   |---|---|
   | *Title* (already there) | rename it **Reference ID** |
   | Candidate | Text |
   | Contract Name | Text |
   | Email | Text |
   | Phone | Text |
   | Worker Type | Choice: 1099, C2C |
   | Customer | Text |
   | MSA | Text |
   | SOW | Text |
   | COI Status | Text |
   | Recruiter | Text |
   | Recruiter Email | Text |
   | Submitted | Date and time |
   | Status | Choice: New, In Review, Credentialing, Complete, Rejected (default **New**) |
   | Folder | Hyperlink *(used once you're on Pro)* |

3. **List settings → Permissions for this list** → Stop inheriting → keep only Ops (plus HR/AP if needed).

---

## Part D: Power Automate flow (15 min)

Go to **make.powerautomate.com** → **Create** → **Automated cloud flow** → name it `Onboarding intake`.

> **Tip:** after adding each action, click its **…** → **Rename** and use the name shown in **bold**, so the expressions below work as written. To enter an expression, click in the field → **fx** (or type `/` → *Insert expression*) → paste → **Add**.

### Trigger
**For the demo (your own inbox):** *Office 365 Outlook* → **When a new email arrives (V3)**
- Folder: Inbox · Include Attachments: **Yes** · Subject Filter: `TP Onboarding Submission`

*(For real use, swap to **When a new email arrives in a shared mailbox (V2)**, same settings, plus the mailbox address.)*

### 1. Compose → rename **Body**
`triggerOutputs()?['body/body']`

### 2. Compose → rename **Start**
`add(indexOf(outputs('Body'), 'TPDATA:'), 7)`

### 3. Compose → rename **Record_Text**
```
base64ToString(substring(outputs('Body'), outputs('Start'), sub(indexOf(outputs('Body'), ':TPEND'), outputs('Start'))))
```

### 4. Parse JSON → rename **Record**
- Content: `outputs('Record_Text')`
- Schema: click **Use sample payload to generate schema** → paste everything from `docs/sample-submission.json` (in the repo) → **Done**.

### 5. SharePoint → Create item
Site: your site · List: **Onboarding Tracker**. Fill each field with these expressions:

| Field | Expression |
|---|---|
| Reference ID | `body('Record')?['referenceId']` |
| Candidate | `body('Record')?['candidate']?['fullName']` |
| Contract Name | `body('Record')?['candidate']?['contractName']` |
| Email | `body('Record')?['candidate']?['email']` |
| Phone | `body('Record')?['candidate']?['phone']` |
| Worker Type | `body('Record')?['workerType']` |
| Customer | `body('Record')?['customer']` |
| MSA | `body('Record')?['msa']?['number']` |
| SOW | `concat(body('Record')?['sow']?['number'], ' ', body('Record')?['sow']?['sowNo'])` |
| COI Status | `body('Record')?['coi']?['status']` |
| Recruiter | `body('Record')?['recruiter']?['name']` |
| Recruiter Email | `body('Record')?['recruiter']?['email']` |
| Submitted | `body('Record')?['submittedAt']` |

### 6. Office 365 Outlook → Send an email (V2)
- To: `body('Record')?['recruiter']?['email']` (CC yourself / Daniel)
- Subject: `concat('Onboarding packet received: ', body('Record')?['candidate']?['fullName'], ' - ', body('Record')?['workerType'], ' ', body('Record')?['customer'])`
- Body: candidate name, reference ID, COI status, and a link to the tracker list.

**Save**, then submit another test from the portal. Within a minute or two you should see a new row in **Onboarding Tracker** and the recruiter email.
If the run fails, open it in Power Automate's run history; the failing step is marked in red.

**That's the demo.** Recruiter sends a link → candidate completes it on their phone → the row lands in SharePoint and the recruiter is notified.

---

## Part E: Going live with documents (the Pro upgrade)

### E1. Shared mailbox (IT, 10 min)
Create `onboarding@triage-partners.com` as a **shared mailbox**, give access only to Ops plus the flow owner, and allow external senders (Web3Forms).
If you used your own email for the demo, create a new Web3Forms key for the shared mailbox (Part B) and paste it into `settings.js`.

### E2. Buy Web3Forms Pro ($149/yr)
Log in at web3forms.com → upgrade the key to **Pro**.

### E3. Turn on documents
In `config/settings.js` change `plan: "free",` to `plan: "pro",` → Commit.
Submit a test. The email now has 9 attachments: `…_submission.json`, `DL_Front`, `DL_Back`, `W9`, `COI`, (`Auto_Dec_Page`), `MSA_…_Signed`, `SOW_…_Signed`, `Badge_Photo`.
> If only one attachment arrives, or you get download links instead, set `attachmentMode: "zip"` in `settings.js` and see "ZIP variant" below.

### E4. Document library
SharePoint site → **New → Document library** → name it `ContractorOnboarding` (no space; you can rename the display name later) → Library settings → Permissions → stop inheriting → Ops only. Optional: retention label (the MSA says executed agreements are kept for the term + 7 years).

### E5. Add to the flow
1. Change the trigger to the **shared mailbox** version (E1).
2. After **Record**, add **Compose → Folder_Path**:
   ```
   concat('/ContractorOnboarding/', formatDateTime(utcNow(),'yyyy'), '/', body('Record')?['candidate']?['lastName'], ', ', body('Record')?['candidate']?['firstName'], ' - ', body('Record')?['workerType'], ' ', body('Record')?['customer'], ' - ', body('Record')?['referenceId'])
   ```
3. Add **Apply to each** → input `triggerOutputs()?['body/attachments']` → inside it, **SharePoint → Create file**:
   - Folder Path: `outputs('Folder_Path')` (the folder is created automatically)
   - File Name: `items('Apply_to_each')?['name']`
   - File Content: `base64ToBinary(items('Apply_to_each')?['contentBytes'])`
4. Add **Compose → Folder_Link** (replace TENANT and SITE with yours, copied from the library's address):
   ```
   concat('https://TENANT.sharepoint.com/sites/SITE/ContractorOnboarding/Forms/AllItems.aspx?id=', encodeUriComponent(concat('/sites/SITE', outputs('Folder_Path'))))
   ```
   Then map **Folder** in *Create item* to `outputs('Folder_Link')` and put the link in the recruiter email. **Don't attach the files to the email.**
5. Last step: **Office 365 Outlook → Delete email (V2)**. Message Id: `triggerOutputs()?['body/id']`, plus the shared mailbox address. This keeps personal info from piling up in the inbox.
6. *(Recommended)* Put everything after the trigger inside a **Scope** named *Try*. Add a *Catch* scope set to run when *Try* fails, and have it email you. A failed run leaves the email in the inbox, so nothing is lost.

**ZIP variant:** replace step 3 with *Create file* (the single .zip) → **SharePoint → Extract folder** into `Folder_Path`.

### E6. Sign-off before going live
- **IT/CFO:** the packet (license images, W-9, DOB/SSN-4 in the JSON file) passes through Web3Forms and email before SharePoint. DOB and SSN-4 are kept out of the email body.
- **Legal/CFO:** the e-signature method. It uses an E-SIGN consent checkbox, read-to-end tracking, and a drawn or typed signature placed on the signature line, plus a signature-record page with timestamps and the document's fingerprint (SHA-256).

---

## Everyday use

**Recruiters:** bookmark the recruiter page → 1099 or C2C → customer (the two PDFs that will be sent are shown) → candidate name/email → **Create onboarding link** → copy the link, or use *Open email to candidate* / *Copy text-message version*. Optional: list recruiters in `settings.js → recruiters` for a dropdown.

**Updating a contract:**
1. In Word: **File → Save As → PDF**.
2. GitHub → `contracts` folder → **Add file → Upload files** → Commit.
3. Edit `config/contracts.js` → change that document's `file` and `number` → Commit.
   Links already sent pick up the new version. Keep the words **"SUBCONTRACTOR Signature"** on the signature page; that's where the signature is placed.
- New customer: copy a SOW line in `contracts.js` and give it a new `id`. Retire one: `active: false`.
- SOW that needs a different MSA (e.g. SWC-1 → M104): add the MSA under `msa`, then `msa: "<key>"` on the SOW line.

**Other files you can edit in GitHub:**
- `config/requirements.js`: COI checklists, photo rules, license tips, phone/carrier lists.
- `config/settings.js`: support email, link expiry (30 days), allow COI later, logo.
