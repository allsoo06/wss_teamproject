const DEFAULT_MODEL = "gemini-3.8-flash";

// 텍스트(+ 이미지/PDF)를 Gemini에 보내고 JSON 결과를 돌려준다.
// 모델명은 .env.local / Vercel의 GEMINI_MODEL로 바꿀 수 있다.
export async function askGeminiJSON(prompt, file) {
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const parts = [{ text: prompt }];
  if (file) {
    parts.push({ inline_data: { mime_type: file.mimeType, data: file.data } });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: "application/json" },
        }),
        signal: controller.signal,
      },
    );
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    const text =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") ??
      "";
    const cleaned = text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
    return JSON.parse(cleaned || "{}");
  } catch (e) {
    if (e.name === "AbortError") {
      throw new Error("Gemini 응답이 55초 넘게 없어요 (모델명/키 확인)");
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
