import { notFound } from "next/navigation";
import Link from "next/link";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import {
  MapPin,
  Mail,
  Phone,
  Hash,
  ArrowLeft,
  User,
  GraduationCap,
  CheckCircle2,
  Clock,
} from "lucide-react";

async function getSchoolDetail(id: string) {
  if (!ObjectId.isValid(id)) return null;
  const db = await getDb();
  const oid = new ObjectId(id);

  const school = await db.collection("schools").findOne({ _id: oid });
  if (!school) return null;

  const user = await db.collection("users").findOne({ schoolId: oid });
  const teachers = await db.collection("teachers").find({ schoolId: oid }).toArray();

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

  return { school, user, teachers, adminMap };
}

function formatDate(date: Date | string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default async function SchoolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getSchoolDetail(id);

  if (!detail) notFound();

  const { school, user, teachers, adminMap } = detail;

  const teacherApproved = teachers.filter((t) => t.status === "approved").length;
  const teacherPending = teachers.filter((t) => t.status === "pending").length;

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      {/* Back link */}
      <Link
        href="/schools"
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Schools
      </Link>

      {/* School Header Card */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="text-xs font-mono bg-gray-100 text-gray-600 px-2 py-1 rounded">
                  KV {school.kvCode}
                </span>
                <StatusBadge status={user ? "registered" : "unregistered"} />
              </div>
              <h1 className="text-xl font-bold text-gray-900">{school.kvName}</h1>
              <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-gray-600">
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  {school.district}, {school.state}
                </span>
                <span className="flex items-center gap-1.5">
                  <Hash className="h-3.5 w-3.5" />
                  {school.region} Region
                </span>
                {school.contactNumber && (
                  <span className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" />
                    {school.contactNumber}
                  </span>
                )}
                {school.email && (
                  <span className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" />
                    {school.email}
                  </span>
                )}
              </div>
            </div>

            {/* Quick Stats */}
            <div className="flex gap-4 flex-wrap">
              <div className="text-center px-4 py-2 bg-purple-50 rounded-lg">
                <div className="text-2xl font-bold text-purple-700">{teachers.length}</div>
                <div className="text-xs text-purple-600">Teachers</div>
              </div>
              <div className="text-center px-4 py-2 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-700">{teacherApproved}</div>
                <div className="text-xs text-green-600">Approved</div>
              </div>
              <div className="text-center px-4 py-2 bg-yellow-50 rounded-lg">
                <div className="text-2xl font-bold text-yellow-700">{teacherPending}</div>
                <div className="text-xs text-yellow-600">Pending</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Registration / User Info */}
      {user ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-blue-600" />
              Registered User
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-gray-500 text-xs mb-1">Email</p>
                <p className="font-medium">{user.email}</p>
              </div>
              <div>
                <p className="text-gray-500 text-xs mb-1">Contact</p>
                <p className="font-medium">{user.contactNumber || "—"}</p>
              </div>
              <div>
                <p className="text-gray-500 text-xs mb-1">Verified</p>
                <StatusBadge status={user.isVerified ? "verified" : "unverified"} />
              </div>
              <div>
                <p className="text-gray-500 text-xs mb-1">Registered On</p>
                <p className="font-medium">{formatDate(user.createdAt)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed border-gray-300">
          <CardContent className="py-6 text-center text-gray-400">
            <User className="h-8 w-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm">This school has not registered yet</p>
          </CardContent>
        </Card>
      )}

      {/* Teachers Section */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="h-4 w-4 text-purple-600" />
              Teachers ({teachers.length})
            </CardTitle>
            <div className="flex gap-2">
              <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" /> {teacherApproved} Approved
              </span>
              <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full flex items-center gap-1">
                <Clock className="h-3 w-3" /> {teacherPending} Pending
              </span>
            </div>
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="p-0">
          {teachers.length === 0 ? (
            <div className="py-8 text-center text-gray-400 text-sm">
              No teachers submitted for this school
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Gender</TableHead>
                    <TableHead>Date of Birth</TableHead>
                    <TableHead>Mobile</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Designation</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Approved By</TableHead>
                    <TableHead>Approved On</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teachers.map((t) => (
                    <TableRow key={t._id.toString()}>
                      <TableCell className="font-medium text-sm">{t.name}</TableCell>
                      <TableCell className="text-sm text-gray-600">{t.gender}</TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {formatDate(t.dateOfBirth)}
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">{t.mobileNumber}</TableCell>
                      <TableCell className="text-sm text-gray-600 max-w-[160px] truncate">
                        {t.email}
                      </TableCell>
                      <TableCell className="text-sm">
                        <span className="text-xs bg-purple-50 text-purple-700 px-2 py-1 rounded">
                          {t.designation}
                        </span>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={t.status} />
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {t.approvedBy ? adminMap.get(t.approvedBy.toString()) ?? "—" : "—"}
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {formatDate(t.approvedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

    </div>
  );
}
