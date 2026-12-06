import { addDaysYMD } from "./dates.js";

// 브라우저에서 API를 부르는 공용 함수. 실패하면 서버가 준 에러 문구로 throw 한다.
export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    // 응답 본문이 비어 있는 경우
  }
  if (!res.ok) throw new Error(data?.error || `요청 실패 (${res.status})`);
  return data;
}

export function stars(n) {
  const v = Math.min(5, Math.max(0, Number(n) || 0));
  return "★".repeat(v) + "☆".repeat(5 - v);
}

// 세부 일정을 구글 캘린더에 종일 일정으로 추가하는 링크 (로그인/API 연동 없이 동작)
export function googleCalUrl(task, sub) {
  const start = sub.dueDate.replace(/-/g, "");
  const end = addDaysYMD(sub.dueDate, 1).replace(/-/g, "");
  const text = encodeURIComponent(`[${task.title}] ${sub.title}`);
  const details = encodeURIComponent(`과제 마감: ${task.dueDate.replace("T", " ")}`);
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${start}/${end}&details=${details}`;
}
