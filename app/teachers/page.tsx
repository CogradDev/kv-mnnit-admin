import { getDb } from "@/lib/mongodb";
import { getRegionsForSource } from "@/lib/regions";
import { TeachersClient } from "./TeachersClient";

const SOURCE = process.env.NEXT_PUBLIC_SOURCE as "IHFC" | "MNNIT";

async function getFilterOptions() {
  const db = await getDb();
  const allocatedRegions = getRegionsForSource(SOURCE);

  const schools = await db
    .collection("schools")
    .find({ region: { $in: allocatedRegions } })
    .project({ _id: 1 })
    .toArray();

  const designations = await db
    .collection("teachers")
    .distinct("designation", { schoolId: { $in: schools.map((s) => s._id) } });

  return { designations: designations.sort(), regions: allocatedRegions };
}

export default async function TeachersPage() {
  const { designations, regions } = await getFilterOptions();

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Teachers</h1>
        <p className="text-sm text-gray-500 mt-1">
          All teachers submitted by schools in {SOURCE} allocated regions
        </p>
      </div>
      <TeachersClient initialDesignations={designations} initialRegions={regions} />
    </div>
  );
}
