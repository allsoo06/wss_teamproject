"use client";

import { useState } from "react";
import { api, stars } from "@/lib/client";
import { CATEGORIES } from "@/lib/constants";
import { ddayInfo, toYMD } from "@/lib/dates";
import { analyzeRisk, progressOf } from "@/lib/risk";
import SubtaskRow from "@/components/SubtaskRow";

const CAT_ICONS = { 보고서: "📝", 코딩: "💻", 발표: "🎤", 시험: "📚", 실습: "🧪", 기타: "📌" };

export default function TaskCard({ task, onChange, onRemove, onError }) {
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: task.title, dueDate: task.dueDate, category: task.category });
  const [newSub, setNewSub] = useState(null);
  const [shareUrl, setShareUrl] = useState("");

  const pct = progressOf(task);
  const dd = ddayInfo(task.dueDate);
  const risk = analyzeRisk(task);
  const isTeam = task.members.length > 1 || task.type === "팀플";

  async function patch(body) {
    setBusy(true);
    try {
      const updated = await api(`/api/tasks/${task._id}`, { method: "PATCH", body });
      onChange(updated);
      return true;
    } catch (e) {
      onError(String(e.message || e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function startEdit() {
    setDraft({ title: task.title, dueDate: task.dueDate, category: task.category });
    setEditing(true);
  }

  async function saveTask() {
    const ok = await patch({ op: "update_task", ...draft });
    if (ok) setEditing(false);
  }

  function startAdd() {
    const today = toYMD();
    const due = task.dueDate.slice(0, 10);
    setNewSub({ title: "", dueDate: due < today ? today : due, hours: 2 });
  }

  async function saveNewSub() {
    const ok = await patch({ op: "add_sub", ...newSub, hours: Number(newSub.hours) });
    if (ok) setNewSub(null);
  }

  async function makeLink() {
    try {
      const { token } = await api(`/api/tasks/${task._id}/share`, { method: "POST" });
      const url = `${window.location.origin}/join?token=${token}`;
      setShareUrl(url);
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        // 클립보드 권한이 없으면 아래 입력창에서 직접 복사
      }
      onChange({ ...task, shareToken: token });
    } catch (e) {
      onError(String(e.message || e));
    }
  }

  async function revokeLink() {
    try {
      await api(`/api/tasks/${task._id}/share`, { method: "DELETE" });
      setShareUrl("");
      onChange({ ...task, shareToken: null });
    } catch (e) {
      onError(String(e.message || e));
    }
  }

  async function remove() {
    const msg = task.isOwner ? "이 과제를 삭제할까요?" : "이 팀 과제에서 나갈까요?";
    if (!window.confirm(msg)) return;
    try {
      await api(`/api/tasks/${task._id}`, { method: "DELETE" });
      onRemove(task._id);
    } catch (e) {
      onError(String(e.message || e));
    }
  }

  return (
    <article className="card task">
      {editing ? (
        <div className="edit-box">
          <input
            className="in grow"
            value={draft.title}
            maxLength={80}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
          <input
            className="in"
            type="datetime-local"
            value={draft.dueDate}
            onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
          />
          <select className="in" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <button type="button" className="btn small" disabled={busy || !draft.dueDate} onClick={saveTask}>
            저장
          </button>
          <button type="button" className="btn small ghost" onClick={() => setEditing(false)}>
            취소
          </button>
        </div>
      ) : (
        <div className="row">
          <div className="head">
            <span className="cat-ico" data-cat={task.category} aria-hidden="true">
              {CAT_ICONS[task.category] || "📌"}
            </span>
            <div>
              <h2>{task.title}</h2>
              <p className="sub">
                마감 {task.dueDate.replace("T", " ")}
                {task.submitMethod ? ` · ${task.submitMethod}` : ""}
              </p>
            </div>
          </div>
          <span className={`badge dd ${dd.tone}`}>{dd.label}</span>
        </div>
      )}

      <div className="chips">
        <span className="chip">{task.type}</span>
        <span className="chip cat" data-cat={task.category}>
          {task.category}
        </span>
        <span className="chip" title="난이도">
          난이도 {stars(task.difficulty)}
        </span>
        <span className="chip">예상 {task.estimatedHours}시간</span>
        <span className={`chip risk ${risk.level}`}>{risk.label}</span>
      </div>

      {task.tip && <p className="tip">💡 {task.tip}</p>}
      {(risk.level === "danger" || risk.level === "warn" || risk.level === "overdue") && (
        <p className={`risk-msg ${risk.level}`}>{risk.message}</p>
      )}

      <div className="bar">
        <div className="fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="sub">진행률 {pct}%</p>

      <ul className="subs">
        {task.subtasks.map((s, i) => (
          <SubtaskRow
            key={s.id || i}
            task={task}
            sub={s}
            isTeam={isTeam}
            busy={busy}
            patch={patch}
          />
        ))}
      </ul>

      {newSub ? (
        <div className="sub editing">
          <input
            className="in grow"
            placeholder="새 세부 일정"
            value={newSub.title}
            maxLength={80}
            onChange={(e) => setNewSub({ ...newSub, title: e.target.value })}
          />
          <input
            className="in"
            type="date"
            value={newSub.dueDate}
            onChange={(e) => setNewSub({ ...newSub, dueDate: e.target.value })}
          />
          <input
            className="in narrow"
            type="number"
            min={1}
            max={40}
            value={newSub.hours}
            onChange={(e) => setNewSub({ ...newSub, hours: e.target.value })}
            aria-label="예상 소요 시간"
          />
          <span className="unit">시간</span>
          <button
            type="button"
            className="btn small"
            disabled={busy || !newSub.title.trim() || !newSub.dueDate}
            onClick={saveNewSub}
          >
            추가
          </button>
          <button type="button" className="btn small ghost" onClick={() => setNewSub(null)}>
            취소
          </button>
        </div>
      ) : (
        <button type="button" className="btn small ghost" onClick={startAdd}>
          + 세부 일정 추가
        </button>
      )}

      {isTeam && (
        <p className="sub members">
          팀원: {task.members.map((m) => m.name).join(", ")}
        </p>
      )}

      <div className="actions">
        <button type="button" className="btn small ghost" onClick={startEdit}>
          과제 수정
        </button>
        <a className="btn small ghost" href={`/api/tasks/${task._id}/ics`}>
          캘린더 파일(.ics)
        </a>
        {task.isOwner && (
          <button type="button" className="btn small ghost" onClick={makeLink}>
            팀원 초대 링크
          </button>
        )}
        {task.isOwner && task.shareToken && (
          <button type="button" className="btn small ghost" onClick={revokeLink}>
            초대 해제
          </button>
        )}
        <button type="button" className="btn small ghost danger" onClick={remove}>
          {task.isOwner ? "삭제" : "나가기"}
        </button>
      </div>

      {shareUrl && (
        <div className="share-box">
          <input className="in grow" readOnly value={shareUrl} onFocus={(e) => e.target.select()} />
          <span className="sub">링크를 복사했어요. 팀원이 열고 로그인하면 참여돼요.</span>
        </div>
      )}
    </article>
  );
}
