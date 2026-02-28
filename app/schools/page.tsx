import { getDb } from "@/lib/mongodb";
import { getRegionsForSource } from "@/lib/regions";
import { SchoolsClient } from "./SchoolsClient";

const SOURCE = process.env.NEXT_PUBLIC_SOURCE as "IHFC" | "MNNIT";

async function getFilterOptions() {
  const db = await getDb();
  const allocatedRegions = getRegionsForSource(SOURCE);
  const states = await db.collection("schools").distinct("state", { region: { $in: allocatedRegions } });
  return { regions: allocatedRegions, states: states.sort() };
}

export default async function SchoolsPage() {
  const { regions, states } = await getFilterOptions();

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Schools</h1>
        <p className="text-sm text-gray-500 mt-1">
          All KV schools in {SOURCE} allocated regions — registered and unregistered
        </p>
      </div>
      <SchoolsClient regions={regions} states={states} />
    </div>
  );
}
