import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { getRegionsForSource } from "@/lib/regions";
import { ObjectId } from "mongodb";

const SOURCE = process.env.NEXT_PUBLIC_SOURCE as "IHFC" | "MNNIT";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const region = searchParams.get("region") || "";
    const state = searchParams.get("state") || "";
    const registered = searchParams.get("registered") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");

    const db = await getDb();
    const allocatedRegions = getRegionsForSource(SOURCE);

    // Build school filter — always restricted to allocated regions
    const schoolFilter: Record<string, unknown> = {
      region: { $in: region ? [region] : allocatedRegions },
    };
    if (search) schoolFilter.kvName = { $regex: search, $options: "i" };
    if (state) schoolFilter.state = state;

    const allSchools = await db.collection("schools").find(schoolFilter).toArray();

    // Build registered school set
    const allSchoolIds = allSchools.map((s) => s._id);
    const registeredUsers = await db
      .collection("users")
      .find({ schoolId: { $in: allSchoolIds } })
      .project({ schoolId: 1, email: 1, contactNumber: 1, isVerified: 1 })
      .toArray();

    const usersBySchool = new Map<string, { email: string; contactNumber: string; isVerified: boolean }>();
    const registeredSchoolIdStrings = new Set<string>();
    for (const u of registeredUsers) {
      const sid = u.schoolId?.toString();
      if (sid) {
        registeredSchoolIdStrings.add(sid);
        if (!usersBySchool.has(sid)) {
          usersBySchool.set(sid, { email: u.email, contactNumber: u.contactNumber, isVerified: u.isVerified });
        }
      }
    }

    // Apply registration filter
    let filtered = allSchools;
    if (registered === "yes") filtered = allSchools.filter((s) => registeredSchoolIdStrings.has(s._id.toString()));
    else if (registered === "no") filtered = allSchools.filter((s) => !registeredSchoolIdStrings.has(s._id.toString()));

    // Teacher and payment counts
    const validObjectIds = filtered
      .map((s) => s._id)
      .filter((id) => ObjectId.isValid(id.toString()));

    const teacherCounts = await db.collection("teachers").aggregate([
      { $match: { schoolId: { $in: validObjectIds } } },
      {
        $group: {
          _id: "$schoolId",
          total: { $sum: 1 },
          approved: { $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] } },
          pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
        },
      },
    ]).toArray();
    const teacherMap = new Map(teacherCounts.map((t) => [t._id.toString(), t]));

    const total = filtered.length;
    const paginated = filtered.slice((page - 1) * limit, page * limit);

    const schools = paginated.map((s) => {
      const sid = s._id.toString();
      const tc = teacherMap.get(sid);
      const user = usersBySchool.get(sid);
      return {
        _id: sid,
        kvCode: s.kvCode,
        kvName: s.kvName,
        region: s.region,
        state: s.state,
        district: s.district,
        isRegistered: registeredSchoolIdStrings.has(sid),
        userEmail: user?.email ?? null,
        userContact: user?.contactNumber ?? null,
        userVerified: user?.isVerified ?? null,
        teachers: { total: tc?.total ?? 0, approved: tc?.approved ?? 0, pending: tc?.pending ?? 0 },
      };
    });

    const states = await db.collection("schools").distinct("state", { region: { $in: allocatedRegions } });

    return NextResponse.json({
      schools,
      total,
      page,
      limit,
      regions: allocatedRegions,
      states: states.sort(),
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to fetch schools" }, { status: 500 });
  }
}
