import { NextResponse } from "next/server";
import { getTtmsDb, TTMS_PROJECT_ID } from "@/lib/mongodb";

export async function GET() {
  try {
    const db = await getTtmsDb();
    const projectId = TTMS_PROJECT_ID;

    const entities = await db
      .collection("entities")
      .find({ projectId })
      .toArray();

    const entityIds = entities.map((e) => e.id);

    // Audience counts per entity
    const audienceCounts = await db
      .collection("audiences")
      .aggregate([
        { $match: { projectId, entityId: { $in: entityIds } } },
        { $group: { _id: "$entityId", total: { $sum: 1 } } },
      ])
      .toArray();
    const audienceMap = new Map(audienceCounts.map((a) => [a._id, a.total]));

    // Attendance counts per entity
    const attendanceCounts = await db
      .collection("attendances")
      .aggregate([
        { $match: { projectId, entityId: { $in: entityIds } } },
        { $group: { _id: "$entityId", total: { $sum: 1 }, present: { $sum: { $cond: [{ $eq: ["$status", "present"] }, 1, 0] } } } },
      ])
      .toArray();
    const attendanceMap = new Map(attendanceCounts.map((a) => [a._id, a]));

    // Feedback response counts per entity
    const feedbackCounts = await db
      .collection("audiencefeedbackresponses")
      .aggregate([
        { $match: { projectId, entityId: { $in: entityIds } } },
        { $group: { _id: "$entityId", total: { $sum: 1 } } },
      ])
      .toArray();
    const feedbackMap = new Map(feedbackCounts.map((f) => [f._id, f.total]));

    const batches = entities.map((e) => {
      const att = attendanceMap.get(e.id);
      return {
        id: e.id,
        name: e.name,
        description: e.description,
        status: e.status,
        dates: e.dates,
        location: e.location,
        assignedMembers: e.assignedMembers,
        metrics: e.metrics,
        attendanceConfig: e.attendanceConfig,
        audienceCount: audienceMap.get(e.id) ?? 0,
        attendanceTotal: att?.total ?? 0,
        attendancePresent: att?.present ?? 0,
        feedbackCount: feedbackMap.get(e.id) ?? 0,
      };
    });

    return NextResponse.json({ batches });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to fetch batches" }, { status: 500 });
  }
}
