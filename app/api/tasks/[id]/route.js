import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getTasksCollection } from "@/lib/mongodb";
import { handle, requireUser, HttpError } from "@/lib/http";
import {
  publicTask,
  toObjectId,
  cleanText,
  cleanDue,
  cleanYMD,
  cleanHours,
} from "@/lib/tasks";
import { CATEGORIES } from "@/lib/constants";

// 과제/세부 일정 수정. body.op 로 어떤 수정인지 구분한다.
//  toggle      { subId, done }
//  update_task { title?, dueDate?, category? }
//  update_sub  { subId, title?, dueDate?, hours? }
//  add_sub     { title, dueDate, hours? }
//  delete_sub  { subId }
//  assign      { subId, assigneeId | null }   (팀 과제 담당자 지정)
export const PATCH = handle(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const _id = toObjectId(id);
  const body = await req.json();
  const col = await getTasksCollection();
  const filter = { _id, memberIds: user.id };
  const subFilter = [{ "s.id": String(body.subId) }];

  let update;
  let options;

  switch (body.op) {
    case "toggle": {
      update = { $set: { "subtasks.$[s].done": Boolean(body.done) } };
      options = { arrayFilters: subFilter };
      break;
    }
    case "update_task": {
      const set = {};
      if (body.title !== undefined) set.title = cleanText(body.title, 80, "제목 없음");
      if (body.dueDate !== undefined) set.dueDate = cleanDue(body.dueDate);
      if (body.category !== undefined && CATEGORIES.includes(body.category)) {
        set.category = body.category;
      }
      if (!Object.keys(set).length) throw new HttpError(400, "바꿀 내용이 없어요");
      update = { $set: set };
      break;
    }
    case "update_sub": {
      const set = {};
      if (body.title !== undefined) {
        set["subtasks.$[s].title"] = cleanText(body.title, 80, "세부 할 일");
      }
      if (body.dueDate !== undefined) set["subtasks.$[s].dueDate"] = cleanYMD(body.dueDate);
      if (body.hours !== undefined) set["subtasks.$[s].hours"] = cleanHours(body.hours);
      if (!Object.keys(set).length) throw new HttpError(400, "바꿀 내용이 없어요");
      update = { $set: set };
      options = { arrayFilters: subFilter };
      break;
    }
    case "add_sub": {
      update = {
        $push: {
          subtasks: {
            id: randomUUID(),
            title: cleanText(body.title, 80, "새 할 일"),
            dueDate: cleanYMD(body.dueDate),
            hours: cleanHours(body.hours),
            done: false,
            assignee: null,
          },
        },
      };
      break;
    }
    case "delete_sub": {
      update = { $pull: { subtasks: { id: String(body.subId) } } };
      break;
    }
    case "assign": {
      const task = await col.findOne(filter);
      if (!task) throw new HttpError(404, "과제를 찾을 수 없어요");
      let assignee = null;
      if (body.assigneeId) {
        const m = (task.members || []).find((x) => x.id === body.assigneeId);
        if (!m) throw new HttpError(400, "팀원이 아닌 사람은 담당자로 지정할 수 없어요");
        assignee = { id: m.id, name: m.name };
      }
      update = { $set: { "subtasks.$[s].assignee": assignee } };
      options = { arrayFilters: subFilter };
      break;
    }
    default:
      throw new HttpError(400, "알 수 없는 요청이에요");
  }

  const r = await col.updateOne(filter, update, options);
  if (!r.matchedCount) throw new HttpError(404, "과제를 찾을 수 없어요");
  const doc = await col.findOne({ _id });
  return NextResponse.json(publicTask(doc, user.id));
});

// 방장은 과제 삭제, 팀원은 팀에서 나가기
export const DELETE = handle(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const _id = toObjectId(id);
  const col = await getTasksCollection();
  const task = await col.findOne({ _id, memberIds: user.id });
  if (!task) throw new HttpError(404, "과제를 찾을 수 없어요");

  if (task.ownerId === user.id) {
    await col.deleteOne({ _id });
    return NextResponse.json({ ok: true, deleted: true });
  }

  await col.updateOne({ _id }, { $pull: { memberIds: user.id, members: { id: user.id } } });
  await col.updateOne(
    { _id },
    { $set: { "subtasks.$[s].assignee": null } },
    { arrayFilters: [{ "s.assignee.id": user.id }] }
  );
  return NextResponse.json({ ok: true, left: true });
});
