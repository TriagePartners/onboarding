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
4. Open the unzipped `triage-onboarding-portal` folder, select **all the files**, and drag them onto the GitHub page (or use "choose your files"). Everything sits at the top level of the repo; there are no folders.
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
4. In GitHub, open `settings.js` → click the **pencil** (Edit) → find:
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

### Trigger
Use the **Office 365 Outlook** connector, *not* **Outlook.com**. Outlook.com is for personal accounts and won't find a work email. The icons look the same, so read the small connector name.

- Search **shared mailbox** → **When a new email arrives in a shared mailbox (V2)** (Office 365 Outlook).
- Sign in with **your own** work account. Shared mailboxes have no password; your account just needs **Full Access** to the mailbox (IT can grant it in the admin center).
- **Original Mailbox Address:** `onboarding@triage-partners.com` · **Folder:** Inbox
- Open **Advanced parameters** and add **Subject Filter** = `TP Onboarding Submission` and **Include Attachments** = Yes.

*(Testing before IT grants access? Use **When a new email arrives (V3)** from Office 365 Outlook on your own inbox, and point a Web3Forms test key at your email.)*

### How to add each action below
1. Click the **⊕** under the last box → **Add an action** → search the action name → click it.
2. Rename it right away: click its title at the top of the left panel, type the **exact** name shown (underscores included), and press Enter.
3. To enter an expression: click in the field → click the **fx** icon (or type `/` → *Insert expression*) → paste → **Add**. A colored chip appears in the field.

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
- Schema: click **Use sample payload to generate schema** → open `https://triagepartners.github.io/onboarding/sample-submission.json` in a new tab → Ctrl+A, Ctrl+C → paste → **Done**.
- **Whenever the portal's fields change** (for example, when DOB, SSN-4, citizenship, phone type/carrier, license and badge photo were removed in Dec 2026), redo this: open **Record**, generate the schema again from the updated sample, and **Save**. A schema built from the old sample expects fields the portal no longer sends, and the run fails at this step.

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
In `settings.js` change `plan: "free",` to `plan: "pro",` → Commit.
Submit a test. The email now has 5–6 attachments: `…_submission.json`, `W9`, `COI`, (`Auto_Dec_Page`), `MSA_…_Signed`, `SOW_…_Signed`.
> If only one attachment arrives, or you get download links instead, set `attachmentMode: "zip"` in `settings.js` and see "ZIP variant" below.

### E4. Where the documents go
Use the existing **1099 Contractor Files** channel folder, so packets show up in Teams next to the 2023–2026 folders.
- In Teams, that's the channel's **Shared/Files** tab. In SharePoint, it's site **1099Contractors** → **Documents** → **1099 Contractor Files**.
- Everyone in the 1099 Contractors team can see that folder. Confirm with IT/CFO that it's the right audience for W-9 files.

### E5. Add to the flow
1. Change the trigger to the **shared mailbox** version (E1).
2. After **Record**, add **Compose → Folder_Path**:
   ```
   concat('/Shared Documents/1099 Contractor Files/', formatDateTime(utcNow(),'yyyy'), '/', body('Record')?['candidate']?['lastName'], ', ', body('Record')?['candidate']?['firstName'], ' - ', body('Record')?['workerType'], ' ', body('Record')?['customer'], ' - ', body('Record')?['referenceId'])
   ```
3. Add **Apply to each** → input `triggerOutputs()?['body/attachments']` → inside it, **SharePoint → Create file**:
   - Folder Path: `outputs('Folder_Path')` (the folder is created automatically)
   - File Name: `items('Apply_to_each')?['name']`
   - File Content: `base64ToBinary(items('Apply_to_each')?['contentBytes'])`
4. Add **Compose → Folder_Link**:
   ```
   concat('https://triagepartnersinc.sharepoint.com/sites/1099Contractors/Shared%20Documents/Forms/AllItems.aspx?id=', encodeUriComponent(concat('/sites/1099Contractors', outputs('Folder_Path'))))
   ```
   Then map **Folder** in *Create item* to `outputs('Folder_Link')` and put the link in the recruiter email. **Don't attach the files to the email.**
5. Last step: **Office 365 Outlook → Delete email (V2)**. Message Id: `triggerOutputs()?['body/id']`, plus the shared mailbox address. This keeps personal info from piling up in the inbox.
6. *(Recommended)* Put everything after the trigger inside a **Scope** named *Try*. Add a *Catch* scope set to run when *Try* fails, and have it email you. A failed run leaves the email in the inbox, so nothing is lost.

**ZIP variant:** replace step 3 with *Create file* (the single .zip) → **SharePoint → Extract folder** into `Folder_Path`.

### E6. Sign-off before going live
- **IT/CFO:** the packet (W-9 and signed agreements) passes through Web3Forms and email before SharePoint.
- **Legal/CFO:** the e-signature method. It uses an E-SIGN consent checkbox, read-to-end tracking, and a drawn or typed signature placed on the signature line, plus a signature-record page with timestamps and the document's fingerprint (SHA-256).

---

## Part F: Secure mode (Power Automate Premium) — CURRENT SETUP

Web3Forms Pro stores uploaded files on its own servers behind public download links, so it is **not used for documents**. In secure mode the portal sends the whole packet (details + documents) straight from the candidate's browser to a Power Automate flow over HTTPS. No third party stores anything. Parts B and E are only a fallback.

**Flow "Onboarding intake (secure)"** (needs a Power Automate Premium license for the flow owner):

| # | Step | Setting |
|---|------|---------|
| 1 | Request → *When an HTTP request is received* | Who can trigger: **Anyone**. Method: POST. Settings: **Secure inputs + Secure outputs ON** |
| 2 | Compose **Payload** | `json(string(triggerBody()))`. Secure inputs + outputs ON |
| 3 | Parse JSON **Record** | Content: `outputs('Payload')?['record']`. Schema from `sample-submission.json` |
| 4 | Condition **Valid packet** | `and(equals(outputs('Payload')?['app'],'tp-onboarding'), startsWith(coalesce(body('Record')?['referenceId'],''),'TP-'), greater(length(coalesce(outputs('Payload')?['files'],json('[]'))),0), lessOrEquals(length(coalesce(outputs('Payload')?['files'],json('[]'))),15))` is equal to `true`. **False:** Response 400 → Terminate |
| 5 | Compose **Folder Path** | unchanged |
| 6 | Apply to each **Save Files** over `outputs('Payload')?['files']` → SharePoint *Create file* | Folder Path `outputs('Folder_Path')`, File Name `items('Save_Files')?['name']`, File Content `base64ToBinary(items('Save_Files')?['contentBytes'])`. Secure inputs ON |
| 7 | Compose **Folder Link** | `concat('https://triagepartnersinc.sharepoint.com/sites/1099Contractors', replace(outputs('Folder_Path'), ' ', '%20'))` |
| 8 | SharePoint *Create item*, Outlook *Send an email (V2)* | unchanged |
| 9 | Request → **Response** | Status 200. Headers `Access-Control-Allow-Origin: https://triagepartners.github.io`, `Content-Type: application/json`. Body `{"success": true}` |

Paste the trigger's **HTTP URL** into `flowUrl` in `settings.js`.

**Security notes for IT**
- Documents travel browser → Microsoft 365 over HTTPS only; they land in the 1099 Contractor Files folder. Full SSN exists only in the W-9 PDF there.
- Secure inputs/outputs keep file contents out of the flow's run history.
- The trigger URL is visible in the site code. It can only *submit*, never read anything. The Valid packet check rejects junk. If it is ever abused, delete and re-add the trigger to get a new URL and update `settings.js`.
- Everyone in the 1099 Contractors team can open the document folders. Restrict the folder if that audience is too wide.
- Web3Forms: keep `plan: "free"`, delete old files in its File Manager, and set Data Retention to 7 days.

## Part G: Private links (contracts in SharePoint)

Contract PDFs (with pay rates) are **not** on GitHub. They live in **1099Contractors › Documents › Portal Contracts**. Two flows hand them out only for valid links.

**SharePoint list "Onboarding Links"** (1099Contractors site): Title (the link code), SowId, MsaFile, SowFile, CandidateName, RecruiterName (single line of text), Details (multiple lines of text, plain), Expires (date and time), Status (single line of text: Active / Submitted / Revoked). To cancel a link, set Status to Revoked or delete the row.

**Flow "Onboarding - Create link"** (HTTP trigger, Anyone, secure inputs/outputs ON): checks the recruiter password, checks the file names, creates a list row with a random code (`replace(guid(),'-','')`) and Expires = `addDays(utcNow(),15)`, replies with the code.

**Flow "Onboarding - Open link"**: looks the code up, refuses (403) unless Status is Active and Expires is in the future, then replies with the link details plus both contract PDFs read from Portal Contracts.

**Flow "Onboarding intake (secure)"**: only accepts packets whose code matches an Active link, then sets that link to Submitted (one link, one submission).

Settings: `createLinkUrl`, `openLinkUrl` (and `flowUrl`) in `settings.js`. Recruiter password: the *Recruiter Password* step in the Create link flow. Change it there any time.

## Everyday use

**Recruiters:** bookmark the recruiter page → 1099 or C2C → customer (the two PDFs that will be sent are shown) → candidate name/email → pick your name (or **Someone else…** and type a name and email) → **Create onboarding link** → **Email candidate** (opens a new email; click in the body and press Ctrl+V to paste the version with the red button) or *Copy text-message version*. The dropdown comes from `settings.js → recruiters`.

**Updating a contract:**
1. In Word: **File → Save As → PDF**.
2. GitHub repo → **Add file → Upload files** → drop in the PDF → Commit.
3. Edit `contracts.js` → change that document's `file` and `number` → Commit.
   Links already sent pick up the new version. Keep the words **"SUBCONTRACTOR Signature"** on the signature page; that's where the signature is placed.
- New customer: copy a SOW line in `contracts.js` and give it a new `id`. Retire one: `active: false`.
- SOW that needs a different MSA (e.g. SWC-1 → M104): add the MSA under `msa`, then `msa: "<key>"` on the SOW line.

**Other files you can edit in GitHub:**
- `requirements.js`: COI checklists.
- `settings.js`: support email, link expiry (30 days), allow COI later, logo.
