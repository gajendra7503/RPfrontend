import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer, Legend,
} from "recharts";

interface Props {
  targetAmount:        number;
  currentSavings:      number;
  monthlyContribution: number;
  targetYear:          number;
  status:              string;
}

// Assume 8% p.a. compounding on accumulated savings + contributions
const RETURN_RATE = 8;

function buildProjection(
  targetAmount: number,
  currentSavings: number,
  monthlyContribution: number,
  targetYear: number,
) {
  const currentYear = new Date().getFullYear();
  const years = Math.max(targetYear - currentYear, 1);
  const mr = RETURN_RATE / 12 / 100;

  const data: { year: number; projected: number; target: number }[] = [];

  for (let y = 0; y <= years; y++) {
    const months = y * 12;
    // Future value of current savings
    const fvSavings = currentSavings * Math.pow(1 + RETURN_RATE / 100, y);
    // Future value of monthly contributions (SIP formula)
    const fvSIP =
      monthlyContribution > 0
        ? monthlyContribution * ((Math.pow(1 + mr, months) - 1) / mr)
        : 0;

    data.push({
      year: currentYear + y,
      projected: Math.round(fvSavings + fvSIP),
      target: targetAmount,
    });
  }

  return data;
}

const fmtShort = (v: number) => {
  if (v >= 10_000_000) return `₹${(v / 10_000_000).toFixed(1)}Cr`;
  if (v >= 100_000)    return `₹${(v / 100_000).toFixed(1)}L`;
  return `₹${v.toLocaleString("en-IN")}`;
};

const STATUS_COLORS: Record<string, string> = {
  ON_TRACK: "#10B981",
  AT_RISK:  "#F59E0B",
  ACHIEVED: "#ED1C25",
};

const GoalProjectionChart = ({
  targetAmount,
  currentSavings,
  monthlyContribution,
  targetYear,
  status,
}: Props) => {
  const data = buildProjection(targetAmount, currentSavings, monthlyContribution, targetYear);
  const lineColor = STATUS_COLORS[status] || "#10B981";

  // Find the year when projected crosses target
  const crossYear = data.find(d => d.projected >= d.target)?.year;
  const willReach = crossYear !== undefined && crossYear <= targetYear;

  const finalProjected = data[data.length - 1]?.projected ?? 0;
  const gap = targetAmount - finalProjected;

  return (
    <div className="mt-3">
      {/* Insight badge */}
      <div className={`flex items-center justify-between mb-2 px-2 py-1.5 rounded-lg text-xs font-medium ${
        willReach
          ? "bg-green-50 text-green-700"
          : "bg-red-50 text-red-600"
      }`}>
        <span>
          {willReach
            ? `✅ On pace to reach target${crossYear !== targetYear ? ` by ${crossYear}` : " by target year"}`
            : `⚠️ Shortfall of ${fmtShort(gap)} at target year`}
        </span>
        <span className="font-normal opacity-75">@ {RETURN_RATE}% p.a.</span>
      </div>

      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={data} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />

          <XAxis
            dataKey="year"
            tick={{ fontSize: 9 }}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 9 }}
            tickLine={false}
            tickFormatter={fmtShort}
            width={52}
          />

          <Tooltip
            formatter={(val: number, name: string) => [
              fmtShort(val),
              name === "projected" ? "Projected Value" : "Target Amount",
            ]}
            labelFormatter={(y) => `Year: ${y}`}
            contentStyle={{ fontSize: 11 }}
          />

          <Legend
            iconSize={8}
            wrapperStyle={{ fontSize: 10, paddingTop: 4 }}
            formatter={(v) => v === "projected" ? "Projected Value" : "Target Amount"}
          />

          {/* Target line */}
          <Line
            type="monotone"
            dataKey="target"
            stroke="#E5E7EB"
            strokeWidth={1.5}
            strokeDasharray="5 4"
            dot={false}
          />

          {/* Projection line */}
          <Line
            type="monotone"
            dataKey="projected"
            stroke={lineColor}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />

          {/* Vertical line at target year */}
          <ReferenceLine
            x={targetYear}
            stroke="#9CA3AF"
            strokeDasharray="3 3"
            label={{ value: "Target", fontSize: 8, fill: "#9CA3AF", position: "top" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export default GoalProjectionChart;
