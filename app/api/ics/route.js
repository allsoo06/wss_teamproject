import { getTasksCollection } from "@/lib/mongodb";
import { handle, requireUser } from "@/lib/http";
import { buildIcs } from "@/lib/ics";

// 내 모든 과제를 한 번에 .ics 로 내려받기 (구글/애플 캘린더에서 가져오기)
export const GET = handle(async () => {
  const user = await requireUser();
  const col = await getTasksCollection();
  const docs = await col.find({ memberIds: user.id }).sort({ dueDate: 1 }).toArray();
  const tasks = docs.map((d) => ({ ...d, _id: String(d._id) }));
  return new Response(buildIcs(tasks), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ai-task-manager.ics"',
    },
  });
});
