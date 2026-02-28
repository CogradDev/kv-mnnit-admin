"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { Separator } from "@/components/ui/separator";
import {
  X,
  Mail,
  Phone,
  User,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";

export interface TeacherDetail {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: string;
  preFeedback: boolean;
  postFeedback: boolean;
  attendance: { present: number; absent: number };
  attendanceDates: { date: string; session: string; status: string }[];
  createdAt: string;
}

interface TeacherDetailModalProps {
  teacher: TeacherDetail;
}

export function TeacherDetailModal({ teacher }: TeacherDetailModalProps) {
  const [open, setOpen] = useState(false);

  const totalAttendance = teacher.attendance.present + teacher.attendance.absent;
  const attendanceRate =
    totalAttendance > 0
      ? Math.round((teacher.attendance.present / totalAttendance) * 100)
      : null;

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-7 text-xs px-2"
      >
        Details
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            className="flex-1 bg-black/40"
            onClick={() => setOpen(false)}
          />

          {/* Slide-over panel */}
          <div className="w-full max-w-md bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b bg-blue-600">
              <div>
                <h2 className="text-white font-bold text-lg">{teacher.name}</h2>
                <p className="text-blue-100 text-xs mt-0.5">Teacher Details</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="text-white/80 hover:text-white transition-colors p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 p-5 space-y-5">
              {/* Profile */}
              <section>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                  Profile
                </h3>
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5 text-sm">
                    <User className="h-4 w-4 text-gray-400 flex-shrink-0" />
                    <span className="font-medium">{teacher.name}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-sm">
                    <Mail className="h-4 w-4 text-gray-400 flex-shrink-0" />
                    <span className="text-gray-700">{teacher.email}</span>
                  </div>
                  {teacher.phone && (
                    <div className="flex items-center gap-2.5 text-sm">
                      <Phone className="h-4 w-4 text-gray-400 flex-shrink-0" />
                      <span className="text-gray-700">{teacher.phone}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2.5 text-sm">
                    <span className="text-gray-400 text-xs w-4 text-center">S</span>
                    <StatusBadge status={teacher.status} />
                  </div>
                </div>
              </section>

              <Separator />

              {/* Attendance */}
              <section>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                  Attendance
                </h3>
                {totalAttendance === 0 ? (
                  <p className="text-sm text-gray-400">No attendance records</p>
                ) : (
                  <div className="space-y-3">
                    {/* Summary row */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-green-50 rounded-lg p-3 text-center">
                        <CheckCircle2 className="h-4 w-4 text-green-600 mx-auto mb-1" />
                        <div className="text-xl font-bold text-green-700">
                          {teacher.attendance.present}
                        </div>
                        <div className="text-xs text-green-600">Present</div>
                      </div>
                      <div className="bg-red-50 rounded-lg p-3 text-center">
                        <XCircle className="h-4 w-4 text-red-500 mx-auto mb-1" />
                        <div className="text-xl font-bold text-red-600">
                          {teacher.attendance.absent}
                        </div>
                        <div className="text-xs text-red-500">Absent</div>
                      </div>
                      <div className="bg-blue-50 rounded-lg p-3 text-center">
                        <Clock className="h-4 w-4 text-blue-600 mx-auto mb-1" />
                        <div className="text-xl font-bold text-blue-700">
                          {attendanceRate ?? "—"}
                          {attendanceRate !== null && (
                            <span className="text-xs font-normal">%</span>
                          )}
                        </div>
                        <div className="text-xs text-blue-600">Rate</div>
                      </div>
                    </div>
                    {/* Per-date breakdown */}
                    {teacher.attendanceDates.length > 0 && (
                      <div className="border rounded-lg overflow-hidden">
                        <div className="bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b">
                          Day-by-Day
                        </div>
                        <div className="divide-y">
                          {teacher.attendanceDates.map((d, i) => (
                            <div key={i} className="flex items-center justify-between px-3 py-2">
                              <div className="text-xs text-gray-700">
                                <span className="font-medium">
                                  {d.date
                                    ? new Date(d.date).toLocaleDateString("en-IN", {
                                        day: "2-digit",
                                        month: "short",
                                      })
                                    : "—"}
                                </span>
                                {d.session && (
                                  <span className="text-gray-400 ml-1.5 capitalize">
                                    · {d.session}
                                  </span>
                                )}
                              </div>
                              <span
                                className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                  d.status === "present"
                                    ? "bg-green-100 text-green-700"
                                    : "bg-red-100 text-red-600"
                                }`}
                              >
                                {d.status === "present" ? "Present" : "Absent"}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              <Separator />

              {/* Feedback Status */}
              <section>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                  Feedback Completion
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div
                    className={`rounded-lg p-3 text-center border ${
                      teacher.preFeedback
                        ? "bg-green-50 border-green-200"
                        : "bg-gray-50 border-gray-200"
                    }`}
                  >
                    {teacher.preFeedback ? (
                      <CheckCircle2 className="h-5 w-5 text-green-600 mx-auto mb-1" />
                    ) : (
                      <Clock className="h-5 w-5 text-gray-400 mx-auto mb-1" />
                    )}
                    <div
                      className={`text-xs font-semibold ${
                        teacher.preFeedback ? "text-green-700" : "text-gray-500"
                      }`}
                    >
                      Pre-Training
                    </div>
                    <div
                      className={`text-xs ${
                        teacher.preFeedback ? "text-green-600" : "text-gray-400"
                      }`}
                    >
                      {teacher.preFeedback ? "Submitted" : "Pending"}
                    </div>
                  </div>
                  <div
                    className={`rounded-lg p-3 text-center border ${
                      teacher.postFeedback
                        ? "bg-green-50 border-green-200"
                        : "bg-gray-50 border-gray-200"
                    }`}
                  >
                    {teacher.postFeedback ? (
                      <CheckCircle2 className="h-5 w-5 text-green-600 mx-auto mb-1" />
                    ) : (
                      <Clock className="h-5 w-5 text-gray-400 mx-auto mb-1" />
                    )}
                    <div
                      className={`text-xs font-semibold ${
                        teacher.postFeedback ? "text-green-700" : "text-gray-500"
                      }`}
                    >
                      Post-Training
                    </div>
                    <div
                      className={`text-xs ${
                        teacher.postFeedback ? "text-green-600" : "text-gray-400"
                      }`}
                    >
                      {teacher.postFeedback ? "Submitted" : "Pending"}
                    </div>
                  </div>
                </div>
              </section>

            </div>
          </div>
        </div>
      )}
    </>
  );
}
