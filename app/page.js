"use client";

import { useEffect, useMemo, useState } from "react";
import { signOut } from "next-auth/react";
import { api } from "@/lib/client";
import { CATEGORIES } from "@/lib/constants";
import { isComplete, progressOf } from "@/lib/risk";
import AddPanel from "@/components/AddPanel";
import Briefing from "@/components/Briefing";
import CalendarView from "@/components/CalendarView";
import LoginScreen from "@/components/LoginScreen";
import PomodoroWidget from "@/components/PomodoroWidget";
import TaskCard from "@/components/TaskCard";

const SORTS = {
  due: "마감 임박순",
  progress: "진행률 낮은 순",
  recent: "최근 등록순",
};

export default function Home() {
  const [me, setMe] = useState(undefined); // undefined: 로그인 확인 중
  const [tasks, setTasks] = useState(null); // null: 불러오는 중
  const [error, setError] = useState("");
  const [view, setView] = useState("list");
  const [sort, setSort] = useState("due");
  const [hideDone, setHideDone] = useState(false);
  const [category, setCategory] = useState("전체");

  useEffect(() => {
    let cancelled = false;
    api("/api/me")
      .then((d) => {
        if (!cancelled) setMe(d);
      })
      .catch((e) => {
        if (!cancelled) {
          setMe({ user: null });
          setError(String(e.message || e));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const userId = me?.user?.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    api("/api/tasks")
      .then((d) => {
        if (!cancelled) setTasks(d);
      })
      .catch((e) => {
        if (!cancelled) {
          setTasks([]);
          setError(String(e.message || e));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  function handleChange(updated) {
    setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
  }

  function handleRemove(id) {
    setTasks((prev) => prev.filter((t) => t._id !== id));
  }

  function handleAdded(added) {
    setTasks((prev) => [...added, ...prev]);
  }

  const visible = useMemo(() => {
    if (!tasks) return [];
    let list = tasks.filter((t) => (category === "전체" ? true : t.category === category));
    if (hideDone) list = list.filter((t) => !isComplete(t));
    const sorted = [...list];
    if (sort === "due") sorted.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    if (sort === "progress") sorted.sort((a, b) => progressOf(a) - progressOf(b));
    if (sort === "recent") sorted.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return sorted;
  }, [tasks, sort, hideDone, category]);

  if (me === undefined) {
    return (
      <main className="wrap">
        <p className="sub">불러오는 중...</p>
      </main>
    );
  }

  if (!me.user) {
    return (
      <main className="wrap">
        <h1>AI 과제 매니저</h1>
        <p className="sub">과제 공지를 붙여넣으면 일정이 자동으로 만들어져요</p>
        {error && <p className="error">{error}</p>}
        <LoginScreen />
      </main>
    );
  }

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <h1>AI 과제 매니저</h1>
          <p className="sub">과제 공지를 붙여넣으면 일정이 자동으로 만들어져요</p>
        </div>
        <div className="who">
          <span>{me.user.name}</span>
          <a className="btn small ghost" href="/api/ics">
            전체 .ics 내보내기
          </a>
          {!me.devMode && (
            <button type="button" className="btn small ghost" onClick={() => signOut({ callbackUrl: "/" })}>
              로그아웃
            </button>
          )}
        </div>
      </header>

      {me.devMode && (
        <p className="dev-note">로컬 테스트 모드예요 (구글 로그인 설정 전). 배포 환경에서는 구글 로그인이 필요해요.</p>
      )}

      <AddPanel onAdded={handleAdded} />

      {error && (
        <p className="error" onClick={() => setError("")}>
          {error} (눌러서 닫기)
        </p>
      )}

      {tasks === null ? (
        <p className="sub">과제를 불러오는 중...</p>
      ) : (
        <>
          <Briefing tasks={tasks} meId={me.user.id} />

          <div className="toolbar">
            <div className="seg">
              <button type="button" className={view === "list" ? "on" : ""} onClick={() => setView("list")}>
                목록
              </button>
              <button type="button" className={view === "calendar" ? "on" : ""} onClick={() => setView("calendar")}>
                캘린더
              </button>
            </div>
            {view === "list" && (
              <>
                <select className="in" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="정렬">
                  {Object.entries(SORTS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <select className="in" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="유형">
                  <option>전체</option>
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <label className="check">
                  <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
                  완료한 과제 숨기기
                </label>
              </>
            )}
          </div>

          {view === "calendar" ? (
            <CalendarView tasks={tasks} meId={me.user.id} />
          ) : (
            <section>
              {visible.length === 0 && <p className="sub">조건에 맞는 과제가 없어요</p>}
              {visible.map((t) => (
                <TaskCard
                  key={t._id}
                  task={t}
                  onChange={handleChange}
                  onRemove={handleRemove}
                  onError={setError}
                />
              ))}
            </section>
          )}
        </>
      )}

      <PomodoroWidget tasks={tasks || []} />
    </main>
  );
}
