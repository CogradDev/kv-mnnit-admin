import {
  School,
  GraduationCap,
  CheckCircle2,
  Clock,
  Building2,
  MapPin,
} from "lucide-react";
import { StatsCard } from "@/components/StatsCard";
import { DashboardCharts } from "@/components/DashboardCharts";
import { getDb } from "@/lib/mongodb";
import { getRegionsForSource } from "@/lib/regions";
import { ObjectId } from "mongodb";

const SOURCE = process.env.NEXT_PUBLIC_SOURCE as "IHFC" | "MNNIT";

async function getSummaryData() {
  const db = await getDb();
  const regions = getRegionsForSource(SOURCE);

  // All schools in allocated regions
  const allSchools = await db
    .collection("schools")
    .find({ region: { $in: regions } })
    .project({ _id: 1, region: 1 })
    .toArray();

  const schoolObjectIds = allSchools.map((s) => s._id);
  const totalSchoolsInRegion = allSchools.length;

  // Registered = has a user linked
  const registeredUsers = await db
    .collection("users")
    .find({ schoolId: { $in: schoolObjectIds } })
    .project({ schoolId: 1 })
    .toArray();

  const registeredIdStrings = new Set(
    registeredUsers.map((u) => u.schoolId?.toString()).filter(Boolean)
  );
  const registeredCount = registeredIdStrings.size;

  const [teacherTotal, teacherApproved, teacherPending] = await Promise.all([
    db.collection("teachers").countDocuments({ schoolId: { $in: schoolObjectIds } }),
    db.collection("teachers").countDocuments({ schoolId: { $in: schoolObjectIds }, status: "approved" }),
    db.collection("teachers").countDocuments({ schoolId: { $in: schoolObjectIds }, status: "pending" }),
  ]);

  const teachersByRegion = await db.collection("teachers").aggregate([
    { $match: { schoolId: { $in: schoolObjectIds } } },
    { $lookup: { from: "schools", localField: "schoolId", foreignField: "_id", as: "school" } },
    { $unwind: "$school" },
    { $group: { _id: "$school.region", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]).toArray();

  // Region breakdown
  const regionMap = new Map<string, { total: number; ids: string[] }>();
  for (const s of allSchools) {
    if (!regionMap.has(s.region)) regionMap.set(s.region, { total: 0, ids: [] });
    const e = regionMap.get(s.region)!;
    e.total++;
    e.ids.push(s._id.toString());
  }

  const topRegions = Array.from(regionMap.entries())
    .map(([region, data]) => {
      const registered = data.ids.filter((id) => registeredIdStrings.has(id)).length;
      return { region, total: data.total, registered, rate: Math.round((registered / data.total) * 100) };
    })
    .sort((a, b) => b.registered - a.registered);

  return {
    allocatedRegions: regions,
    schools: { total: totalSchoolsInRegion, registered: registeredCount, unregistered: totalSchoolsInRegion - registeredCount },
    teachers: { total: teacherTotal, approved: teacherApproved, pending: teacherPending },
    charts: {
      teachersByRegion: teachersByRegion.map((r) => ({ region: r._id, count: r.count })),
      teacherStatusBreakdown: [{ name: "Approved", value: teacherApproved }, { name: "Pending", value: teacherPending }],
      topRegions,
    },
  };
}

export default async function DashboardPage() {
  const data = await getSummaryData();

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">
          KV Teacher Training — {SOURCE} Program
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {data.allocatedRegions.map((r) => (
            <span key={r} className="flex items-center gap-1 text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full">
              <MapPin className="h-3 w-3" /> {r}
            </span>
          ))}
        </div>
      </div>

      {/* Schools Stats */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Schools</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatsCard
            title="Total Schools (in Regions)"
            value={data.schools.total.toLocaleString()}
            icon={Building2}
            iconColor="text-gray-600"
            subtitle={`Across ${data.allocatedRegions.length} allocated regions`}
          />
          <StatsCard
            title="Registered Schools"
            value={data.schools.registered.toLocaleString()}
            icon={School}
            iconColor="text-green-600"
            trend={{ label: `${Math.round((data.schools.registered / data.schools.total) * 100)}% registration rate`, color: "text-green-600" }}
          />
          <StatsCard
            title="Not Registered"
            value={data.schools.unregistered.toLocaleString()}
            icon={School}
            iconColor="text-red-400"
            subtitle="Schools yet to register"
          />
        </div>
      </div>

      {/* Teachers Stats */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Teachers</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatsCard
            title="Total Teachers"
            value={data.teachers.total.toLocaleString()}
            icon={GraduationCap}
            iconColor="text-purple-600"
            subtitle="Submitted for training"
          />
          <StatsCard
            title="Approved"
            value={data.teachers.approved.toLocaleString()}
            icon={CheckCircle2}
            iconColor="text-green-600"
            trend={{ label: `${Math.round((data.teachers.approved / Math.max(data.teachers.total, 1)) * 100)}% approved`, color: "text-green-600" }}
          />
          <StatsCard
            title="Pending Review"
            value={data.teachers.pending.toLocaleString()}
            icon={Clock}
            iconColor="text-yellow-600"
            subtitle="Awaiting approval"
          />
        </div>
      </div>

      {/* Charts */}
      <DashboardCharts data={data.charts} />
    </div>
  );
}
