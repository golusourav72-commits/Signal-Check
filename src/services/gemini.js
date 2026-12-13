const MAX_ATTEMPTS = 3;

// Returns callGemini(prompt, image) with retry and backoff on temporary errors.
function createGemini({ geminiApiKey, geminiModel }, { fetchImpl = fetch, baseDelayMs = 500 } = {}) {
  return async function callGemini(prompt, image = null, attempt = 1) {
    if (!geminiApiKey) throw new Error("GEMINI_API_KEY is not set on the server.");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiApiKey}`;
    const parts = [{ text: prompt }];
    if (image) parts.push({ inline_data: { mime_type: "image/jpeg", data: image } });

    const res = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      // 429 and 503 are temporary; other errors will not fix themselves
      if ((res.status === 429 || res.status === 503) && attempt < MAX_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, baseDelayMs * 2 ** attempt));
        return callGemini(prompt, image, attempt + 1);
      }
      throw new Error(`Gemini API error (${res.status}): ${errBody}`);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Gemini returned an empty response.");
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  };
}

module.exports = { createGemini };
