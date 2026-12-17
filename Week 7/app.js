const SAMPLE_DATA = {
  modeLabel: "Synthetic Sample Dataset",
  patient: {
    resourceType: "Patient",
    id: "example-patient-1",
    name: [{ given: ["Jordan", "Lee"], family: "Taylor" }],
    birthDate: "1988-04-12",
    gender: "female"
  },
  conditions: [
    {
      resourceType: "Condition",
      code: { text: "Type 2 Diabetes Mellitus" },
      clinicalStatus: { coding: [{ code: "active" }] }
    },
    {
      resourceType: "Condition",
      code: { text: "Essential Hypertension" },
      clinicalStatus: { coding: [{ code: "active" }] }
    }
  ],
  observations: [
    {
      resourceType: "Observation",
      code: { text: "Hemoglobin A1c" },
      valueQuantity: { value: 6.8, unit: "%" },
      effectiveDateTime: "2026-10-15"
    },
    {
      resourceType: "Observation",
      code: { text: "Blood Pressure (Systolic)" },
      valueQuantity: { value: 124, unit: "mmHg" },
      effectiveDateTime: "2026-10-15"
    }
  ]
};

let currentState = {
  patient: SAMPLE_DATA.patient,
  conditions: SAMPLE_DATA.conditions,
  observations: SAMPLE_DATA.observations,
  sourceSummary: SAMPLE_DATA.modeLabel
};

function formatReadableDate(isoDate) {
  if (!isoDate) return "Date unavailable";
  const dateOnly = String(isoDate).slice(0, 10);
  const parsed = new Date(`${dateOnly}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return String(isoDate);
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

function formatPatientName(patient) {
  const nameObj = patient?.name?.[0];
  if (!nameObj) return "Patient name unavailable";
  const given = Array.isArray(nameObj.given) ? nameObj.given.join(" ") : "";
  const family = nameObj.family || "";
  const full = `${given} ${family}`.trim();
  return full || "Patient name unavailable";
}

function formatObservationValue(obs) {
  if (obs?.valueQuantity && typeof obs.valueQuantity.value === "number") {
    const unit = obs.valueQuantity.unit || obs.valueQuantity.code || "";
    return `${obs.valueQuantity.value} ${unit}`.trim();
  }
  if (typeof obs?.valueString === "string" && obs.valueString.trim()) {
    return obs.valueString.trim();
  }
  return "Value not recorded";
}

function renderAll(state) {
  currentState = state;
  const { patient, conditions, observations, sourceSummary } = state;

  document.getElementById("patientCard").innerHTML = `
    <h2>Patient Information</h2>
    <p><strong>Name:</strong> ${formatPatientName(patient)}</p>
    <p><strong>Birth Date:</strong> ${formatReadableDate(patient?.birthDate)}</p>
    <p><strong>Gender:</strong> ${patient?.gender || "Not specified"}</p>
    <p class="muted">Resource ID: ${patient?.id || "Unavailable"} | Source: ${sourceSummary}</p>
  `;

  const condItems = Array.isArray(conditions) && conditions.length
    ? conditions.map((c) => {
        const label = c?.code?.text || c?.code?.coding?.[0]?.display || "Condition name unavailable";
        const status = c?.clinicalStatus?.coding?.[0]?.code || "status not recorded";
        return `<li><strong>${label}</strong> <span class="muted">(${status})</span></li>`;
      }).join("")
    : `<li class="muted">No condition records returned for this patient (missing data does not confirm absence of conditions).</li>`;

  document.getElementById("conditionsCard").innerHTML = `
    <h2>Recorded Conditions</h2>
    <ul>${condItems}</ul>
  `;

  const obsItems = Array.isArray(observations) && observations.length
    ? observations.map((o) => {
        const label = o?.code?.text || o?.code?.coding?.[0]?.display || "Observation name unavailable";
        const valText = formatObservationValue(o);
        const dateStr = formatReadableDate(o?.effectiveDateTime || o?.effectivePeriod?.start || o?.issued);
        return `<li><strong>${label}:</strong> ${valText} <span class="muted">— ${dateStr}</span></li>`;
      }).join("")
    : `<li class="muted">No observation records returned for this patient.</li>`;

  document.getElementById("observationsCard").innerHTML = `
    <h2>Recent Observations</h2>
    <ul>${obsItems}</ul>
  `;
}

async function loadFromSmartClient(client) {
  const statusEl = document.getElementById("statusText");
  statusEl.textContent = "SMART authorization complete. Requesting FHIR resources with access token...";

  const patientId = client.getPatientId();
  if (!patientId) {
    throw new Error("No patient context was granted during SMART authorization.");
  }

  const [patient, obsBundle, condBundle] = await Promise.all([
    client.request(`Patient/${encodeURIComponent(patientId)}`),
    client.request(`Observation?patient=${encodeURIComponent(patientId)}&_count=10`),
    client.request(`Condition?patient=${encodeURIComponent(patientId)}&_count=10`)
  ]);

  const observations = (obsBundle?.entry || []).map((e) => e.resource).filter(Boolean);
  const conditions = (condBundle?.entry || []).map((e) => e.resource).filter(Boolean);
  const serverUrl = client.state?.serverUrl || "SMART FHIR Server";

  renderAll({
    patient,
    conditions,
    observations,
    sourceSummary: `SMART Authorized (${serverUrl})`
  });
  statusEl.textContent = `Loaded SMART-authorized Patient/${patientId} from ${serverUrl}.`;
}

async function fetchOpenFhirData(baseUrl, patientId) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const statusEl = document.getElementById("statusText");
  statusEl.textContent = "Fetching from open FHIR R4 endpoint (non-SMART mode)...";

  try {
    let targetId = patientId.trim();
    if (!targetId) {
      const searchRes = await fetch(`${cleanBase}/Patient?_count=1`, {
        headers: { Accept: "application/fhir+json" }
      });
      if (!searchRes.ok) throw new Error(`HTTP ${searchRes.status}`);
      const bundle = await searchRes.json();
      targetId = bundle.entry?.[0]?.resource?.id;
      if (!targetId) throw new Error("No Patient resource returned by search.");
    }

    const [patientRes, obsRes, condRes] = await Promise.all([
      fetch(`${cleanBase}/Patient/${encodeURIComponent(targetId)}`, {
        headers: { Accept: "application/fhir+json" }
      }),
      fetch(`${cleanBase}/Observation?patient=${encodeURIComponent(targetId)}&_count=10`, {
        headers: { Accept: "application/fhir+json" }
      }),
      fetch(`${cleanBase}/Condition?patient=${encodeURIComponent(targetId)}&_count=10`, {
        headers: { Accept: "application/fhir+json" }
      })
    ]);

    if (!patientRes.ok) throw new Error(`Patient request failed (HTTP ${patientRes.status})`);
    const patient = await patientRes.json();
    const observations = obsRes.ok
      ? ((await obsRes.json()).entry || []).map((e) => e.resource).filter(Boolean)
      : [];
    const conditions = condRes.ok
      ? ((await condRes.json()).entry || []).map((e) => e.resource).filter(Boolean)
      : [];

    renderAll({
      patient,
      conditions,
      observations,
      sourceSummary: `Open FHIR R4 (${cleanBase})`
    });
    statusEl.textContent = `Loaded Patient/${targetId} from open server ${cleanBase}.`;
  } catch (err) {
    statusEl.textContent = `Live fetch unavailable (${err.message}). Displaying synthetic sample data.`;
    renderAll({
      patient: SAMPLE_DATA.patient,
      conditions: SAMPLE_DATA.conditions,
      observations: SAMPLE_DATA.observations,
      sourceSummary: SAMPLE_DATA.modeLabel
    });
  }
}

function toBase64Url(jsonStr) {
  const bytes = new TextEncoder().encode(jsonStr);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function generateKeyBase64Url() {
  const keyBytes = new Uint8Array(32);
  crypto.getRandomValues(keyBytes);
  let bin = "";
  keyBytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function createSmartHealthLink() {
  const { patient, conditions, observations } = currentState;

  const ipsBundle = {
    resourceType: "Bundle",
    type: "document",
    timestamp: new Date().toISOString(),
    entry: [
      { resource: patient },
      ...conditions.map((resource) => ({ resource })),
      ...observations.map((resource) => ({ resource }))
    ]
  };

  const payload = {
    url: "https://example.org/shl/manifest.json",
    key: generateKeyBase64Url(),
    flag: "L"
  };
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const shlinkUri = `shlink:/${encodedPayload}`;

  document.getElementById("healthLinkSection").style.display = "block";
  document.getElementById("shlinkOutput").textContent = shlinkUri;
  document.getElementById("bundleOutput").textContent = JSON.stringify(ipsBundle, null, 2);
  document.getElementById("statusText").textContent = "Assembled IPS-style Bundle and generated SMART Health Link payload.";
}

document.getElementById("loadBtn").addEventListener("click", () => {
  fetchOpenFhirData(
    document.getElementById("fhirBaseUrl").value,
    document.getElementById("patientIdInput").value
  );
});

document.getElementById("demoBtn").addEventListener("click", () => {
  renderAll({
    patient: SAMPLE_DATA.patient,
    conditions: SAMPLE_DATA.conditions,
    observations: SAMPLE_DATA.observations,
    sourceSummary: SAMPLE_DATA.modeLabel
  });
  document.getElementById("statusText").textContent = "Loaded synthetic sample patient data.";
});

document.getElementById("healthLinkBtn").addEventListener("click", createSmartHealthLink);

if (typeof FHIR !== "undefined" && FHIR.oauth2 && typeof FHIR.oauth2.ready === "function") {
  FHIR.oauth2.ready()
    .then((client) => loadFromSmartClient(client))
    .catch(() => {
      renderAll({
        patient: SAMPLE_DATA.patient,
        conditions: SAMPLE_DATA.conditions,
        observations: SAMPLE_DATA.observations,
        sourceSummary: SAMPLE_DATA.modeLabel
      });
    });
} else {
  renderAll({
    patient: SAMPLE_DATA.patient,
    conditions: SAMPLE_DATA.conditions,
    observations: SAMPLE_DATA.observations,
    sourceSummary: SAMPLE_DATA.modeLabel
  });
}