import { NextRequest, NextResponse } from "next/server";
import { getTtmsDb, TTMS_PROJECT_ID } from "@/lib/mongodb";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = await getTtmsDb();
    const projectId = TTMS_PROJECT_ID;

    // Get entity
    const entity = await db.collection("entities").findOne({ id, projectId });
    if (!entity) {
      return NextResponse.json({ error: "Batch not found" }, { status: 404 });
    }

    // Collect all trainer UUIDs from the entity
    const trainerIds = [
      ...(entity.assignedMembers?.leadTrainerIds ?? []),
      ...(entity.assignedMembers?.substituteTrainerIds ?? []),
      ...(entity.assignedMembers?.logisticsIds ?? []),
    ];

    const trainerDocs = await db
      .collection("users")
      .find({ id: { $in: trainerIds } })
      .project({ passwordHash: 0, refreshTokenVersion: 0 })
      .toArray();

    // Tag each trainer with their role
    const leadSet = new Set(entity.assignedMembers?.leadTrainerIds ?? []);
    const subSet = new Set(entity.assignedMembers?.substituteTrainerIds ?? []);
    const logSet = new Set(entity.assignedMembers?.logisticsIds ?? []);

    const trainers = trainerDocs.map((u) => ({
      id: u.id,
      name: `${u.profile?.firstName ?? ""} ${u.profile?.lastName ?? ""}`.trim(),
      email: u.email,
      phone: u.profile?.phone ?? null,
      role: leadSet.has(u.id)
        ? "Lead Trainer"
        : subSet.has(u.id)
        ? "Substitute Trainer"
        : logSet.has(u.id)
        ? "Logistics"
        : "Staff",
      status: u.status,
      lastLoginAt: u.lastLoginAt,
    }));

    // Get audiences (teachers)
    const audiences = await db
      .collection("audiences")
      .find({ entityId: id, projectId })
      .toArray();

    const audienceIds = audiences.map((a) => a.id);

    // Attendance summary per audience
    const attendanceDocs = await db
      .collection("attendances")
      .find({ entityId: id, projectId })
      .toArray();

    const attByAudience = new Map<string, { present: number; absent: number }>();
    for (const a of attendanceDocs) {
      const curr = attByAudience.get(a.audienceId) ?? { present: 0, absent: 0 };
      if (a.status === "present") curr.present++;
      else curr.absent++;
      attByAudience.set(a.audienceId, curr);
    }

    // Feedback responses per audience
    const feedbackDocs = await db
      .collection("audiencefeedbackresponses")
      .find({ entityId: id, projectId })
      .toArray();

    const fbByAudience = new Map<string, { pre: boolean; post: boolean }>();
    for (const f of feedbackDocs) {
      const curr = fbByAudience.get(f.audienceId) ?? { pre: false, post: false };
      if (f.type === "pre_training") curr.pre = true;
      if (f.type === "post_training") curr.post = true;
      fbByAudience.set(f.audienceId, curr);
    }

    // Build per-teacher attendance date breakdown
    const attDatesByAudience = new Map<string, { date: string; session: string; status: string }[]>();
    for (const a of attendanceDocs) {
      const list = attDatesByAudience.get(a.audienceId) ?? [];
      list.push({
        date: a.date ?? "",
        session: a.session ?? "",
        status: a.status ?? "",
      });
      attDatesByAudience.set(a.audienceId, list);
    }

    const teachers = audiences.map((a) => {
      const att = attByAudience.get(a.id) ?? { present: 0, absent: 0 };
      const fb = fbByAudience.get(a.id) ?? { pre: false, post: false };
      const dates = attDatesByAudience.get(a.id) ?? [];
      dates.sort((x, y) => (x.date > y.date ? 1 : -1));
      return {
        id: a.id,
        name: a.profile?.fullName ?? "—",
        email: a.profile?.email ?? "—",
        phone: a.profile?.phone ?? null,
        status: a.status,
        preFeedback: fb.pre,
        postFeedback: fb.post,
        attendance: att,
        attendanceDates: dates,
        createdAt: a.createdAt,
      };
    });

    // Feedback analytics for the entity
    const feedbackTemplateAssignments = await db
      .collection("feedbacktemplateassignments")
      .find({ entityId: id, projectId })
      .toArray();

    const templateIds = feedbackTemplateAssignments.map((a) => a.templateId);
    const templates = await db
      .collection("audiencefeedbacktemplates")
      .find({ id: { $in: templateIds } })
      .toArray();

    const allFeedbackResponses = await db
      .collection("audiencefeedbackresponses")
      .find({ entityId: id, projectId })
      .toArray();

    // Build analytics per template type
    const analytics = templates.map((tmpl) => {
      const responses = allFeedbackResponses.filter(
        (r) => r.templateId === tmpl.id
      );
      const totalAudience = audienceIds.length;
      const completionRate =
        totalAudience > 0
          ? Math.round((responses.length / totalAudience) * 100)
          : 0;

      // Per-question analytics
      const questionStats = (tmpl.items ?? []).map(
        (item: { id: string; question: string; type: string }) => {
          const answers = responses
            .map((r) => r.responses?.find((resp: { itemId: string; value: unknown }) => resp.itemId === item.id))
            .filter(Boolean);
          const answeredCount = answers.length;
          const sampleAnswers = answers
            .slice(0, 5)
            .map((a) => (typeof a?.value === "string" ? a.value : null))
            .filter(Boolean);

          return {
            itemId: item.id,
            question: item.question,
            type: item.type,
            answeredCount,
            sampleAnswers,
          };
        }
      );

      return {
        templateId: tmpl.id,
        templateName: tmpl.name,
        type: tmpl.type,
        totalResponses: responses.length,
        totalAudience,
        completionRate,
        questionStats,
      };
    });

    // Daily attendance breakdown (for the batch-level day-by-day table)
    const dailyMap = new Map<string, { date: string; session: string; present: number; absent: number }>();
    for (const a of attendanceDocs) {
      const key = `${a.date ?? ""}__${a.session ?? ""}`;
      const entry = dailyMap.get(key) ?? { date: a.date ?? "", session: a.session ?? "", present: 0, absent: 0 };
      if (a.status === "present") entry.present++;
      else entry.absent++;
      dailyMap.set(key, entry);
    }
    const dailyAttendance = Array.from(dailyMap.values())
      .sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0))
      .map((d) => ({
        date: d.date,
        session: d.session,
        present: d.present,
        absent: d.absent,
        total: audiences.length,
      }));

    // Overall attendance stats
    const totalPresent = attendanceDocs.filter((a) => a.status === "present").length;
    const totalAttendance = attendanceDocs.length;
    const preFeedbackCount = allFeedbackResponses.filter((r) => r.type === "pre_training").length;
    const postFeedbackCount = allFeedbackResponses.filter((r) => r.type === "post_training").length;

    return NextResponse.json({
      entity: {
        id: entity.id,
        name: entity.name,
        description: entity.description,
        status: entity.status,
        dates: entity.dates,
        location: entity.location,
        metrics: entity.metrics,
        attendanceConfig: entity.attendanceConfig,
      },
      trainers,
      teachers,
      analytics,
      dailyAttendance,
      summary: {
        totalTeachers: teachers.length,
        totalAttendance,
        totalPresent,
        preFeedbackCount,
        postFeedbackCount,
      },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to fetch batch detail" }, { status: 500 });
  }
}
