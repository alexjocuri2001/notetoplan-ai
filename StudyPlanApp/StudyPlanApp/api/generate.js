let cachedModels = null;

async function getAvailableModels(apiKey) {
  if (cachedModels && cachedModels.length > 0) {
    return cachedModels;
  }

  const modelsRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
  );
  if (!modelsRes.ok) {
    throw new Error(`Eroare la listarea modelelor (${modelsRes.status}).`);
  }

  const modelsData = await modelsRes.json();
  const models = (modelsData.models || [])
    .filter(m => (m.supportedGenerationMethods || []).includes("generateContent"))
    .map(m => m.name.replace("models/", ""))
    .filter(name => {
      const n = name.toLowerCase();
      return (
        n.includes("gemini") &&
        !n.includes("embedding") &&
        !n.includes("imagen") &&
        !n.includes("audio") &&
        !n.includes("tts") &&
        !n.includes("image") &&
        !n.includes("exp")
      );
    });

  // Prioritate maximă pentru modelele flash (cele mai rapide și stabile)
  models.sort((a, b) => {
    const aFlash = a.includes("flash") ? 0 : 1;
    const bFlash = b.includes("flash") ? 0 : 1;
    return aFlash - bFlash;
  });

  cachedModels = models.slice(0, 6);
  return cachedModels;
}

function isValidProKey(key) {
  if (!key) return false;
  const raw = process.env.PRO_CODES || "";
  const validCodes = raw
    .split(",")
    .map(c => c.trim().toUpperCase())
    .filter(Boolean);
  return validCodes.includes(String(key).trim().toUpperCase());
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Metodă nepermisă." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Cheia API nu este configurată pe server." });
  }

  const { mode = "plan", topic, days = 3, count = 3, proKey = "" } = req.body || {};
  if (!topic) {
    return res.status(400).json({ error: "Lipsește subiectul." });
  }

  const userIsPro = isValidProKey(proKey);

  if (mode === "notes" && !userIsPro) {
    return res.status(403).json({ error: "Notițe & Rezumat este o funcție Pro." });
  }

  const safeDays = userIsPro ? Math.min(Math.max(days, 1), 30) : Math.min(Math.max(days, 1), 3);
  const safeCount = userIsPro ? Math.min(Math.max(count, 3), 10) : 3;

  let prompt = "";
  if (mode === "quiz") {
    prompt = `Creează un quiz cu exact ${safeCount} întrebări grilă în limba română pentru: "${topic}".
Răspunde STRICT cu un JSON valid, fără text în plus:
[{"question":"Întrebare?","options":["A","B","C"],"correctIndex":0}]`;
  } else if (mode === "notes") {
    prompt = `Creează notițe structurate și concise în limba română (idei esențiale, definiții, formule) pentru:
"""${topic}"""
Răspunde STRICT cu un JSON valid, fără text în plus:
{"title":"Titlul temei","sections":[{"heading":"Secțiune","bullets":["Idee 1","Idee 2"]}]}`;
  } else {
    prompt = `Creează un plan de învățare concret în limba română pentru: "${topic}".
Împarte materia în exact ${safeDays} zile.
Răspunde STRICT cu un JSON valid, fără text în plus:
[{"day":1,"title":"Ziua 1 — Titlu scurt","tasks":["Sarcină 1","Sarcină 2","Sarcină 3"]}]`;
  }

  let models = [];
  try {
    models = await getAvailableModels(apiKey);
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }

  if (models.length === 0) {
    return res.status(500).json({ error: "Nu s-au găsit modele Gemini disponibile pentru cheia ta API." });
  }

  let lastError = "Serviciul este momentan ocupat. Încearcă din nou.";

  for (const model of models) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9000);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2
            }
          })
        }
      );

      if (!response.ok) {
        lastError = `Eroare API (${response.status}) pe ${model}.`;
        continue;
      }

      const data = await response.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const cleaned = rawText.replace(/```json|```/g, "").trim();
      const isObj = mode === "notes";
      const start = cleaned.indexOf(isObj ? "{" : "[");
      const end = cleaned.lastIndexOf(isObj ? "}" : "]");
      const jsonString = start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned;

      const parsed = JSON.parse(jsonString);

      if (mode === "quiz") return res.status(200).json({ quiz: parsed });
      if (mode === "notes") return res.status(200).json({ notes: parsed });
      return res.status(200).json({ plan: parsed });
    } catch (err) {
      lastError = err.name === "AbortError" ? `Timeout pe ${model}.` : `${model}: ${err.message}`;
      continue;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return res.status(503).json({ error: lastError });
}
