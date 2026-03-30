function buildChartData(data) {
  const map = {};

  data.forEach(d => {
    if (!d.start || !d.end) return;

    const month = d.month;

    if (!map[month]) {
      map[month] = {
        month,
        hours: 0,
        adm: 0,
        rlv: 0
      };
    }

    map[month].hours += calcWorkHours(d.start, d.end, d.noLunch);
    map[month].adm += calcADM(d.start, d.end, d.date);
    map[month].rlv += calcRLV(d.start, d.end, d.date, d.noLunch);
  });

  return Object.values(map).sort((a, b) => a.month - b.month);
}


"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from "@/components/ui/card";

const monthNames = [
  "", "Jan","Feb","Mar","Apr","May","Jun",
  "Jul","Aug","Sep","Oct","Nov","Dec"
];

function calcWorkHours(start, end, noLunch = false) {
    if (!start || !end) return 0;

    const [sh, sm] = start.split(":").map(Number);
    const [eh] = end.split(":").map(Number);

    const roundedStart = sm > 0 ? sh + 1 : sh;
    const roundedEnd = eh;

    let hours = roundedEnd - roundedStart;

    // ❌ หักพักเที่ยงเฉพาะตอน noLunch = false
    if (!noLunch) {
        hours -= 1;
    }

    return Math.max(0, hours);
}


export function TimesheetChart({ data }) {
  const chartData = buildChartData(data);

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Timesheet Summary</CardTitle>
      </CardHeader>

      <CardContent>
        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis
                dataKey="month"
                tickFormatter={(m) => monthNames[m]}
              />
              <YAxis />
              <Tooltip />
              <Legend />

              <Bar dataKey="hours" name="Hours" radius={[6, 6, 0, 0]} />
              <Bar dataKey="adm" name="ADM" radius={[6, 6, 0, 0]} />
              <Bar dataKey="rlv" name="RLV" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}