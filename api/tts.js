
// Vercel Serverless Function: /api/tts
// Sarvam AI Bulbul v3 - Malayalam Female Voice

const ALLOWED_V3_FEMALE_SPEAKERS = new Set([
  "roopa",
  "shruti",
  "suhani",
  "priya",
  "neha",
  "pooja",
  "simran",
  "kavya",
  "ishita",
  "shreya",
  "tanya",
  "kavitha",
  "rupali",
  "ritu",
]);

function clamp(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cleanText(raw) {
  return String(raw || "")
    .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, "")
    .replace(/[*#_`>~]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 600);
}

export default async function handler(req, res) {
  const allowedOrigin =
    process.env.ALLOWED_ORIGIN || "https://theeapp.vercel.app";

  const reqOrigin = req.headers.origin;

  if (reqOrigin && reqOrigin === allowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Vary", "Origin");
  } else if (!reqOrigin) {
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  }

  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed. Use POST."
    });
  }

  const apiKey = process.env.SARVAM_API_KEY;

  if (!apiKey) {
    return res.status(503).json({
      error: "sk_0a31xh5w_Jclk9arr2RLHZz0W1ZPxZhT9"
    });
  }

  try {
    const body =
      typeof req.body === "string"
        ? JSON.parse(req.body)
        : (req.body || {});

    const text = cleanText(body.text);

    if (!text) {
      return res.status(400).json({
        error: "Text is required."
      });
    }

    const requestedSpeaker = String(
      body.speaker || process.env.SARVAM_SPEAKER || "priya"
    ).toLowerCase();

    const speaker = ALLOWED_V3_FEMALE_SPEAKERS.has(requestedSpeaker)
      ? requestedSpeaker
      : "priya";

    const pace = clamp(body.pace, 0.5, 2.0, 0.88);
    const pitch = clamp(body.pitch, -0.5, 0.5, 0.04);
    const loudness = clamp(body.loudness, 0.1, 2.5, 1.0);
    const temperature = clamp(body.temperature, 0.01, 1.0, 0.68);

    const sarvamRes = await fetch(
      "https://api.sarvam.ai/text-to-speech",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": apiKey,
        },
        body: JSON.stringify({
          text,
          language_code: body.language_code || "ml-IN",
          model: "bulbul:v3",
          speaker,
          pace,
          pitch,
          loudness,
          temperature,
          speech_sample_rate: 24000,
          output_audio_codec: "mp3",
          enable_preprocessing: true,
        }),
      }
    );

    if (!sarvamRes.ok) {
      const errText = await sarvamRes.text();

      return res.status(sarvamRes.status).json({
        error: "Sarvam TTS request failed",
        details: errText.slice(0, 300),
      });
    }

    const data = await sarvamRes.json();
    const base64Audio = data?.audios?.[0];

    if (!base64Audio) {
      return res.status(502).json({
        error: "No audio returned by Sarvam AI."
      });
    }

    const audioBuffer = Buffer.from(base64Audio, "base64");

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Length", String(audioBuffer.length));

    return res.status(200).send(audioBuffer);

  } catch (err) {
    return res.status(500).json({
      error: "Internal server error",
      details: err?.message || "Unknown error",
    });
  }
}
