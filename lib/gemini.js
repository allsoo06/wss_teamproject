const DEFAULT_MODEL = "gemini-3.8-flash";
// 기본 모델이 바쁠 때 차례로 넘어갈 모델들
const FALLBACKS = ["gemini-3.5-flash-lite", "gemini-3.6-flash"];

// 텍스트(+ 이미지/PDF)를 Gemini에 보내고 JSON 결과를 돌려준다.
// 모델명은 .env.local / Vercel의 GEMINI_MODEL로 바꿀 수 있다.
export async function askGeminiJSON(prompt, file) {
  const main = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const models = [main, ...FALLBACKS.filter((m) => m !== main)];

  const parts = [{ text: prompt }];
  if (file) {
    parts.push({ inline_data: { mime_type: file.mimeType, data: file.data } });
  }

  let lastError;
  for (const model of models) {
    // 모델당 최대 25초 (전체 maxDuration 60초 안에 2번 시도되도록)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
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

      if (!res.ok) {
        const body = await res.text();
        // 바쁨/한도/서버 오류면 다음 모델로 넘어간다
        if ([429, 500, 503, 504].includes(res.status)) {
          lastError = new Error(body);
          continue;
        }
        throw new Error(body);
      }

      const data = await res.json();
      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("") ?? "";
      const cleaned = text
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();
      return JSON.parse(cleaned || "{}");
    } catch (e) {
      if (e.name === "AbortError") {
        lastError = new Error(
          "Gemini 응답이 느려요 (잠시 후 다시 시도해 주세요)",
        );
        continue;
      }
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError || new Error("Gemini 호출 실패");
}
