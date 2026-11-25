"use client";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
export default function ActivityChart({
  data,
  currency,
}: {
  data: { day: string; total: number; label: string }[];
  currency: boolean;
}) {
  return (
    <div
      className="chart"
      role="img"
      aria-label={data
        .map(
          (item) =>
            `${item.day}: ${item.label} ${currency ? "received" : "completed payments"}`,
        )
        .join(", ")}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart
          data={data}
          margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--line)"
            strokeDasharray="4 4"
          />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
          />
          <YAxis
            allowDecimals={currency}
            tickFormatter={currency ? (value) => `$${value}` : undefined}
            width={currency ? 62 : 25}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
          />
          <Tooltip
            formatter={(_value, _name, item) => item.payload.label}
            contentStyle={{
              background: "var(--surface)",
              color: "var(--ink)",
              border: "1px solid var(--line)",
              borderRadius: 10,
            }}
          />
          <Area
            type="monotone"
            dataKey="total"
            name="Completed"
            stroke="#138974"
            strokeWidth={2}
            fill="#169b82"
            fillOpacity={0.12}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
