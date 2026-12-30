export default function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Metodă nepermisă." });
  }

  const { code = "" } = req.body || {};
  const normalized = String(code).trim().toUpperCase();
  if (!normalized) {
    return res.status(400).json({ valid: false, error: "Lipsește codul." });
  }

  const raw = process.env.PRO_CODES || "";
  const validCodes = raw
    .split(",")
    .map(c => c.trim().toUpperCase())
    .filter(Boolean);

  if (validCodes.includes(normalized)) {
    return res.status(200).json({ valid: true });
  }

  return res.status(401).json({ valid: false, error: "Cod invalid." });
}
