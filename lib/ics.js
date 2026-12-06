import { addDaysYMD, parseDue } from "./dates.js";

const pad = (n) => String(n).padStart(2, "0");

function esc(s) {
  return String(s ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

// iCalendar는 한 줄이 75바이트를 넘으면 접어야 해서 UTF-8 글자를 자르지 않게 나눔
function fold(line) {
  const out = [];
  let cur = "";
  let bytes = 0;
  let limit = 73;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (bytes + b > limit) {
      out.push(cur);
      cur = "";
      bytes = 0;
      limit = 72;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join("\r\n ");
}

function fmtDate(ymd) {
  return ymd.replace(/-/g, "");
}

function fmtDateTime(d) {
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `T${pad(d.getHours())}${pad(d.getMinutes())}00`
  );
}

// 과제 마감(시간 지정 일정)과 아직 안 끝낸 세부 일정(종일 일정)을 .ics로 만든다
export function buildIcs(tasks) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AI Task Manager//KO",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:AI 과제 매니저",
  ];

  for (const t of tasks) {
    const due = parseDue(t.dueDate);
    const end = new Date(due.getTime() + 30 * 60000);
    const desc = [
      t.submitMethod ? `제출: ${t.submitMethod}` : "",
      t.category ? `유형: ${t.category}` : "",
      t.tip ? `팁: ${t.tip}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    lines.push(
      "BEGIN:VEVENT",
      `UID:${t._id}-due@ai-task-manager`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${fmtDateTime(due)}`,
      `DTEND:${fmtDateTime(end)}`,
      `SUMMARY:${esc(`[마감] ${t.title}`)}`,
      `DESCRIPTION:${esc(desc)}`,
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(`내일 마감: ${t.title}`)}`,
      "END:VALARM",
      "END:VEVENT"
    );

    (t.subtasks || []).forEach((s, i) => {
      if (s.done) return;
      lines.push(
        "BEGIN:VEVENT",
        `UID:${t._id}-${s.id || i}@ai-task-manager`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${fmtDate(s.dueDate)}`,
        `DTEND;VALUE=DATE:${fmtDate(addDaysYMD(s.dueDate, 1))}`,
        `SUMMARY:${esc(`[${t.title}] ${s.title}`)}`,
        `DESCRIPTION:${esc(`예상 ${s.hours || 2}시간 · 과제 마감 ${t.dueDate.replace("T", " ")}`)}`,
        "END:VEVENT"
      );
    });
  }

  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
