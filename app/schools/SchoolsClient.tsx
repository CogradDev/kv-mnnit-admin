"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";

interface School {
  _id: string;
  kvCode: number;
  kvName: string;
  region: string;
  state: string;
  district: string;
  isRegistered: boolean;
  userEmail: string | null;
  userContact: string | null;
  userVerified: boolean | null;
  teachers: { total: number; approved: number; pending: number };
}

export function SchoolsClient({
  regions,
  states,
}: {
  regions: string[];
  states: string[];
}) {
  const [schools, setSchools] = useState<School[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("all");
  const [state, setState] = useState("all");
  const [registered, setRegistered] = useState("all");
  const [loading, setLoading] = useState(true);

  const limit = 50;

  const fetchData = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      ...(search && { search }),
      ...(region !== "all" && { region }),
      ...(state !== "all" && { state }),
      ...(registered !== "all" && { registered }),
    });
    const res = await fetch(`/api/schools?${params}`);
    const data = await res.json();
    setSchools(data.schools ?? []);
    setTotal(data.total ?? 0);
    setLoading(false);
  }, [page, search, region, state, registered]);

  useEffect(() => {
    const timer = setTimeout(fetchData, 300);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-3">
            <Input
              placeholder="Search school name..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="max-w-xs"
            />
            <Select value={region} onValueChange={(v) => { setRegion(v); setPage(1); }}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All Regions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Regions</SelectItem>
                {regions.map((r) => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={state} onValueChange={(v) => { setState(v); setPage(1); }}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All States" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All States</SelectItem>
                {states.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={registered} onValueChange={(v) => { setRegistered(v); setPage(1); }}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Registration" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Schools</SelectItem>
                <SelectItem value="yes">Registered Only</SelectItem>
                <SelectItem value="no">Not Registered</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <p className="text-sm text-gray-500 mt-2">
            {loading ? "Loading..." : `${total.toLocaleString()} schools`}
          </p>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">KV Code</TableHead>
                  <TableHead>School Name</TableHead>
                  <TableHead>Region</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>User Email</TableHead>
                  <TableHead className="text-right">Teachers</TableHead>
                  <TableHead className="text-right">Approved</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-gray-400">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : schools.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-gray-400">
                      No schools found
                    </TableCell>
                  </TableRow>
                ) : (
                  schools.map((school) => (
                    <TableRow key={school._id} className="hover:bg-gray-50">
                      <TableCell className="font-mono text-xs text-gray-500">
                        {school.kvCode}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-sm max-w-xs truncate" title={school.kvName}>
                          {school.kvName}
                        </div>
                        <div className="text-xs text-gray-400">{school.district}</div>
                      </TableCell>
                      <TableCell className="text-sm">{school.region}</TableCell>
                      <TableCell className="text-sm text-gray-600">{school.state}</TableCell>
                      <TableCell>
                        <StatusBadge status={school.isRegistered ? "registered" : "unregistered"} />
                      </TableCell>
                      <TableCell className="text-xs text-gray-600 max-w-[180px] truncate">
                        {school.userEmail ?? (
                          <span className="text-gray-300">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {school.teachers.total || <span className="text-gray-300">—</span>}
                      </TableCell>
                      <TableCell className="text-right text-green-700 font-semibold">
                        {school.teachers.approved || <span className="text-gray-300">—</span>}
                      </TableCell>
                      <TableCell>
                        <Link href={`/schools/${school._id}`}>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
