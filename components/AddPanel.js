"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/client";

const STEPS = ["공지 읽는 중", "과제 정보 추출 중", "세부 일정 만드는 중", "저장하는 중"];
const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result);
      resolve({ mimeType: file.type, name: file.name || "붙여넣은 이미지", data: s.slice(s.indexOf(",") + 1) });
    };
    reader.onerror = () => reject(new Error("파일을 읽지 못했어요"));
    reader.readAsDataURL(file);
  });
}

export default function AddPanel({ onAdded }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [stage, setStage] = useState(-1); // -1: 대기, 0~3: 진행 단계
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const busy = stage >= 0;

  async function pick(f) {
    if (!f) return;
    setError("");
    if (!ALLOWED.includes(f.type)) {
      setError("PNG, JPG, WEBP, PDF 파일만 올릴 수 있어요");
      return;
    }
    if (f.size > MAX_BYTES) {
      setError("파일이 너무 커요 (3MB 이하로 올려주세요)");
      return;
    }
    try {
      setFile(await readFile(f));
    } catch (e) {
      setError(String(e.message || e));
    }
  }

  function handlePaste(e) {
    const f = Array.from(e.clipboardData?.files || []).find((x) => x.type.startsWith("image/"));
    if (f) {
      e.preventDefault();
      pick(f);
    }
  }

  async function submit() {
    if (busy || (!text.trim() && !file)) return;
    setError("");
    setStage(0);
    // 분석 시간이 길어서 단계 문구를 시간에 맞춰 바꿔 보여준다
    const timers = [
      setTimeout(() => setStage((s) => (s >= 0 ? Math.max(s, 1) : s)), 2500),
      setTimeout(() => setStage((s) => (s >= 0 ? Math.max(s, 2) : s)), 7000),
    ];
    try {
      const { tasks } = await api("/api/ai/analyze", {
        method: "POST",
        body: { text, file: file ? { mimeType: file.mimeType, data: file.data } : undefined },
      });
      timers.forEach(clearTimeout);
      setStage(3);
      const saved = [];
      for (const t of tasks) {
        saved.push(await api("/api/tasks", { method: "POST", body: t }));
      }
      onAdded(saved);
      setText("");
      setFile(null);
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      timers.forEach(clearTimeout);
      setStage(-1);
    }
  }

  return (
    <section className="card">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={handlePaste}
        disabled={busy}
        rows={4}
        placeholder="과제 공지를 붙여넣거나, 공지 캡처 이미지를 붙여넣기(Ctrl+V) 해보세요. 예) 네트워크 보안 분석 보고서 10쪽, 11/30(일) 23:59까지 e-class 제출."
      />

      <div className="add-row">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          hidden
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button type="button" className="btn ghost" disabled={busy} onClick={() => inputRef.current?.click()}>
          이미지/PDF 올리기
        </button>
        {file && (
          <span className="file-chip">
            {file.name}
            <button type="button" aria-label="첨부 삭제" disabled={busy} onClick={() => setFile(null)}>
              ×
            </button>
          </span>
        )}
        <button type="button" className="btn" disabled={busy || (!text.trim() && !file)} onClick={submit}>
          {busy ? "AI 분석 중..." : "AI로 일정 등록"}
        </button>
      </div>

      {busy && (
        <ol className="steps">
          {STEPS.map((label, i) => (
            <li key={label} className={i < stage ? "done" : i === stage ? "active" : ""}>
              {i < stage ? "✓" : i === stage ? "…" : "·"} {label}
            </li>
          ))}
        </ol>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
