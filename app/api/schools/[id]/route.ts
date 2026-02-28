import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = await getDb();

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const oid = new ObjectId(id);

    const school = await db.collection("schools").findOne({ _id: oid });
    if (!school) {
      return NextResponse.json({ error: "School not found" }, { status: 404 });
    }

    const user = await db.collection("users").findOne({ schoolId: oid });

    const teachers = await db
      .collection("teachers")
      .find({ schoolId: oid })
      .toArray();

    // Get admin names for approvedBy
    const adminIds = [
      ...new Set(teachers.map((t) => t.approvedBy?.toString()).filter(Boolean)),
    ]
      .filter((id) => ObjectId.isValid(id!))
      .map((id) => new ObjectId(id!));

    const admins = await db
      .collection("admins")
      .find({ _id: { $in: adminIds } })
      .project({ password: 0 })
      .toArray();

    const adminMap = new Map(admins.map((a) => [a._id.toString(), a.name]));

    return NextResponse.json({
      school: {
        _id: school._id.toString(),
        kvCode: school.kvCode,
        kvName: school.kvName,
        region: school.region,
        state: school.state,
        district: school.district,
        contactNumber: school.contactNumber,
        email: school.email,
      },
      user: user
        ? {
            email: user.email,
            contactNumber: user.contactNumber,
            isVerified: user.isVerified,
            createdAt: user.createdAt,
          }
        : null,
      teachers: teachers.map((t) => ({
        _id: t._id.toString(),
        name: t.name,
        gender: t.gender,
        mobileNumber: t.mobileNumber,
        email: t.email,
        dateOfBirth: t.dateOfBirth,
        designation: t.designation,
        isCustomDesignation: t.isCustomDesignation,
        status: t.status,
        approvedBy: t.approvedBy ? adminMap.get(t.approvedBy.toString()) ?? null : null,
        approvedAt: t.approvedAt,
        createdAt: t.createdAt,
      })),
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to fetch school detail" }, { status: 500 });
  }
}
