import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getTasksCollection } from "@/lib/mongodb";
import { handle, requireUser, HttpError } from "@/lib/http";
import { toObjectId } from "@/lib/tasks";

// 팀원 초대 링크 만들기 (방장만). 이미 있으면 같은 토큰을 돌려준다.
export const POST = handle(async (req, ctx) => {
  const user = await requireUser();
  const _id = toObjectId((await ctx.params).id);
  const col = await getTasksCollection();
  const task = await col.findOne({ _id, ownerId: user.id });
  if (!task) throw new HttpError(404, "방장만 초대 링크를 만들 수 있어요");

  let token = task.shareToken;
  if (!token) {
    token = randomBytes(16).toString("hex");
    await col.updateOne({ _id }, { $set: { shareToken: token } });
  }
  return NextResponse.json({ token });
});

// 초대 링크 해제 (이미 참여한 팀원은 그대로 남는다)
export const DELETE = handle(async (req, ctx) => {
  const user = await requireUser();
  const _id = toObjectId((await ctx.params).id);
  const col = await getTasksCollection();
  const r = await col.updateOne({ _id, ownerId: user.id }, { $set: { shareToken: null } });
  if (!r.matchedCount) throw new HttpError(404, "방장만 초대 링크를 해제할 수 있어요");
  return NextResponse.json({ ok: true });
});
