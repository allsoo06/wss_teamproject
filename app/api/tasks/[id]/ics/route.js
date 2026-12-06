import { getTasksCollection } from "@/lib/mongodb";
import { handle, requireUser, HttpError } from "@/lib/http";
import { toObjectId } from "@/lib/tasks";
import { buildIcs } from "@/lib/ics";

// 과제 하나만 .ics 로 내려받기
export const GET = handle(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const col = await getTasksCollection();
  const doc = await col.findOne({ _id: toObjectId(id), memberIds: user.id });
  if (!doc) throw new HttpError(404, "과제를 찾을 수 없어요");
  return new Response(buildIcs([{ ...doc, _id: String(doc._id) }]), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="task-${id}.ics"`,
    },
  });
});
