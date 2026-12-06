"use client";

import { useMemo, useState } from "react";
import { toYMD } from "@/lib/dates";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

function toneOf(id) {
  let sum = 0;
  for (const ch of String(id)) sum += ch.charCodeAt(0);
  return sum % 5;
}

// 월간 캘린더: 과제 마감(진하게)과 세부 일정을 날짜 칸에 표시
export default function CalendarView({ tasks, meId }) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState(() => toYMD());

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const todayYMD = toYMD();

  const events = useMemo(() => {
    const map = {};
    const push = (ymd, ev) => {
      if (!map[ymd]) map[ymd] = [];
      map[ymd].push(ev);
    };
    for (const t of tasks) {
      const tone = toneOf(t._id);
      push(t.dueDate.slice(0, 10), {
        key: `${t._id}-due`,
        kind: "due",
        label: t.title,
        time: t.dueDate.slice(11, 16),
        tone,
      });
      for (const s of t.subtasks) {
        if (s.assignee && s.assignee.id !== meId) continue;
        push(s.dueDate, {
          key: `${t._id}-${s.id}`,
          kind: "sub",
          label: s.title,
          task: t.title,
          done: s.done,
          tone,
        });
      }
    }
    return map;
  }, [tasks, meId]);

  const startOffset = new Date(year, month, 1).getDay();
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(year, month, 1 - startOffset + i);
    return { ymd: toYMD(d), day: d.getDate(), inMonth: d.getMonth() === month };
  });

  const selectedEvents = events[selected] || [];

  return (
    <section className="card cal">
      <div className="cal-head">
        <button type="button" className="btn small ghost" onClick={() => setCursor(new Date(year, month - 1, 1))}>
          ◀
        </button>
        <h2>
          {year}년 {month + 1}월
        </h2>
        <button type="button" className="btn small ghost" onClick={() => setCursor(new Date(year, month + 1, 1))}>
          ▶
        </button>
        <button
          type="button"
          className="btn small ghost"
          onClick={() => {
            const d = new Date();
            setCursor(new Date(d.getFullYear(), d.getMonth(), 1));
            setSelected(toYMD());
          }}
        >
          오늘
        </button>
      </div>

      <div className="cal-grid">
        {WEEK.map((w) => (
          <div key={w} className="cal-week">
            {w}
          </div>
        ))}
        {cells.map((c) => {
          const list = events[c.ymd] || [];
          return (
            <button
              type="button"
              key={c.ymd}
              className={`cal-cell ${c.inMonth ? "" : "out"} ${c.ymd === todayYMD ? "today" : ""} ${
                c.ymd === selected ? "sel" : ""
              }`}
              onClick={() => setSelected(c.ymd)}
            >
              <span className="cal-day">{c.day}</span>
              {list.slice(0, 3).map((ev) => (
                <span
                  key={ev.key}
                  className={`cal-ev tone${ev.tone} ${ev.kind} ${ev.done ? "done" : ""}`}
                >
                  {ev.kind === "due" ? "마감 " : ""}
                  {ev.label}
                </span>
              ))}
              {list.length > 3 && <span className="cal-more">+{list.length - 3}개</span>}
            </button>
          );
        })}
      </div>

      <h3>{selected.slice(5).replace("-", "월 ")}일 일정</h3>
      {selectedEvents.length === 0 ? (
        <p className="sub">이 날은 일정이 없어요.</p>
      ) : (
        <ul className="cal-list">
          {selectedEvents.map((ev) => (
            <li key={ev.key} className={ev.done ? "done" : ""}>
              {ev.kind === "due" ? (
                <>
                  <b>마감 {ev.time}</b> · {ev.label}
                </>
              ) : (
                <>
                  {ev.label} <small>({ev.task})</small>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
