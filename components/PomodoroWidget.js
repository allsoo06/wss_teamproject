"use client";

import { useEffect, useRef, useState } from "react";
import { isComplete } from "@/lib/risk";
import "./pomodoro.css";

const MODES = ["focus", "short", "long"];
const TAB_LABELS = { focus: "집중", short: "짧은 휴식", long: "긴 휴식" };
const LABELS = { focus: "집중하는 시간", short: "잠깐 쉬어요", long: "푹 쉬어요" };
const DEFAULTS = { focus: 25, short: 5, long: 15, auto: false, sound: true };
const STORE_KEY = "pomodoro-v1";
const RING = 2 * Math.PI * 130; // 큰 링 둘레
const MINI = 2 * Math.PI * 15; // 작은 링 둘레

function fmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

function prefersReduce() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// 브라우저 저장소에서 설정과 오늘 기록을 불러와요 (이 컴포넌트는 로그인 후 클라이언트에서만 그려져요)
function loadSaved() {
  const base = { cfg: { ...DEFAULTS }, day: "", count: 0, byTask: {} };
  if (typeof window === "undefined") return base;
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (raw) {
      base.cfg = { ...DEFAULTS, ...raw.cfg };
      base.byTask = raw.byTask && typeof raw.byTask === "object" ? raw.byTask : {};
      if (raw.day === new Date().toDateString()) {
        base.day = raw.day;
        base.count = Number(raw.count) || 0;
      }
    }
  } catch {
    // 저장소를 못 써도 타이머는 동작해요
  }
  return base;
}

export default function PomodoroWidget({ tasks = [] }) {
  const [saved, setSaved] = useState(loadSaved);
  const cfg = saved.cfg;

  const [open, setOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [mode, setMode] = useState("focus");
  const [remaining, setRemaining] = useState(() => cfg.focus * 60000);
  const [running, setRunning] = useState(false);
  const [cycle, setCycle] = useState(0);
  const [epoch, setEpoch] = useState(0); // 모드 전환/초기화 때 링을 새로 그려서 되감김 애니메이션을 막아요
  const [popKey, setPopKey] = useState(0); // 타이머가 끝날 때 팝 애니메이션을 다시 재생
  const [taskId, setTaskId] = useState("");

  const endAtRef = useRef(0);
  const audioRef = useRef(null);
  const askedRef = useRef(false);
  const dialRef = useRef(null);
  const pillRef = useRef(null);
  const finishRef = useRef(null);

  const total = cfg[mode] * 60000;
  const frac = total ? Math.min(1, Math.max(0, remaining / total)) : 1;

  // 선택한 과제가 삭제되거나 완료되면 자동으로 선택 해제
  const pickable = tasks.filter((t) => !isComplete(t));
  const activeId = pickable.some((t) => t._id === taskId) ? taskId : "";
  const activeTask = pickable.find((t) => t._id === activeId);

  /* ---------- 저장 ---------- */
  function persist(next) {
    setSaved(next);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(next));
    } catch {
      // 무시
    }
  }

  /* ---------- 소리 / 알림 / 폭죽 ---------- */
  function ensureAudio() {
    try {
      if (!audioRef.current) {
        audioRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioRef.current.state === "suspended") audioRef.current.resume();
    } catch {
      audioRef.current = null;
    }
  }

  function chime() {
    const ctx = audioRef.current;
    if (!cfg.sound || !ctx) return;
    try {
      [659.25, 783.99, 1046.5].forEach((freq, i) => {
        const t0 = ctx.currentTime + i * 0.2;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.65);
      });
    } catch {
      // 무시
    }
  }

  function notifyDone(finished) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    try {
      new Notification(finished === "focus" ? "집중 끝! 잠깐 쉬어요" : "휴식 끝! 다시 집중해볼까요?");
    } catch {
      // 무시
    }
  }

  function confetti() {
    if (prefersReduce()) return;
    const target = open ? dialRef.current : pillRef.current;
    if (!target) return;
    const r = target.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const colors = ["#ffffff", "#ffd166", "#ff9f9f", "#9ef0e0", "#b5c7ff"];
    for (let i = 0; i < 40; i++) {
      const p = document.createElement("div");
      p.className = "pomo-confetti";
      p.style.left = cx + "px";
      p.style.top = cy + "px";
      p.style.background = colors[i % colors.length];
      document.body.appendChild(p);
      const angle = Math.random() * Math.PI * 2;
      const dist = 100 + Math.random() * 160;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 60;
      const rot = (Math.random() - 0.5) * 900;
      const anim = p.animate(
        [
          { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
          { transform: `translate(${dx}px,${dy}px) rotate(${rot}deg)`, opacity: 1, offset: 0.65 },
          { transform: `translate(${dx * 1.1}px,${dy + 260}px) rotate(${rot * 1.4}deg)`, opacity: 0 },
        ],
        { duration: 1400 + Math.random() * 700, easing: "cubic-bezier(.2,.7,.3,1)" }
      );
      anim.onfinish = () => p.remove();
    }
  }

  /* ---------- 타이머 동작 ---------- */
  function begin(ms) {
    endAtRef.current = Date.now() + ms;
    setRemaining(ms);
    setRunning(true);
  }

  function switchMode(next) {
    setMode(next);
    setRemaining(cfg[next] * 60000);
    setRunning(false);
    setEpoch((e) => e + 1);
  }

  function start() {
    if (running) return;
    ensureAudio();
    if (!askedRef.current && "Notification" in window && Notification.permission === "default") {
      askedRef.current = true;
      try {
        Notification.requestPermission();
      } catch {
        // 무시
      }
    }
    begin(remaining > 0 ? remaining : total);
  }

  function pause() {
    if (!running) return;
    setRemaining(Math.max(0, endAtRef.current - Date.now()));
    setRunning(false);
  }

  function reset() {
    setRunning(false);
    setRemaining(total);
    setEpoch((e) => e + 1);
  }

  function skip() {
    const wasRunning = running;
    const next = mode === "focus" ? "short" : "focus";
    switchMode(next);
    if (wasRunning) begin(cfg[next] * 60000);
  }

  function finish() {
    const finished = mode;
    let nextCycle = cycle;
    if (finished === "focus") {
      nextCycle = cycle + 1;
      setCycle(nextCycle);
      const day = new Date().toDateString();
      const prevCount = saved.day === day ? saved.count : 0;
      const byTask = { ...saved.byTask };
      if (activeId) byTask[activeId] = (byTask[activeId] || 0) + 1;
      persist({ ...saved, day, count: prevCount + 1, byTask });
    }
    chime();
    notifyDone(finished);
    confetti();
    setPopKey((k) => k + 1);
    const next = finished === "focus" ? (nextCycle % 4 === 0 ? "long" : "short") : "focus";
    switchMode(next);
    if (cfg.auto) begin(cfg[next] * 60000);
  }

  // 매 렌더마다 최신 finish를 보관해서, 타이머 interval이 오래된 값을 쓰지 않게 해요
  useEffect(() => {
    finishRef.current = finish;
  });

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const left = endAtRef.current - Date.now();
      if (left <= 0) finishRef.current();
      else setRemaining(left);
    }, 100);
    return () => clearInterval(id);
  }, [running]);

  // 실행 중에는 브라우저 탭 제목에 남은 시간을 보여줘요
  useEffect(() => {
    if (!running) return;
    const prev = document.title;
    document.title = `${fmt(remaining)} · ${mode === "focus" ? "집중" : "휴식"}`;
    return () => {
      document.title = prev;
    };
  }, [running, remaining, mode]);

  /* ---------- 설정 ---------- */
  function changeMinutes(key, max, e) {
    let v = parseInt(e.target.value, 10);
    if (Number.isNaN(v)) v = DEFAULTS[key];
    v = Math.min(max, Math.max(1, v));
    e.target.value = String(v);
    const next = { ...saved, cfg: { ...cfg, [key]: v } };
    persist(next);
    if (!running && key === mode) {
      setRemaining(v * 60000);
      setEpoch((n) => n + 1);
    }
  }

  function changeFlag(key, value) {
    persist({ ...saved, cfg: { ...cfg, [key]: value } });
  }

  /* ---------- 화면 ---------- */
  const text = fmt(remaining);
  const started = remaining < total;
  const filled = mode === "long" ? 4 : cycle % 4;
  const miniOffset = MINI * (1 - frac);

  return (
    <div className="pomo-root" data-mode={mode}>
      <section className={"pomo-panel" + (open ? " open" : "")} aria-hidden={!open} aria-label="뽀모도로 타이머">
        <div className="pomo-head">
          <h2>뽀모도로</h2>
          <button type="button" className="pomo-x" onClick={() => setOpen(false)} aria-label="타이머 닫기" tabIndex={open ? 0 : -1}>
            <svg viewBox="0 0 24 24">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <nav className="pomo-tabs" style={{ "--i": MODES.indexOf(mode) }} aria-label="모드 선택">
          <span className="pomo-ind" />
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              className={"pomo-tab" + (m === mode ? " on" : "")}
              onClick={() => m !== mode && switchMode(m)}
              tabIndex={open ? 0 : -1}
            >
              {TAB_LABELS[m]}
            </button>
          ))}
        </nav>

        <div className="pomo-dial" key={epoch} ref={dialRef}>
          <div className={"pomo-dial-in" + (popKey ? " pop" : "")} key={popKey}>
            <svg viewBox="0 0 300 300" className={running ? "running" : ""} aria-hidden="true">
              <circle className="pomo-track" cx="150" cy="150" r="130" />
              <circle
                className="pomo-prog"
                cx="150"
                cy="150"
                r="130"
                style={{ strokeDashoffset: RING * (1 - frac) }}
              />
              <g className="pomo-knob" style={{ transform: `rotate(${360 * frac}deg)` }}>
                <circle cx="150" cy="20" r="9" />
              </g>
            </svg>
            <div className="pomo-center">
              <div key={text} className={"pomo-time" + (running ? " tick" : "")} role="timer">
                {text}
              </div>
              <div className="pomo-label">{LABELS[mode]}</div>
            </div>
          </div>
        </div>

        <div className="pomo-dots" aria-label="완료한 집중 세션">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={"pomo-dot" + (i < filled ? " on" : "")} />
          ))}
        </div>

        <label className="pomo-task">
          <span>집중할 과제</span>
          <select value={activeId} onChange={(e) => setTaskId(e.target.value)} tabIndex={open ? 0 : -1}>
            <option value="">선택 안 함</option>
            {pickable.map((t) => (
              <option key={t._id} value={t._id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        {activeTask && <p className="pomo-hint">이 과제에 {saved.byTask[activeId] || 0}번 집중했어요</p>}

        <div className="pomo-controls">
          <button type="button" className="pomo-btn round" onClick={reset} aria-label="초기화" title="초기화" tabIndex={open ? 0 : -1}>
            <svg viewBox="0 0 24 24">
              <path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z" />
            </svg>
          </button>
          <button
            type="button"
            className={"pomo-btn main" + (running ? " running" : "")}
            onClick={running ? pause : start}
            tabIndex={open ? 0 : -1}
          >
            {running ? (
              <svg viewBox="0 0 24 24" className="pomo-icon">
                <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="pomo-icon">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
            <span>{running ? "일시정지" : started ? "계속" : "시작"}</span>
          </button>
          <button type="button" className="pomo-btn round" onClick={skip} aria-label="건너뛰기" title="건너뛰기" tabIndex={open ? 0 : -1}>
            <svg viewBox="0 0 24 24">
              <path d="M6 6l9 6-9 6zM16 6h2v12h-2z" />
            </svg>
          </button>
        </div>

        <div className="pomo-foot">
          <span>
            오늘 <b key={saved.count}>{saved.count}</b>개 완료
          </span>
          <button
            type="button"
            className={"pomo-gear" + (showSettings ? " open" : "")}
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
            tabIndex={open ? 0 : -1}
          >
            설정
            <svg viewBox="0 0 24 24">
              <path d="M7 10l5 5 5-5z" />
            </svg>
          </button>
        </div>

        <div className={"pomo-drawer" + (showSettings ? " open" : "")}>
          <div className="pomo-drawer-in">
            <div className="pomo-settings">
              <label className="pomo-row">
                집중 시간 (분)
                <input
                  type="number"
                  min="1"
                  max="180"
                  defaultValue={cfg.focus}
                  onBlur={(e) => changeMinutes("focus", 180, e)}
                  tabIndex={open && showSettings ? 0 : -1}
                />
              </label>
              <label className="pomo-row">
                짧은 휴식 (분)
                <input
                  type="number"
                  min="1"
                  max="60"
                  defaultValue={cfg.short}
                  onBlur={(e) => changeMinutes("short", 60, e)}
                  tabIndex={open && showSettings ? 0 : -1}
                />
              </label>
              <label className="pomo-row">
                긴 휴식 (분)
                <input
                  type="number"
                  min="1"
                  max="90"
                  defaultValue={cfg.long}
                  onBlur={(e) => changeMinutes("long", 90, e)}
                  tabIndex={open && showSettings ? 0 : -1}
                />
              </label>
              <label className="pomo-row">
                다음 타이머 자동 시작
                <span className="pomo-switch">
                  <input
                    type="checkbox"
                    checked={cfg.auto}
                    onChange={(e) => changeFlag("auto", e.target.checked)}
                    tabIndex={open && showSettings ? 0 : -1}
                  />
                  <span />
                </span>
              </label>
              <label className="pomo-row">
                알림 소리
                <span className="pomo-switch">
                  <input
                    type="checkbox"
                    checked={cfg.sound}
                    onChange={(e) => changeFlag("sound", e.target.checked)}
                    tabIndex={open && showSettings ? 0 : -1}
                  />
                  <span />
                </span>
              </label>
              <p className="pomo-hint">멈춰 있을 때 현재 모드의 시간을 바꾸면 바로 적용돼요.</p>
            </div>
          </div>
        </div>
      </section>

      <button
        type="button"
        ref={pillRef}
        className={"pomo-pill" + (running ? " running" : "")}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "뽀모도로 타이머 접기" : "뽀모도로 타이머 열기"}
      >
        <svg viewBox="0 0 36 36" className="pomo-mini" aria-hidden="true">
          <circle cx="18" cy="18" r="15" className="pomo-mini-track" />
          <circle
            cx="18"
            cy="18"
            r="15"
            className="pomo-mini-prog"
            style={{ strokeDasharray: MINI, strokeDashoffset: miniOffset }}
          />
        </svg>
        <span className="pomo-pill-text">{running || started ? text : "집중 타이머"}</span>
      </button>
    </div>
  );
}
