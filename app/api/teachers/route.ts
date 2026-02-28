import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { getRegionsForSource } from "@/lib/regions";
import { ObjectId } from "mongodb";

const SOURCE = process.env.NEXT_PUBLIC_SOURCE as "IHFC" | "MNNIT";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const designation = searchParams.get("designation") || "";
    const region = searchParams.get("region") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");

    const db = await getDb();
    const allocatedRegions = getRegionsForSource(SOURCE);

    // Get school IDs for the allocated regions (optionally filtered by one region)
    const regionFilter = region ? [region] : allocatedRegions;
    const schools = await db
      .collection("schools")
      .find({ region: { $in: regionFilter } })
      .project({ _id: 1 })
      .toArray();

    const schoolObjectIds = schools.map((s) => s._id);

    const teacherFilter: Record<string, unknown> = {
      schoolId: { $in: schoolObjectIds },
    };
    if (status) teacherFilter.status = status;
    if (designation) teacherFilter.designation = { $regex: `^${designation}$`, $options: "i" };
    if (search) {
      teacherFilter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { mobileNumber: { $regex: search, $options: "i" } },
      ];
    }

    const total = await db.collection("teachers").countDocuments(teacherFilter);

    const teachers = await db
      .collection("teachers")
      .find(teacherFilter)
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    // Lookup school names
    const teacherSchoolIds = [...new Set(teachers.map((t) => t.schoolId?.toString()).filter(Boolean))];
    const schoolDocs = await db
      .collection("schools")
      .find({
        _id: { $in: teacherSchoolIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id)) },
      })
      .project({ _id: 1, kvName: 1, region: 1 })
      .toArray();
    const schoolMap = new Map(schoolDocs.map((s) => [s._id.toString(), s]));

    // Lookup admin names
    const adminIds = [...new Set(
      teachers.map((t) => t.approvedBy?.toString()).filter((id) => id && ObjectId.isValid(id))
    )].map((id) => new ObjectId(id!));
    const admins = await db.collection("admins").find({ _id: { $in: adminIds } }).project({ _id: 1, name: 1 }).toArray();
    const adminMap = new Map(admins.map((a) => [a._id.toString(), a.name]));

    // Distinct designations within allocated regions
    const allRegionSchoolIds = await db
      .collection("schools")
      .find({ region: { $in: allocatedRegions } })
      .project({ _id: 1 })
      .toArray();
    const designations = await db
      .collection("teachers")
      .distinct("designation", { schoolId: { $in: allRegionSchoolIds.map((s) => s._id) } });

    return NextResponse.json({
      teachers: teachers.map((t) => ({
        _id: t._id.toString(),
        name: t.name,
        gender: t.gender,
        mobileNumber: t.mobileNumber,
        email: t.email,
        dateOfBirth: t.dateOfBirth,
        designation: t.designation,
        schoolId: t.schoolId?.toString(),
        schoolName: schoolMap.get(t.schoolId?.toString())?.kvName ?? "—",
        region: schoolMap.get(t.schoolId?.toString())?.region ?? "—",
        status: t.status,
        approvedBy: t.approvedBy ? adminMap.get(t.approvedBy.toString()) ?? null : null,
        approvedAt: t.approvedAt,
        createdAt: t.createdAt,
      })),
      total,
      page,
      limit,
      designations: designations.sort(),
      regions: allocatedRegions,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to fetch teachers" }, { status: 500 });
  }
}
