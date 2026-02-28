import { notFound } from "next/navigation";
import Link from "next/link";
import { getTtmsDb, TTMS_PROJECT_ID } from "@/lib/mongodb";
import { generateSasUrl } from "@/lib/azure";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Users,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  BarChart3,
  UserCheck,
  Sun,
  Video,
  ExternalLink,
} from "lucide-react";
import { TeacherDetailModal, TeacherDetail } from "@/components/TeacherDetailModal";

async function getBatchDetail(id: string) {
  const db = await getTtmsDb();
  const projectId = TTMS_PROJECT_ID;

  const entity = await db.collection("entities").findOne({ id, projectId });
  if (!entity) return null;

  // Trainers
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

  const leadSet = new Set(entity.assignedMembers?.leadTrainerIds ?? []);
  const subSet = new Set(entity.assignedMembers?.substituteTrainerIds ?? []);
  const logSet = new Set(entity.assignedMembers?.logisticsIds ?? []);

  const trainers = trainerDocs.map((u) => ({
    id: u.id,
    name: `${u.profile?.firstName ?? ""} ${u.profile?.lastName ?? ""}`.trim() || u.email,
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
  }));

  // Audiences
  const audiences = await db
    .collection("audiences")
    .find({ entityId: id, projectId })
    .toArray();

  const audienceIds = audiences.map((a) => a.id);

  // Attendance per audience
  const attendanceDocs = await db
    .collection("attendances")
    .find({ entityId: id, projectId })
    .toArray();

  const attByAudience = new Map<string, { present: number; absent: number }>();
  const attDatesByAudience = new Map<string, { date: string; session: string; status: string }[]>();
  for (const a of attendanceDocs) {
    const curr = attByAudience.get(a.audienceId) ?? { present: 0, absent: 0 };
    if (a.status === "present") curr.present++;
    else curr.absent++;
    attByAudience.set(a.audienceId, curr);

    const list = attDatesByAudience.get(a.audienceId) ?? [];
    list.push({ date: a.date ?? "", session: a.session ?? "", status: a.status ?? "" });
    attDatesByAudience.set(a.audienceId, list);
  }

  // Feedback per audience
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

  const teachers: TeacherDetail[] = audiences.map((a) => {
    const att = attByAudience.get(a.id) ?? { present: 0, absent: 0 };
    const fb = fbByAudience.get(a.id) ?? { pre: false, post: false };
    const dates = (attDatesByAudience.get(a.id) ?? []).sort((x, y) =>
      x.date > y.date ? 1 : -1
    );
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

  // Feedback analytics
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

  const analytics = templates.map((tmpl) => {
    const responses = allFeedbackResponses.filter((r) => r.templateId === tmpl.id);
    const totalAudience = audienceIds.length;
    const completionRate =
      totalAudience > 0 ? Math.round((responses.length / totalAudience) * 100) : 0;

    const questionStats = (tmpl.items ?? []).map(
      (item: { id: string; question: string; type: string }) => {
        const answers = responses
          .map((r) =>
            r.responses?.find((resp: { itemId: string }) => resp.itemId === item.id)
          )
          .filter(Boolean);

        // Rating distribution (1–5)
        const ratingValues = answers
          .map((a: { value?: unknown } | undefined) =>
            typeof a?.value === "number" ? (a.value as number) : null
          )
          .filter((v): v is number => v !== null);

        const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        for (const v of ratingValues) {
          if (v >= 1 && v <= 5) distribution[v] = (distribution[v] ?? 0) + 1;
        }

        const avgScore =
          ratingValues.length > 0
            ? Math.round(
                (ratingValues.reduce((s, v) => s + v, 0) / ratingValues.length) * 10
              ) / 10
            : 0;

        // Text sample answers (for non-rating questions)
        const sampleAnswers = answers
          .slice(0, 5)
          .map((a: { value?: unknown } | undefined) =>
            typeof a?.value === "string" ? a.value : null
          )
          .filter(Boolean) as string[];

        return {
          itemId: item.id,
          question: item.question,
          type: item.type,
          answeredCount: answers.length,
          avgScore,
          distribution,
          sampleAnswers,
        };
      }
    );

    // Overall average across all rating questions
    type QStat = { type: string; answeredCount: number; avgScore: number };
    const allAvgs = (questionStats as QStat[])
      .filter((q) => q.type === "rating" && q.answeredCount > 0)
      .map((q) => q.avgScore);
    const overallAvg =
      allAvgs.length > 0
        ? Math.round((allAvgs.reduce((s, v) => s + v, 0) / allAvgs.length) * 10) / 10
        : 0;

    return {
      templateId: tmpl.id,
      templateName: tmpl.name,
      type: tmpl.type,
      totalResponses: responses.length,
      totalAudience,
      completionRate,
      overallAvg,
      questionStats,
    };
  });

  // Pre/Post comparison — match questions by order index across both templates
  type QStatFull = { question: string; type: string; answeredCount: number; avgScore: number; distribution: Record<number, number>; sampleAnswers: string[]; itemId: string };
  const preAnalytics  = analytics.find((a) => a.type === "pre_training");
  const postAnalytics = analytics.find((a) => a.type === "post_training");
  const prePostComparison =
    preAnalytics && postAnalytics
      ? (preAnalytics.questionStats as QStatFull[]).map((preQ, idx) => {
          const postQ = (postAnalytics.questionStats as QStatFull[])[idx];
          const delta = postQ ? Math.round((postQ.avgScore - preQ.avgScore) * 10) / 10 : 0;
          return {
            question: preQ.question,
            preAvg: preQ.avgScore,
            postAvg: postQ?.avgScore ?? 0,
            delta,
          };
        })
      : [];

  // Daily attendance breakdown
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
      ...d,
      total: audiences.length,
    }));

  // Count distinct teachers who attended at least once
  const presentTeacherIds = new Set(
    attendanceDocs.filter((a) => a.status === "present").map((a) => a.audienceId)
  );
  const presentTeachersCount = presentTeacherIds.size;

  const preFeedbackCount = allFeedbackResponses.filter(
    (r) => r.type === "pre_training"
  ).length;
  const postFeedbackCount = allFeedbackResponses.filter(
    (r) => r.type === "post_training"
  ).length;

  // Video Feedbacks
  const videoFeedbackDocs = await db
    .collection("projectvideofeedbacks")
    .find({ entityId: id, projectId })
    .sort({ createdAt: 1 })
    .toArray();

  const videoFeedbacks = videoFeedbackDocs.map((v) => ({
    id: v._id?.toString() ?? v.id ?? "",
    title: v.title ?? v.fileName ?? "Untitled",
    fileName: v.fileName ?? "",
    fileSize: v.fileSize ?? 0,
    mimeType: v.mimeType ?? "video/mp4",
    signedUrl: generateSasUrl(v.fileUrl),
    uploadedByRole: v.uploadedByRole ?? "",
    createdAt: v.createdAt ? new Date(v.createdAt).toISOString() : "",
  }));

  return {
    entity,
    trainers,
    teachers,
    analytics,
    prePostComparison,
    dailyAttendance,
    videoFeedbacks,
    summary: {
      totalTeachers: teachers.length,
      presentTeachersCount,
      preFeedbackCount,
      postFeedbackCount,
    },
  };
}

function formatDate(date: string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const roleColors: Record<string, string> = {
  "Lead Trainer": "bg-blue-100 text-blue-800 border-blue-200",
  "Substitute Trainer": "bg-indigo-100 text-indigo-800 border-indigo-200",
  Logistics: "bg-orange-100 text-orange-800 border-orange-200",
  Staff: "bg-gray-100 text-gray-700 border-gray-200",
};

export default async function BatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getBatchDetail(id);

  if (!data) notFound();

  const { entity, trainers, teachers, analytics, prePostComparison, dailyAttendance, videoFeedbacks, summary } = data;

  const preFbCount = teachers.filter((t) => t.preFeedback).length;
  const postFbCount = teachers.filter((t) => t.postFeedback).length;

  return (
    <div className="p-6 space-y-6 max-w-7xl">
      {/* Back */}
      <Link
        href="/batches"
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Training Batches
      </Link>

      {/* Batch Header */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <StatusBadge status={entity.status} />
              </div>
              <h1 className="text-xl font-bold text-gray-900">{entity.name}</h1>
              {entity.description && entity.description !== entity.name && (
                <p className="text-sm text-gray-500 mt-1">{entity.description}</p>
              )}
              <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-gray-600">
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-blue-500" />
                  {formatDate(entity.dates?.startDate)} — {formatDate(entity.dates?.endDate)}
                </span>
                {entity.location?.address && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-blue-500" />
                    {entity.location.address}, {entity.location.city},{" "}
                    {entity.location.state}
                  </span>
                )}
                {entity.attendanceConfig?.isEnabled && (
                  <span className="flex items-center gap-1.5">
                    <Sun className="h-3.5 w-3.5 text-orange-500" />
                    {entity.attendanceConfig.session === "both"
                      ? "Morning & Evening Sessions"
                      : entity.attendanceConfig.session
                      ? `${entity.attendanceConfig.session.charAt(0).toUpperCase()}${entity.attendanceConfig.session.slice(1)} Session`
                      : "Attendance Enabled"}
                  </span>
                )}
              </div>
            </div>

            {/* Quick Stats */}
            <div className="flex flex-wrap gap-3">
              <div className="text-center px-4 py-2 bg-blue-50 rounded-lg min-w-[70px]">
                <div className="text-2xl font-bold text-blue-700">{summary.totalTeachers}</div>
                <div className="text-xs text-blue-600">Teachers</div>
              </div>
              <div className="text-center px-4 py-2 bg-green-50 rounded-lg min-w-[70px]">
                <div className="text-2xl font-bold text-green-700">
                  {summary.totalTeachers > 0
                    ? Math.round((summary.presentTeachersCount / summary.totalTeachers) * 100)
                    : 0}
                  <span className="text-sm font-normal text-green-500">%</span>
                </div>
                <div className="text-xs text-green-600">Attendance</div>
              </div>
              <div className="text-center px-4 py-2 bg-purple-50 rounded-lg min-w-[70px]">
                <div className="text-2xl font-bold text-purple-700">{summary.preFeedbackCount}</div>
                <div className="text-xs text-purple-600">Pre-FB</div>
              </div>
              <div className="text-center px-4 py-2 bg-indigo-50 rounded-lg min-w-[70px]">
                <div className="text-2xl font-bold text-indigo-700">{summary.postFeedbackCount}</div>
                <div className="text-xs text-indigo-600">Post-FB</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Trainers Section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCheck className="h-4 w-4 text-blue-600" />
            Trainers & Staff ({trainers.length})
          </CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="pt-4">
          {trainers.length === 0 ? (
            <p className="text-sm text-gray-400">No trainers assigned to this batch.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {trainers.map((trainer) => (
                <div
                  key={trainer.id}
                  className="border rounded-lg p-4 flex flex-col gap-2 hover:shadow-sm transition-shadow"
                >
                  <div className="flex items-start justify-between">
                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-sm flex-shrink-0">
                      {trainer.name.charAt(0).toUpperCase()}
                    </div>
                    <span
                      className={`text-xs border rounded-full px-2 py-0.5 font-medium ${
                        roleColors[trainer.role] ?? roleColors.Staff
                      }`}
                    >
                      {trainer.role}
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-gray-900">{trainer.name}</p>
                    <p className="text-xs text-gray-500">{trainer.email}</p>
                    {trainer.phone && (
                      <p className="text-xs text-gray-500">{trainer.phone}</p>
                    )}
                  </div>
                  <div className="mt-auto">
                    <StatusBadge status={trainer.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Attendance Summary */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="h-4 w-4 text-green-600" />
              Attendance Summary
            </CardTitle>
            {dailyAttendance.length > 0 && (
              <div className="flex gap-3 text-xs flex-wrap">
                <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full">
                  {dailyAttendance.length} session{dailyAttendance.length !== 1 ? "s" : ""} held
                </span>
                <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                  {dailyAttendance.length > 0
                    ? Math.round(
                        (dailyAttendance.reduce((s, d) => s + d.present, 0) /
                          (dailyAttendance.reduce((s, d) => s + d.total, 0) || 1)) *
                          100
                      )
                    : 0}% overall attendance rate
                </span>
              </div>
            )}
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="p-0">
          {dailyAttendance.length === 0 ? (
            <div className="py-8 text-center text-gray-400 text-sm">
              No attendance records for this batch.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Session</TableHead>
                    <TableHead className="text-right text-green-700">Present</TableHead>
                    <TableHead className="text-right text-red-600">Absent</TableHead>
                    <TableHead className="text-right">Total Enrolled</TableHead>
                    <TableHead className="text-right">Attendance %</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dailyAttendance.map((row, i) => {
                    const rate = row.total > 0 ? Math.round((row.present / row.total) * 100) : 0;
                    return (
                      <TableRow key={i}>
                        <TableCell className="font-medium text-sm">
                          {row.date
                            ? new Date(row.date).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })
                            : "—"}
                        </TableCell>
                        <TableCell className="text-sm capitalize">
                          {row.session || "—"}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-green-700">
                          {row.present}
                        </TableCell>
                        <TableCell className="text-right text-red-500">
                          {row.absent}
                        </TableCell>
                        <TableCell className="text-right text-gray-600">
                          {row.total}
                        </TableCell>
                        <TableCell className="text-right">
                          <span
                            className={`font-semibold text-sm ${
                              rate >= 70
                                ? "text-green-600"
                                : rate >= 40
                                ? "text-yellow-600"
                                : "text-red-600"
                            }`}
                          >
                            {rate}%
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Teachers (Audience) Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-purple-600" />
              Teachers — Enrolled ({teachers.length})
            </CardTitle>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded-full flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" /> {preFbCount} Pre-FB
              </span>
              <span className="bg-indigo-100 text-indigo-700 px-2 py-1 rounded-full flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" /> {postFbCount} Post-FB
              </span>
            </div>
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="p-0">
          {teachers.length === 0 ? (
            <div className="py-8 text-center text-gray-400 text-sm">
              No teachers enrolled in this batch.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-center">Attendance</TableHead>
                    <TableHead className="text-center">Pre-FB</TableHead>
                    <TableHead className="text-center">Post-FB</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teachers.map((teacher, idx) => (
                    <TableRow key={teacher.id} className="hover:bg-gray-50">
                      <TableCell className="text-xs text-gray-400">{idx + 1}</TableCell>
                      <TableCell className="font-medium text-sm">{teacher.name}</TableCell>
                      <TableCell className="text-xs text-gray-600 max-w-[160px] truncate">
                        {teacher.email}
                      </TableCell>
                      <TableCell className="text-xs text-gray-600">
                        {teacher.phone ?? <span className="text-gray-300">—</span>}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={teacher.status} />
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="text-xs">
                          <span className="text-green-700 font-semibold">
                            {teacher.attendance.present}
                          </span>
                          <span className="text-gray-400">
                            /{teacher.attendance.present + teacher.attendance.absent}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        {teacher.preFeedback ? (
                          <CheckCircle2 className="h-4 w-4 text-green-500 mx-auto" />
                        ) : (
                          <Clock className="h-4 w-4 text-gray-300 mx-auto" />
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {teacher.postFeedback ? (
                          <CheckCircle2 className="h-4 w-4 text-green-500 mx-auto" />
                        ) : (
                          <Clock className="h-4 w-4 text-gray-300 mx-auto" />
                        )}
                      </TableCell>
                      <TableCell>
                        <TeacherDetailModal teacher={teacher} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Feedback Analytics */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4 text-indigo-600" />
            Feedback Analytics
          </CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="pt-4">
          {analytics.length === 0 ? (
            <p className="text-sm text-gray-400">No feedback templates assigned to this batch.</p>
          ) : (
            <div className="space-y-8">
              {analytics.map((a, aIdx) => (
                <div key={a.templateId} className="space-y-5">
                  {/* Template header */}
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h3 className="font-semibold text-sm text-gray-900">{a.templateName}</h3>
                      <p className="text-xs text-gray-500 capitalize mt-0.5">
                        {a.type?.replace(/_/g, " ")} Feedback
                      </p>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      <div className="text-center bg-indigo-50 rounded-lg px-4 py-2 min-w-[64px]">
                        <div className="text-xl font-bold text-indigo-700">{a.totalResponses}</div>
                        <div className="text-xs text-indigo-600">Responses</div>
                      </div>
                      <div className="text-center bg-blue-50 rounded-lg px-4 py-2 min-w-[64px]">
                        <div className="text-xl font-bold text-blue-700">{a.completionRate}%</div>
                        <div className="text-xs text-blue-600">Completion</div>
                      </div>
                      {a.overallAvg > 0 && (
                        <div className="text-center bg-amber-50 rounded-lg px-4 py-2 min-w-[64px]">
                          <div className="text-xl font-bold text-amber-700">{a.overallAvg}</div>
                          <div className="text-xs text-amber-600">Avg Score</div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Completion bar */}
                  <div>
                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                      <span>{a.totalResponses} of {a.totalAudience} teachers responded</span>
                      <span>{a.completionRate}%</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div
                        className="bg-indigo-500 h-2 rounded-full transition-all"
                        style={{ width: `${a.completionRate}%` }}
                      />
                    </div>
                  </div>

                  {/* Per-question breakdown */}
                  {a.questionStats.length > 0 && (
                    <div className="space-y-3">
                      {a.questionStats.map((q: {
                        itemId: string;
                        question: string;
                        type: string;
                        answeredCount: number;
                        avgScore: number;
                        distribution: Record<number, number>;
                        sampleAnswers: string[];
                      }, qIdx: number) => {
                        const maxCount = Math.max(...[1,2,3,4,5].map(s => q.distribution?.[s] ?? 0), 1);
                        return (
                          <div key={q.itemId} className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                            {/* Question header */}
                            <div className="flex items-start justify-between gap-2 mb-3">
                              <div className="flex items-start gap-2 min-w-0">
                                <span className="flex-shrink-0 text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 rounded-full w-5 h-5 flex items-center justify-center mt-0.5">
                                  {qIdx + 1}
                                </span>
                                <p className="text-sm font-medium text-gray-800 leading-snug">{q.question}</p>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                {q.type === "rating" && q.avgScore > 0 && (
                                  <span className="text-sm font-bold text-amber-600 bg-amber-50 border border-amber-100 rounded-lg px-2 py-0.5">
                                    ★ {q.avgScore}
                                  </span>
                                )}
                                <span className="text-xs text-gray-400">{q.answeredCount} answered</span>
                              </div>
                            </div>

                            {/* Rating distribution bars */}
                            {q.type === "rating" && q.answeredCount > 0 && (
                              <div className="space-y-1.5">
                                {[1, 2, 3, 4, 5].map((star) => {
                                  const count = q.distribution?.[star] ?? 0;
                                  const pct = q.answeredCount > 0 ? Math.round((count / q.answeredCount) * 100) : 0;
                                  const barW = Math.round((count / maxCount) * 100);
                                  return (
                                    <div key={star} className="flex items-center gap-2 text-xs">
                                      <span className="w-8 text-right font-medium text-gray-500 flex-shrink-0">
                                        {star} ★
                                      </span>
                                      <div className="flex-1 bg-gray-200 rounded-full h-2.5 overflow-hidden">
                                        <div
                                          className={
                                            star <= 2
                                              ? "bg-red-400 h-2.5 rounded-full transition-all"
                                              : star === 3
                                              ? "bg-yellow-400 h-2.5 rounded-full transition-all"
                                              : "bg-green-500 h-2.5 rounded-full transition-all"
                                          }
                                          style={{ width: `${barW}%` }}
                                        />
                                      </div>
                                      <span className="w-6 text-center font-semibold text-gray-700 flex-shrink-0">{count}</span>
                                      <span className="w-8 text-gray-400 flex-shrink-0">({pct}%)</span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Text question: sample answers */}
                            {q.type !== "rating" && q.sampleAnswers.length > 0 && (
                              <div className="space-y-1 mt-2">
                                <p className="text-xs text-gray-400 font-medium">Sample responses:</p>
                                {q.sampleAnswers.map((ans, i) => (
                                  <p key={i} className="text-xs text-gray-600 bg-white border rounded px-2 py-1">{ans}</p>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {aIdx < analytics.length - 1 && <Separator />}
                </div>
              ))}

              {/* Pre vs Post Comparison Table */}
              {prePostComparison.length > 0 && (
                <div className="space-y-3">
                  <Separator />
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-1">Pre vs Post Comparison</h3>
                    <p className="text-xs text-gray-500 mb-3">Average score per question before and after training</p>
                    <div className="overflow-x-auto rounded-xl border border-gray-200">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-gray-50 border-b border-gray-200">
                            <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-600 w-1/2">Question</th>
                            <th className="text-center px-3 py-2.5 text-xs font-semibold text-gray-500">Pre</th>
                            <th className="text-center px-3 py-2.5 text-xs font-semibold text-gray-500">Post</th>
                            <th className="text-center px-3 py-2.5 text-xs font-semibold text-gray-500">Change</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {prePostComparison.map((row: { question: string; preAvg: number; postAvg: number; delta: number }, i: number) => (
                            <tr key={i} className="bg-white hover:bg-gray-50 transition-colors">
                              <td className="px-4 py-3 text-xs text-gray-700 leading-snug">{row.question}</td>
                              <td className="px-3 py-3 text-center">
                                <span className="text-xs font-semibold text-gray-600 bg-gray-100 rounded px-1.5 py-0.5">
                                  ★ {row.preAvg}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-center">
                                <span className="text-xs font-semibold text-blue-700 bg-blue-50 rounded px-1.5 py-0.5">
                                  ★ {row.postAvg}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-center">
                                <span className={`text-xs font-bold rounded px-1.5 py-0.5 ${
                                  row.delta > 0
                                    ? "text-green-700 bg-green-50"
                                    : row.delta < 0
                                    ? "text-red-600 bg-red-50"
                                    : "text-gray-500 bg-gray-100"
                                }`}>
                                  {row.delta > 0 ? "▲" : row.delta < 0 ? "▼" : "—"}{" "}
                                  {row.delta !== 0 ? Math.abs(row.delta) : ""}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Video Feedbacks Section */}
      {videoFeedbacks.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Video className="h-4 w-4 text-rose-600" />
              Video Feedbacks ({videoFeedbacks.length})
            </CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {videoFeedbacks.map((v) => (
                <div
                  key={v.id}
                  className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden flex flex-col"
                >
                  <video
                    controls
                    src={v.signedUrl}
                    className="w-full aspect-video bg-black"
                    preload="metadata"
                  />
                  <div className="p-3 flex flex-col gap-1">
                    <p className="text-sm font-semibold text-gray-900 truncate">{v.title}</p>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-gray-500 truncate">
                        {v.fileName} &middot;{" "}
                        {v.fileSize > 0
                          ? v.fileSize >= 1024 * 1024
                            ? `${(v.fileSize / (1024 * 1024)).toFixed(1)} MB`
                            : `${(v.fileSize / 1024).toFixed(0)} KB`
                          : v.mimeType}
                      </p>
                      <a
                        href={v.signedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 flex-shrink-0 flex items-center gap-1 text-xs text-blue-600 hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Open
                      </a>
                    </div>
                    {v.uploadedByRole && (
                      <p className="text-xs text-gray-400 capitalize">
                        Uploaded by: {v.uploadedByRole.replace(/_/g, " ")}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
