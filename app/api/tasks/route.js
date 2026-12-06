import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getTasksCollection } from "@/lib/mongodb";
import { handle, requireUser } from "@/lib/http";
import { publicTask } from "@/lib/tasks";
import { kstToday, normalizeTask } from "@/lib/analyze";

// 내가 만든 과제 + 초대받아 참여한 팀 과제
export const GET = handle(async () => {
  const user = await requireUser();
  const col = await getTasksCollection();
  const docs = await col.find({ memberIds: user.id }).sort({ dueDate: 1 }).toArray();
  return NextResponse.json(docs.map((d) => publicTask(d, user.id)));
});

export const POST = handle(async (req) => {
  const user = await requireUser();
  const body = await req.json();
  const { ymd } = kstToday();
  const clean = normalizeTask(body, ymd);

  const doc = {
    ...clean,
    subtasks: clean.subtasks.map((s) => ({
      id: randomUUID(),
      title: s.title,
      dueDate: s.dueDate,
      hours: s.hours,
      done: false,
      assignee: null,
    })),
    ownerId: user.id,
    memberIds: [user.id],
    members: [{ id: user.id, name: user.name, image: user.image }],
    shareToken: null,
    createdAt: new Date(),
  };

  const col = await getTasksCollection();
  const r = await col.insertOne(doc);
  return NextResponse.json(publicTask({ ...doc, _id: r.insertedId }, user.id));
});
