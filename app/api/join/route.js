import { NextResponse } from "next/server";
import { getTasksCollection } from "@/lib/mongodb";
import { handle, requireUser, HttpError } from "@/lib/http";

const MAX_MEMBERS = 8;

// 초대 링크로 들어온 사람을 팀원으로 추가
export const POST = handle(async (req) => {
  const user = await requireUser();
  const { token } = await req.json();
  if (typeof token !== "string" || token.length < 16) {
    throw new HttpError(400, "잘못된 초대 링크예요");
  }

  const col = await getTasksCollection();
  const task = await col.findOne({ shareToken: token });
  if (!task) throw new HttpError(404, "만료되었거나 없는 초대 링크예요");

  if (task.memberIds.includes(user.id)) {
    return NextResponse.json({ ok: true, title: task.title, already: true });
  }
  if (task.memberIds.length >= MAX_MEMBERS) {
    throw new HttpError(400, `팀원이 가득 찼어요 (최대 ${MAX_MEMBERS}명)`);
  }

  await col.updateOne(
    { _id: task._id, shareToken: token },
    {
      $addToSet: { memberIds: user.id },
      $push: { members: { id: user.id, name: user.name, image: user.image } },
    }
  );
  return NextResponse.json({ ok: true, title: task.title });
});
