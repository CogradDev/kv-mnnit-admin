import Link from "next/link";
import { getTtmsDb, TTMS_PROJECT_ID } from "@/lib/mongodb";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/StatusBadge";
import {
  MapPin,
  Calendar,
  Users,
  ClipboardCheck,
  MessageSquare,
  ChevronRight,
} from "lucide-react";

async function getBatches() {
  const db = await getTtmsDb();
  const projectId = TTMS_PROJECT_ID;

  const entities = await db
    .collection("entities")
    .find({ projectId })
    .toArray();

  const entityIds = entities.map((e) => e.id);

  const audienceCounts = await db
    .collection("audiences")
    .aggregate([
      { $match: { projectId, entityId: { $in: entityIds } } },
      { $group: { _id: "$entityId", total: { $sum: 1 } } },
    ])
    .toArray();
  const audienceMap = new Map(audienceCounts.map((a) => [a._id, a.total]));

  // Count distinct teachers who attended (present at least once) per entity
  const attendanceCounts = await db
    .collection("attendances")
    .aggregate([
      { $match: { projectId, entityId: { $in: entityIds }, status: "present" } },
      {
        $group: {
          _id: { entityId: "$entityId", audienceId: "$audienceId" },
        },
      },
      {
        $group: {
          _id: "$_id.entityId",
          presentTeachers: { $sum: 1 },
        },
      },
    ])
    .toArray();
  const attendanceMap = new Map(attendanceCounts.map((a) => [a._id, a]));

  const feedbackCounts = await db
    .collection("audiencefeedbackresponses")
    .aggregate([
      { $match: { projectId, entityId: { $in: entityIds } } },
      { $group: { _id: "$entityId", total: { $sum: 1 } } },
    ])
    .toArray();
  const feedbackMap = new Map(feedbackCounts.map((f) => [f._id, f.total]));

  return entities.map((e) => {
    const att = attendanceMap.get(e.id);
    return {
      id: e.id,
      name: e.name,
      description: e.description,
      status: e.status,
      dates: e.dates,
      location: e.location,
      metrics: e.metrics,
      audienceCount: audienceMap.get(e.id) ?? 0,
      presentTeachers: att?.presentTeachers ?? 0,
      feedbackCount: feedbackMap.get(e.id) ?? 0,
    };
  });
}

function formatDate(date: string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default async function BatchesPage() {
  const batches = await getBatches();

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Training Batches</h1>
        <p className="text-sm text-gray-500 mt-1">
          MNNIT-KV-CS — STEM Capacity Building Workshop for KV Teachers
        </p>
      </div>

      {batches.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-gray-400">
            No batches found for this project.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {batches.map((batch) => (
            <Link key={batch.id} href={`/batches/${batch.id}`}>
              <Card className="hover:shadow-lg transition-all cursor-pointer border hover:border-blue-300 group">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <CardTitle className="text-base font-bold text-gray-900 group-hover:text-blue-700 transition-colors">
                        {batch.name}
                      </CardTitle>
                      {batch.description && batch.description !== batch.name && (
                        <p className="text-xs text-gray-500 mt-1">{batch.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={batch.status} />
                      <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-blue-500 transition-colors" />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Dates & Location */}
                  <div className="flex flex-wrap gap-3 text-sm text-gray-600">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-blue-500" />
                      {formatDate(batch.dates?.startDate)} — {formatDate(batch.dates?.endDate)}
                    </span>
                    {batch.location?.city && (
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-blue-500" />
                        {batch.location.city}, {batch.location.state}
                      </span>
                    )}
                  </div>

                  {/* Stats row */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-blue-50 rounded-lg p-3 text-center">
                      <Users className="h-4 w-4 text-blue-600 mx-auto mb-1" />
                      <div className="text-xl font-bold text-blue-700">
                        {batch.audienceCount}
                      </div>
                      <div className="text-xs text-blue-600">Teachers</div>
                    </div>
                    <div className="bg-green-50 rounded-lg p-3 text-center">
                      <ClipboardCheck className="h-4 w-4 text-green-600 mx-auto mb-1" />
                      <div className="text-xl font-bold text-green-700">
                        {batch.audienceCount > 0
                          ? Math.round((batch.presentTeachers / batch.audienceCount) * 100)
                          : 0}
                        <span className="text-xs font-normal text-green-500">%</span>
                      </div>
                      <div className="text-xs text-green-600">Attendance</div>
                    </div>
                    <div className="bg-purple-50 rounded-lg p-3 text-center">
                      <MessageSquare className="h-4 w-4 text-purple-600 mx-auto mb-1" />
                      <div className="text-xl font-bold text-purple-700">
                        {batch.feedbackCount}
                      </div>
                      <div className="text-xs text-purple-600">Feedbacks</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
