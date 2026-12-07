"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import styles from "./focus.module.css";

export default function FocusPage() {
  const [mode, setMode] = useState("focus");
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(0);
  const [totalTime, setTotalTime] = useState(0);

  const durations = {
    focus: focusMinutes * 60,
    short: 5 * 60,
    long: 15 * 60,
  };

  function changeMode(nextMode) {
    setRunning(false);
    setMode(nextMode);
    setTimeLeft(durations[nextMode]);
  }

  useEffect(() => {
    if (!running || timeLeft <= 0) return;

    const timer = setTimeout(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [running, timeLeft]);

  useEffect(() => {
    if (!running || timeLeft !== 0) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRunning(false);

    if (mode === "focus") {
      const nextSession = sessions + 1;
      setSessions(nextSession);
      setTotalTime((prev) => prev + focusMinutes);

      const nextMode = nextSession % 4 === 0 ? "long" : "short";

      setMode(nextMode);
      setTimeLeft(nextMode === "long" ? 900 : 300);

      alert("집중 완료! 잠시 휴식을 취하세요.");
    } else {
      setMode("focus");
      setTimeLeft(focusMinutes * 60);
      alert("휴식 완료! 다시 집중할 시간입니다.");
    }
  }, [timeLeft, running, mode, sessions, focusMinutes]);

  function resetTimer() {
    setRunning(false);
    setTimeLeft(durations[mode]);
  }

  const minutes = String(Math.floor(timeLeft / 60)).padStart(2, "0");

  const seconds = String(timeLeft % 60).padStart(2, "0");

  const progress = timeLeft / durations[mode];
  const circumference = 2 * Math.PI * 110;

  return (
    <main className={styles.container}>
      <div className={styles.wrapper}>
        <Link href="/" className={styles.back}>
          ← 메인으로 돌아가기
        </Link>

        <header className={styles.header}>
          <span>AI ASSIGNMENT MANAGER</span>
          <h1>Focus Time</h1>
          <p>작은 집중이 모여 큰 성과를 만듭니다.</p>
        </header>

        <section className={styles.timerCard}>
          <div className={styles.tabs}>
            {[
              ["focus", "집중"],
              ["short", "짧은 휴식"],
              ["long", "긴 휴식"],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => changeMode(key)}
                className={mode === key ? styles.active : ""}
              >
                {label}
              </button>
            ))}
          </div>

          <div className={styles.clock}>
            <svg viewBox="0 0 250 250">
              <circle
                cx="125"
                cy="125"
                r="110"
                fill="none"
                stroke="#45614d"
                strokeWidth="8"
              />

              <circle
                cx="125"
                cy="125"
                r="110"
                fill="none"
                stroke="#c8d9a8"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - progress)}
                transform="rotate(-90 125 125)"
                className={styles.progress}
              />
            </svg>

            <div className={styles.clockText}>
              <span>{mode === "focus" ? "FOCUS TIME" : "BREAK TIME"}</span>

              <strong>
                {minutes}:{seconds}
              </strong>

              <small>SESSION {(sessions % 4) + 1} / 4</small>
            </div>
          </div>

          <div className={styles.dots}>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={i < sessions % 4 ? styles.completedDot : styles.dot}
              />
            ))}
          </div>

          <div className={styles.controls}>
            <button
              className={styles.start}
              onClick={() => setRunning(!running)}
            >
              {running ? "Ⅱ 일시정지" : "▶ 시작하기"}
            </button>

            <button className={styles.reset} onClick={resetTimer}>
              ↻ 초기화
            </button>
          </div>
        </section>

        <section className={styles.settings}>
          <label htmlFor="focusMinutes">집중 시간 설정</label>

          <select
            id="focusMinutes"
            value={focusMinutes}
            disabled={running}
            onChange={(e) => {
              const value = Number(e.target.value);
              setFocusMinutes(value);

              if (mode === "focus") {
                setTimeLeft(value * 60);
              }
            }}
          >
            {[15, 25, 30, 45, 50, 60].map((min) => (
              <option key={min} value={min}>
                {min}분
              </option>
            ))}
          </select>
        </section>

        <h2 className={styles.statsTitle}>이번 집중 기록</h2>

        <div className={styles.stats}>
          <div>
            <span>총 집중 시간</span>
            <strong>{totalTime}분</strong>
          </div>

          <div>
            <span>완료 세션</span>
            <strong>{sessions}회</strong>
          </div>

          <div>
            <span>집중 목표</span>
            <strong>{Math.min(sessions * 25, 100)}%</strong>
          </div>
        </div>
      </div>
    </main>
  );
}
