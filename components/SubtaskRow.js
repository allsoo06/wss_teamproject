"use client";

import { useState } from "react";
import { googleCalUrl } from "@/lib/client";
import { toYMD } from "@/lib/dates";

export default function SubtaskRow({ task, sub, isTeam, busy, patch }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: sub.title, dueDate: sub.dueDate, hours: sub.hours || 2 });
  const late = !sub.done && sub.dueDate < toYMD();

  function startEdit() {
    setDraft({ title: sub.title, dueDate: sub.dueDate, hours: sub.hours || 2 });
    setEditing(true);
  }

  async function save() {
    const ok = await patch({
      op: "update_sub",
      subId: sub.id,
      title: draft.title,
      dueDate: draft.dueDate,
      hours: Number(draft.hours),
    });
    if (ok) setEditing(false);
  }

  if (editing) {
    return (
      <li className="sub editing">
        <input
          className="in grow"
          value={draft.title}
          maxLength={80}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
        <input
          className="in"
          type="date"
          value={draft.dueDate}
          onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
        />
        <input
          className="in narrow"
          type="number"
          min={1}
          max={40}
          value={draft.hours}
          onChange={(e) => setDraft({ ...draft, hours: e.target.value })}
          aria-label="예상 소요 시간"
        />
        <span className="unit">시간</span>
        <button type="button" className="btn small" disabled={busy || !draft.dueDate} onClick={save}>
          저장
        </button>
        <button type="button" className="btn small ghost" onClick={() => setEditing(false)}>
          취소
        </button>
      </li>
    );
  }

  return (
    <li className={`sub ${late ? "late" : ""}`}>
      <label className="sub-main">
        <input
          type="checkbox"
          checked={sub.done}
          disabled={busy}
          onChange={(e) => patch({ op: "toggle", subId: sub.id, done: e.target.checked })}
        />
        <span className={sub.done ? "done" : ""}>
          <span className="sub-date">{sub.dueDate.slice(5).replace("-", "/")}</span> {sub.title}
        </span>
      </label>
      <span className="sub-meta">{sub.hours || 2}시간</span>
      {isTeam && (
        <select
          className="assignee"
          value={sub.assignee?.id || ""}
          disabled={busy}
          onChange={(e) => patch({ op: "assign", subId: sub.id, assigneeId: e.target.value || null })}
          aria-label="담당자"
        >
          <option value="">담당자 없음</option>
          {task.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      )}
      <span className="sub-actions">
        <a className="icon-link" href={googleCalUrl(task, sub)} target="_blank" rel="noreferrer" title="구글 캘린더에 추가">
          📅
        </a>
        <button type="button" className="icon-btn" title="수정" onClick={startEdit}>
          ✏️
        </button>
        <button
          type="button"
          className="icon-btn"
          title="삭제"
          disabled={busy}
          onClick={() => patch({ op: "delete_sub", subId: sub.id })}
        >
          🗑️
        </button>
      </span>
    </li>
  );
}
