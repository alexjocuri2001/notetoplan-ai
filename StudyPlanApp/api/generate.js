export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Metodă nepermisă." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Cheia API nu este configurată pe server." });
  }

  const { mode = "plan", topic, days = 3, count = 5 } = req.body || {};
  if (!topic) {
    return res.status(400).json({ error: "Lipsește subiectul." });
  }

  try {
    const modelsRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    const modelsData = await modelsRes.json();
    const models = (modelsData.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map(m => m.name.replace("models/", ""))
      .filter(name => name.includes("gemini"));

    models.sort((a, b) => (a.includes("flash") ? 0 : 1) - (b.includes("flash") ? 0 : 1));

    let prompt = "";
    if (mode === "quiz") {
      prompt = `Creează un quiz cu exact ${count} întrebări grilă în limba română pentru: "${topic}".
Răspunde STRICT cu un JSON valid, fără text în plus, respectând exact structura:
[
  {
    "question": "Întrebare?",
    "options": ["Varianta A", "Varianta B", "Varianta C"],
    "correctIndex": 0
  }
]`;
    } else if (mode === "notes") {
      prompt = `Creează notițe structurate și clare în limba română (idei esențiale, definiții, formule) pentru: "${topic}".
Răspunde STRICT cu un JSON valid, fără text în plus, respectând exact structura:
{
  "title": "Titlul temei",
  "sections": [
    {
      "heading": "Nume secțiune",
      "bullets": ["Idee 1", "Idee 2", "Idee 3"]
    }
  ]
}`;
    } else {
      prompt = `Creează un plan de învățare concret în limba română pentru: "${topic}".
Împarte materia în exact ${days} zile.
Răspunde STRICT cu un JSON valid, fără text în plus, respectând structura:
[
  {
    "day": 1,
    "title": "Ziua 1 — Titlu scurt",
    "tasks": ["Sarcină 1", "Sarcină 2", "Sarcină 3"]
  }
]`;
    }

    for (const model of models.slice(0, 5)) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" }
          })
        }
      );

      if (!response.ok) continue;

      const data = await response.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const cleanText = rawText.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(cleanText);

      if (mode === "quiz") return res.status(200).json({ quiz: parsed });
      if (mode === "notes") return res.status(200).json({ notes: parsed });
      return res.status(200).json({ plan: parsed });
    }

    return res.status(503).json({ error: "Serviciul este momentan ocupat. Încearcă din nou." });
  } catch (err) {
    return res.status(500).json({ error: "Eroare la procesarea cererii." });
  }
}