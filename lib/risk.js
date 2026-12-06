import { parseDue, toYMD } from "./dates.js";

// 하루에 과제에 쓸 수 있는 시간(가정). 필요하면 숫자를 바꿔서 민감도를 조절해.
export const DAILY_HOURS = 3;

export function isComplete(task) {
  const subs = task.subtasks || [];
  return subs.length > 0 && subs.every((s) => s.done);
}

export function progressOf(task) {
  const subs = task.subtasks || [];
  if (!subs.length) return 0;
  return Math.round((subs.filter((s) => s.done).length / subs.length) * 100);
}

// 지연 위험 알림(Smart Nudge): 남은 시간 대비 남은 작업량으로 필요한 하루 페이스를 계산
// level: done / overdue / danger / warn / safe
export function analyzeRisk(task, now = new Date()) {
  if (isComplete(task)) {
    return { level: "done", label: "완료", message: "모든 세부 일정을 끝냈어요." };
  }
  const undone = (task.subtasks || []).filter((s) => !s.done);
  const due = parseDue(task.dueDate);
  const msLeft = due.getTime() - now.getTime();

  if (msLeft < 0) {
    return {
      level: "overdue",
      label: "마감 지남",
      message: `마감이 지났어요. 남은 세부 일정 ${undone.length}개를 확인하세요.`,
    };
  }

  const today = toYMD(now);
  const daysLeft = Math.max(msLeft / 86400000, 0.25);
  const remainingHours = undone.reduce(
    (sum, s) => sum + (Number(s.hours) > 0 ? Number(s.hours) : 2),
    0
  );
  const ratio = remainingHours / (daysLeft * DAILY_HOURS);
  const lateSubs = undone.filter((s) => s.dueDate < today).length;
  const perDay = Math.round((remainingHours / daysLeft) * 10) / 10;
  const span = daysLeft < 1 ? "24시간 안" : `${Math.ceil(daysLeft)}일 안`;

  if (ratio >= 1) {
    return {
      level: "danger",
      label: "위험",
      message: `남은 ${remainingHours}시간 분량을 ${span}에 끝내려면 하루 ${perDay}시간이 필요해요. 지금 시작하세요.`,
    };
  }
  if (ratio >= 0.6 || lateSubs > 0) {
    return {
      level: "warn",
      label: "주의",
      message:
        lateSubs > 0
          ? `밀린 세부 일정이 ${lateSubs}개 있어요. 하루 ${perDay}시간 페이스로 따라잡아야 해요.`
          : `하루 ${perDay}시간 페이스가 필요해요. 미루지 마세요.`,
    };
  }
  return {
    level: "safe",
    label: "여유",
    message: `여유 있는 페이스예요 (하루 약 ${perDay}시간).`,
  };
}
