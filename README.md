# Break the Code Fall 2026 — Appointment Prep & Health Link Viewer

---

## Demo Video
- **YouTube Demonstration (6–8 minutes):** https://youtu.be/u8WUAuh1tgk

---

## Launch Instructions
1. **First URL to open:** Open `Week%207/launch.html` (or `Week%207/index.html` for sample/open-sandbox testing).
    - Local/Codespaces example after running `python3 -m http.server 8000` from the repository root: `http://localhost:8000/Week%207/launch.html?iss=https://launch.smarthealthit.org/v/r4/fhir`
2. **Sandbox or launcher to use:** SMART Health IT Launcher (`https://launch.smarthealthit.org`) or FHIR R4 sandbox endpoint `https://launch.smarthealthit.org/v/r4/fhir` (plus optional open FHIR R4 endpoint `https://hapi.fhir.org/baseR4` or built-in sample data).
3. **Launch mode to use:** Standalone launch (starting from `Week 7/launch.html` with `iss` and public `client_id`).
4. **Public configuration values or settings to enter:**
    - `iss`: `https://launch.smarthealthit.org/v/r4/fhir`
    - `clientId`: `appointment_prep_health_link_client`
    - `scope`: `launch/patient openid fhirUser patient/Patient.rs patient/Observation.rs patient/Condition.rs`
    - `redirectUri`: URL pointing to `Week 7/index.html`
5. **Steps to follow, in order:**
    - Start a local static web server (`python3 -m http.server 8000`) from the repository root and open `Week 7/launch.html?iss=https://launch.smarthealthit.org/v/r4/fhir`.
    - Complete the SMART authorization prompt in the sandbox launcher and select a synthetic test patient.
    - Return to `Week 7/index.html` to view the patient card, conditions, and observations.
    - Click **Create Health Link** to assemble an IPS-style `Bundle` and generate a `shlink:/` URI.
6. **What a successful launch should show:** The browser redirects back to `index.html`, displays the authorized patient's name, formatted birth date, gender, and ID, lists returned conditions and observations, and shows the generated `shlink:/` link and `Bundle` JSON when **Create Health Link** is selected.

---

## Requirement 1: Working App and Clear Purpose
- **Intended user & problem:** Designed for patients preparing for a medical appointment who want their profile details, recent observations, and active conditions in one readable screen along with a shareable summary link.
- **What the user can do:** View synthetic sample data, complete SMART on FHIR authorization to load sandbox patient data, inspect conditions and observations, and generate a SMART Health Link (`shlink:/`) preview.
- **Changes beyond a basic starter view:** Adds readable date formatting (`January 15, 2026` from ISO dates/timestamps), explicit missing-data messaging, and IPS-style `Bundle` + `shlink:/` payload generation.

---

## Requirement 2: FHIR Data Retrieval and Use
- **Sandboxes & resources:** Uses SMART-authorized requests against the SMART Health IT R4 sandbox (`https://launch.smarthealthit.org/v/r4/fhir`) and supports open FHIR R4 queries against `https://hapi.fhir.org/baseR4` for `Patient`, `Observation`, and `Condition`.
- **Requests, relationships, and rendering:** After obtaining the patient context (`client.getPatientId()`), `loadFromSmartClient()` in `Week 7/app.js` requests `Patient/<id>`, `Observation?patient=<id>&_count=10`, and `Condition?patient=<id>&_count=10`. Observations and conditions relate to the `Patient` via the patient identifier/context and are rendered into separate cards and combined into the IPS-style `Bundle`.

---

## Requirement 3: SMART Workflow and Settings
- **Launch type:** Standalone launch initiated from `Week 7/launch.html`, receiving `iss` from query parameters (with a SMART Health IT R4 sandbox default) and patient context during authorization.
- **FHIR server base URL (`iss`):** Identifies the FHIR R4 server (`https://launch.smarthealthit.org/v/r4/fhir`), discovered via SMART `.well-known/smart-configuration` by `fhirclient`.
- **Client ID:** Public identifier (`appointment_prep_health_link_client`) naming this browser app; unlike a client secret (which must stay confidential) or an access token (short-lived credential granting API access), a public client ID is not a secret and does not itself authorize FHIR data access.
- **Scopes:** Requests `launch/patient` (standalone patient context), `openid` and `fhirUser` (user identity), and `patient/Patient.rs`, `patient/Observation.rs`, `patient/Condition.rs` (read/search access to those patient resources); actual granted scopes are determined by the authorization server and user consent and may be narrower than requested.
- **Redirect URI:** Points to `Week 7/index.html` and must match the registered/allowed redirect location so the authorization server safely returns the authorization code to the app.
- **Starting & completing authorization:** `Week 7/launch.html` calls `FHIR.oauth2.authorize(...)` to redirect to the authorization endpoint (with PKCE/code flow handled by the client library), and `Week 7/app.js` calls `FHIR.oauth2.ready()` on `index.html` to complete the authorization-code/token exchange and return an authorized `client` for FHIR requests.

---

## Requirement 4: Accurate and Understandable Information
- **Presentation:** Displays names, human-readable dates, units, and clinical statuses in clearly labeled sections.
- **Missing or unavailable data:** Uses explicit fallback labels (`Date unavailable`, `Value not recorded`, `No condition records returned for this patient`) rather than inventing values or treating missing records as a confirmed absence of conditions or allergies.
- **Display limitations:** Shows up to 10 observations and 10 conditions per query (`_count=10`), does not validate full US Core or IPS profile conformance profiles strictly, and relies on whatever fields the sandbox resource contains.

---

## Requirement 5: Responsible Development
- **Synthetic data:** Uses only synthetic test patients in the SMART/FHIR sandboxes and fictional sample data (`Jordan Lee Taylor`); no real PHI is used.
- **Secret protection:** No client secrets, passwords, or long-lived tokens are hardcoded in the repository; runtime tokens stay in browser session/memory state during SMART authorization and are never committed to Git.
- **Limitations:** Client-side demo payload construction for `shlink:/` does not upload an encrypted file to a live external hosting service, and the app is not a production EHR or clinical decision tool.

---

## Requirement 6: "Kill the Clipboard" Feature
- **How it works and what it shares:** For patients, clicking **Create Health Link** gathers the current `Patient`, `Condition`, and `Observation` resources into an IPS-style document `Bundle` and builds a `shlink:/` URI containing a manifest URL placeholder, a random 256-bit key (`key`), and flag (`L`).
- **Reducing repeated data entry & status:** Gives patients a structured summary and shareable link format instead of re-typing conditions, medications/labs, or history on paper forms; assembling the `Bundle` and `shlink:/` URI works in the app, while live encrypted cloud hosting, QR code rendering, and a full recipient decryption viewer remain planned improvements.