"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const COLORS = {
  approved: "#16a34a",
  pending: "#ca8a04",
  rejected: "#dc2626",
  bar: "#7c3aed",
};

interface ChartData {
  teachersByRegion: { region: string; count: number }[];
  teacherStatusBreakdown: { name: string; value: number }[];
  topRegions: {
    region: string;
    total: number;
    registered: number;
    rate: number;
  }[];
}

export function DashboardCharts({ data }: { data: ChartData }) {
  const teacherStatusColors = [COLORS.approved, COLORS.pending];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Teachers per Region Bar Chart */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">Teachers Submitted by Region</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={data.teachersByRegion.slice(0, 15)}
              margin={{ top: 5, right: 20, left: 0, bottom: 60 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="region"
                angle={-45}
                textAnchor="end"
                tick={{ fontSize: 11 }}
                interval={0}
              />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill={COLORS.bar} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Teacher Status Donut */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Teacher Approval Status</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={data.teacherStatusBreakdown}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={90}
                dataKey="value"
                label={({ name, value }) => `${name}: ${value}`}
                labelLine={false}
              >
                {data.teacherStatusBreakdown.map((_, i) => (
                  <Cell key={i} fill={teacherStatusColors[i % teacherStatusColors.length]} />
                ))}
              </Pie>
              <Legend />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Top Regions Table */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">Top Regions by Registration</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Region</TableHead>
                <TableHead className="text-right">Total Schools</TableHead>
                <TableHead className="text-right">Registered</TableHead>
                <TableHead className="text-right">Not Registered</TableHead>
                <TableHead className="text-right">Registration Rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.topRegions.map((row) => (
                <TableRow key={row.region}>
                  <TableCell className="font-medium">{row.region}</TableCell>
                  <TableCell className="text-right">{row.total}</TableCell>
                  <TableCell className="text-right text-green-700 font-medium">
                    {row.registered}
                  </TableCell>
                  <TableCell className="text-right text-gray-500">
                    {row.total - row.registered}
                  </TableCell>
                  <TableCell className="text-right">
                    <span
                      className={`font-semibold ${
                        row.rate >= 70
                          ? "text-green-600"
                          : row.rate >= 40
                          ? "text-yellow-600"
                          : "text-red-600"
                      }`}
                    >
                      {row.rate}%
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
