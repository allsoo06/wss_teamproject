"use client";

import { addDaysYMD, diffDays, toYMD } from "@/lib/dates";
import { analyzeRisk, isComplete } from "@/lib/risk";

function dayLabel(ymd, today) {
  const d = diffDays(today, ymd);
  if (d < 0) return `${-d}일 지남`;
  if (d === 0) return "오늘";
  if (d === 1) return "내일";
  return `D-${d}`;
}

// 오늘의 브리핑 + 지연 위험 알림(Smart Nudge). 저장된 데이터만 계산해서 AI 호출 없이 동작한다.
export default function Briefing({ tasks, meId }) {
  const today = toYMD();
  const weekEnd = addDaysYMD(today, 6);
  const open = tasks.filter((t) => !isComplete(t));

  const mine = [];
  for (const task of open) {
    for (const sub of task.subtasks) {
      if (sub.done) continue;
      if (sub.assignee && sub.assignee.id !== meId) continue; // 다른 팀원이 맡은 일은 제외
      mine.push({ task, sub });
    }
  }
  mine.sort(
    (a, b) =>
      a.sub.dueDate.localeCompare(b.sub.dueDate) || a.task.dueDate.localeCompare(b.task.dueDate)
  );

  const dueToday = open.filter((t) => t.dueDate.slice(0, 10) === today).length;
  const weekCount = mine.filter((x) => x.sub.dueDate <= weekEnd).length;
  const top = mine.slice(0, 3);

  const nudges = open
    .map((task) => ({ task, risk: analyzeRisk(task) }))
    .filter((x) => x.risk.level === "danger" || x.risk.level === "warn" || x.risk.level === "overdue")
    .sort((a, b) => {
      const rank = { overdue: 0, danger: 1, warn: 2 };
      return rank[a.risk.level] - rank[b.risk.level];
    });

  return (
    <section className="card briefing">
      <h2>오늘의 브리핑</h2>
      <div className="stats">
        <div className={`stat ${dueToday > 0 ? "hot" : ""}`}>
          <span className="stat-label">오늘 마감 과제</span>
          <b className="stat-num">
            {dueToday}
            <small>개</small>
          </b>
        </div>
        <div className={`stat ${weekCount > 0 ? "blue" : ""}`}>
          <span className="stat-label">7일 안에 끝낼 세부 일정</span>
          <b className="stat-num">
            {weekCount}
            <small>개</small>
          </b>
        </div>
      </div>

      <h3>오늘 할 일 Top 3</h3>
      {top.length === 0 ? (
        <p className="sub">남은 세부 일정이 없어요. 새 과제를 등록해보세요.</p>
      ) : (
        <ol className="top3">
          {top.map(({ task, sub }) => (
            <li key={`${task._id}-${sub.id}`}>
              <span className={`when ${sub.dueDate < today ? "late" : ""}`}>{dayLabel(sub.dueDate, today)}</span>
              <span className="what">
                {sub.title}
                <small>{task.title}</small>
              </span>
            </li>
          ))}
        </ol>
      )}

      {nudges.length > 0 && (
        <>
          <h3>지연 위험 알림</h3>
          <ul className="nudges">
            {nudges.map(({ task, risk }) => (
              <li key={task._id} className={`nudge ${risk.level}`}>
                <b>
                  [{risk.label}] {task.title}
                </b>
                <span>{risk.message}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
