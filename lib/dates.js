// 날짜 계산 공용 함수 (브라우저/서버 둘 다 사용)
// 과제 마감: "YYYY-MM-DDTHH:mm", 세부 일정 마감: "YYYY-MM-DD" (모두 한국 시간 기준 문자열)

const pad = (n) => String(n).padStart(2, "0");

export function toYMD(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseYMD(s) {
  const [y, m, d] = String(s).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function parseDue(s) {
  const [datePart, timePart = "23:59"] = String(s || "").split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm] = timePart.split(":").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0);
}

export function addDaysYMD(ymd, n) {
  const d = parseYMD(ymd);
  d.setDate(d.getDate() + n);
  return toYMD(d);
}

export function diffDays(aYMD, bYMD) {
  return Math.round((parseYMD(bYMD) - parseYMD(aYMD)) / 86400000);
}

export function isValidYMD(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseYMD(s);
  return toYMD(d) === s;
}

export function isValidDue(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return false;
  if (!isValidYMD(s.slice(0, 10))) return false;
  const hh = Number(s.slice(11, 13));
  const mm = Number(s.slice(14, 16));
  return hh <= 23 && mm <= 59;
}

// D-Day 뱃지 정보. tone: over(지남) / hot(3일 이내) / warm(7일 이내) / cool
export function ddayInfo(dueStr, now = new Date()) {
  const due = parseDue(dueStr);
  const days = diffDays(toYMD(now), String(dueStr).slice(0, 10));
  if (due.getTime() < now.getTime()) return { label: "마감 지남", tone: "over", days };
  if (days === 0) return { label: "D-Day", tone: "hot", days };
  const tone = days <= 3 ? "hot" : days <= 7 ? "warm" : "cool";
  return { label: `D-${days}`, tone, days };
}
