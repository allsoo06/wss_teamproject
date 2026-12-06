import { NextResponse } from "next/server";
import { askGeminiJSON } from "@/lib/gemini";
import { buildPrompt, kstToday, normalizeAnalysis } from "@/lib/analyze";
import { handle, requireUser, HttpError } from "@/lib/http";

export const maxDuration = 60;

const ALLOWED = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

export const POST = handle(async (req) => {
  await requireUser();
  const body = await req.json();
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const file = body.file;

  if (!text && !file) throw new HttpError(400, "공지 텍스트나 이미지/PDF를 넣어주세요");
  if (file) {
    if (!ALLOWED.includes(file.mimeType) || typeof file.data !== "string") {
      throw new HttpError(400, "PNG, JPG, WEBP, PDF 파일만 올릴 수 있어요");
    }
    if (file.data.length > 4_200_000) {
      throw new HttpError(413, "파일이 너무 커요 (3MB 이하로 올려주세요)");
    }
  }

  const { ymd, weekday } = kstToday();
  const prompt = buildPrompt({ today: ymd, weekday, text, hasFile: Boolean(file) });
  const raw = await askGeminiJSON(prompt, file);
  const tasks = normalizeAnalysis(raw, ymd);

  if (!tasks.length) {
    throw new HttpError(422, "과제 정보를 찾지 못했어요. 공지 내용을 더 자세히 넣어주세요");
  }
  return NextResponse.json({ tasks });
});
