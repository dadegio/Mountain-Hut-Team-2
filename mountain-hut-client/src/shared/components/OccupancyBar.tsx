interface OccupancyBarProps {
  booked: number;
  total: number;
  showLabels?: boolean; // "4 booked" and "2 available" under the bar
  size?: "sm" | "md";
}

// Booked (red) and available (green) seats of a slot or a day.
// Shared by the staff dashboard and the Manage slots page (story MH-12)
export default function OccupancyBar({ booked, total, showLabels = false, size = "md" }: OccupancyBarProps) {
  const height = size === "sm" ? "h-1.5" : "h-2.5";

  if (total <= 0) {
    return (
      <div className="space-y-1">
        <div role="img" aria-label="No seats" className={`${height} rounded-full bg-stone-200`} />
        {showLabels && <p className="text-sm text-stone-500">No seats</p>}
      </div>
    );
  }

  const taken = Math.min(Math.max(booked, 0), total);
  const free = total - taken;

  return (
    <div className="space-y-1">
      <div
        role="meter"
        aria-label={`${taken} of ${total} seats booked`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={taken}
        className={`flex ${height} overflow-hidden rounded-full bg-green-400`}
      >
        <div className="bg-red-400 transition-[width] duration-500" style={{ width: `${(taken / total) * 100}%` }} />
      </div>
      {showLabels && (
        <p className="flex justify-between gap-2 text-sm font-medium">
          <span className="text-red-700">{taken} booked</span>
          <span className="text-green-700">{free} available</span>
        </p>
      )}
    </div>
  );
}
