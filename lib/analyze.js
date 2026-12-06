import { CATEGORIES } from "./constants.js";
import { addDaysYMD, isValidDue, isValidYMD } from "./dates.js";

export function kstToday() {
  const now = new Date();
  return {
    ymd: now.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }),
    weekday: now.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", weekday: "long" }),
  };
}

export function buildPrompt({ today, weekday, text, hasFile }) {
  return `너는 한국 대학생의 과제 계획을 도와주는 학습 코치야.
오늘 날짜는 ${today} (${weekday}, 한국 시간)이야.
${hasFile ? "첨부된 이미지/PDF(공지 캡처, 강의계획서)와 아래 텍스트를 함께 읽고" : "아래 과제 공지를 읽고"} 과제 정보를 추출한 뒤, 각 과제에만 맞는 구체적인 세부 계획을 만들어줘.

반드시 아래 JSON 형식으로만 답해:
{
  "tasks": [
    {
      "title": "과제명 (과목명 포함)",
      "type": "개인" 또는 "팀플",
      "category": "보고서" | "코딩" | "발표" | "시험" | "실습" | "기타" 중 하나,
      "dueDate": "YYYY-MM-DDTHH:mm" (공지에 시간이 없으면 23:59, 마감일 자체가 없으면 오늘 기준 7일 뒤 23:59),
      "submitMethod": "제출 방식/장소 (모르면 빈 문자열)",
      "difficulty": 1~5 사이 정수,
      "estimatedHours": 전체 예상 소요 시간(정수),
      "tip": "이 과제를 잘 끝내기 위한 조언 한 문장",
      "subtasks": [
        { "title": "구체적인 할 일", "dueDate": "YYYY-MM-DD", "hours": 예상 소요 시간(정수) }
      ]
    }
  ]
}

규칙:
- tasks에는 공지에 나온 과제를 최대 5개까지 담아. 과제가 하나면 1개만 넣고, 각 과제는 자기 마감일과 세부 계획을 따로 가져.
- "내일", "이번 주 금요일", "다음 주 월요일" 같은 상대 날짜는 오늘 날짜 기준으로 계산해.
- subtasks 제목은 공지에 나온 구체적 내용(주제, 쪽수, 언어, 기능, 제출 형식 등)을 반드시 반영해. "자료 조사", "초안 작성" 같은 범용 문구만 쓰지 마.
- category에 맞는 작업 흐름을 따라:
  · 보고서: 주제 정하기 → 자료 수집 → 목차/개요 → 본문 작성 → 퇴고/참고문헌 → 제출 형식 변환
  · 코딩: 요구사항 분석 → 설계 → 핵심 기능 구현 → 테스트/디버깅 → 주석/README 정리 → 제출
  · 발표: 구성 짜기 → 자료 제작 → 대본 작성 → 리허설 → 최종 점검
  · 시험: 범위 파악 → 개념 정리 → 문제 풀이 → 오답 복습 → 최종 점검
  · 실습: 사전 이론 확인 → 환경 준비 → 실습 수행 → 결과 정리 → 보고서/제출
  · 팀플이면 역할 분담, 중간 점검, 합치기 단계를 포함
- subtasks 개수는 estimatedHours와 남은 기간에 맞춰 3~7개로 정해. 간단한 과제는 적게, 큰 과제는 많게.
- subtasks 날짜는 오늘 이후 ~ 마감일 이내, 오름차순. 마감 당일이 아니라 하루 전에 끝나도록 여유를 둬.
- 마감까지 남은 기간이 짧으면 단계를 합치고, 길면 초반 단계를 넉넉하게 배분해.
- 이미지나 PDF에서 과제를 못 찾으면 tasks를 빈 배열로 둬.
- JSON 외의 설명은 쓰지 마.

공지:
${text || "(텍스트 없음, 첨부 파일만 참고)"}`;
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function toInt(v, fallback) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? n : fallback;
}

function str(v, max, fallback = "") {
  const s = typeof v === "string" ? v.trim() : "";
  return (s || fallback).slice(0, max);
}

// AI가 준 값이 엉뚱해도 DB에 들어가기 전에 안전한 모양으로 맞춰줌
export function normalizeTask(raw, todayYMD) {
  const r = raw && typeof raw === "object" ? raw : {};
  const dueDate = isValidDue(r.dueDate) ? r.dueDate : `${addDaysYMD(todayYMD, 7)}T23:59`;
  const dueDay = dueDate.slice(0, 10);
  const maxDay = dueDay < todayYMD ? todayYMD : dueDay;

  const rawSubs = Array.isArray(r.subtasks) ? r.subtasks.slice(0, 7) : [];
  let subtasks = rawSubs
    .map((s, i) => {
      const title = str(s?.title, 80);
      if (!title) return null;
      let day = isValidYMD(s?.dueDate) ? s.dueDate : addDaysYMD(todayYMD, i + 1);
      if (day < todayYMD) day = todayYMD;
      if (day > maxDay) day = maxDay;
      return { title, dueDate: day, hours: clamp(toInt(s?.hours, 2), 1, 40) };
    })
    .filter(Boolean)
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0));

  if (!subtasks.length) {
    subtasks = [{ title: "과제 수행", dueDate: maxDay, hours: 2 }];
  }

  const hoursSum = subtasks.reduce((sum, s) => sum + s.hours, 0);

  return {
    title: str(r.title, 80, "제목 없음"),
    type: r.type === "팀플" ? "팀플" : "개인",
    category: CATEGORIES.includes(r.category) ? r.category : "기타",
    dueDate,
    submitMethod: str(r.submitMethod, 100),
    difficulty: clamp(toInt(r.difficulty, 3), 1, 5),
    estimatedHours: clamp(toInt(r.estimatedHours, hoursSum), 1, 200),
    tip: str(r.tip, 140),
    subtasks,
  };
}

export function normalizeAnalysis(raw, todayYMD) {
  let list = [];
  if (Array.isArray(raw)) list = raw;
  else if (Array.isArray(raw?.tasks)) list = raw.tasks;
  else if (raw && typeof raw === "object" && raw.title) list = [raw];
  return list.slice(0, 5).map((t) => normalizeTask(t, todayYMD));
}
