import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { getRegionsForSource } from "@/lib/regions";
import { ObjectId } from "mongodb";

const SOURCE = process.env.NEXT_PUBLIC_SOURCE as "IHFC" | "MNNIT";

export async function GET() {
  try {
    const db = await getDb();
    const regions = getRegionsForSource(SOURCE);

    // All schools in this source's regions
    const allSchoolsInRegion = await db
      .collection("schools")
      .find({ region: { $in: regions } })
      .project({ _id: 1, region: 1 })
      .toArray();

    const schoolObjectIds = allSchoolsInRegion.map((s) => s._id);
    const schoolIdStrings = new Set(allSchoolsInRegion.map((s) => s._id.toString()));

    // Registered = school has a user linked to it
    const registeredUsers = await db
      .collection("users")
      .find({ schoolId: { $in: schoolObjectIds } })
      .project({ schoolId: 1 })
      .toArray();

    const registeredSchoolIdStrings = new Set(
      registeredUsers.map((u) => u.schoolId?.toString()).filter(Boolean)
    );
    const registeredCount = registeredSchoolIdStrings.size;
    const totalSchoolsInRegion = allSchoolsInRegion.length;
    const unregisteredCount = totalSchoolsInRegion - registeredCount;

    // Teachers stats (all schools in region, not just registered)
    const [teacherTotal, teacherApproved, teacherPending] = await Promise.all([
      db.collection("teachers").countDocuments({ schoolId: { $in: schoolObjectIds } }),
      db.collection("teachers").countDocuments({ schoolId: { $in: schoolObjectIds }, status: "approved" }),
      db.collection("teachers").countDocuments({ schoolId: { $in: schoolObjectIds }, status: "pending" }),
    ]);

    // Teachers per region
    const teachersByRegion = await db.collection("teachers").aggregate([
      { $match: { schoolId: { $in: schoolObjectIds } } },
      { $lookup: { from: "schools", localField: "schoolId", foreignField: "_id", as: "school" } },
      { $unwind: "$school" },
      { $group: { _id: "$school.region", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]).toArray();

    // Region stats for top regions table
    const regionMap = new Map<string, { total: number; schoolIds: string[] }>();
    for (const s of allSchoolsInRegion) {
      const r = s.region;
      if (!regionMap.has(r)) regionMap.set(r, { total: 0, schoolIds: [] });
      const entry = regionMap.get(r)!;
      entry.total++;
      entry.schoolIds.push(s._id.toString());
    }

    const topRegions = Array.from(regionMap.entries())
      .map(([region, data]) => {
        const registered = data.schoolIds.filter((id) => registeredSchoolIdStrings.has(id)).length;
        return { region, total: data.total, registered, rate: Math.round((registered / data.total) * 100) };
      })
      .sort((a, b) => b.registered - a.registered)
      .slice(0, 15);

    // Total schools across entire DB (for context)
    const totalAllSchools = await db.collection("schools").countDocuments();

    return NextResponse.json({
      source: SOURCE,
      allocatedRegions: regions,
      schools: {
        total: totalSchoolsInRegion,
        registered: registeredCount,
        unregistered: unregisteredCount,
        totalAllSchools,
      },
      teachers: { total: teacherTotal, approved: teacherApproved, pending: teacherPending },
      charts: {
        teachersByRegion: teachersByRegion.map((r) => ({ region: r._id, count: r.count })),
        teacherStatusBreakdown: [{ name: "Approved", value: teacherApproved }, { name: "Pending", value: teacherPending }],
        topRegions,
      },
      // pass schoolIdStrings for downstream use if needed
      _schoolIdStrings: [...schoolIdStrings],
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to fetch summary" }, { status: 500 });
  }
}
