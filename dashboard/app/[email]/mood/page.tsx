"use client";

import { useState, useMemo, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Navigation from "../../../components/shared/Navigation";

// CRITICAL: Pointing to your local Python Audit Backend
const API_BASE_URL = "http://192.168.0.101:8000";

type MoodPoint = {
  day: string;
  mood: string;
  score: number; // 1-10
  date: string;  // ISO string from SQLite
};

export default function MoodScreen() {
  const params = useParams();
  const router = useRouter();
  const email = params.email as string;

  // UI State preserved from original design
  const [viewMode, setViewMode] = useState<"graphs" | "tabular">("graphs");
  const [rangeTab, setRangeTab] = useState<"weekly" | "monthly" | "yearly">("weekly");
  const [comparisonPeriod, setComparisonPeriod] = useState<string>("all");
  const [isPeriodDropdownOpen, setIsPeriodDropdownOpen] = useState(false);
  const [startDate, setStartDate] = useState<string>("2025-09-06");
  const [endDate, setEndDate] = useState<string>("2025-09-12");
  const [userName, setUserName] = useState<string>("User");
  const [loading, setLoading] = useState(true);

  // DATA EXCHANGE: Live state for SQLite mood logs instead of hardcoded arrays
  const [allMoodLogs, setAllMoodLogs] = useState<MoodPoint[]>([]);

  /**
   * DATA EXCHANGE: Fetches profile and logs in a single optimized call.
   * Uses selectinload(intake_models.IntakeForm.mood_logs) from your backend.
   */
  useEffect(() => {
    const fetchMoodData = async () => {
      if (!params?.email) return;
      try {
        setLoading(true);
        const decodedEmail = decodeURIComponent(params.email as string);
        const response = await fetch(`${API_BASE_URL}/intake/${decodedEmail}`);
        
        if (!response.ok) throw new Error("Client record not found in SQLite.");
        
        const data = await response.json();
        setUserName(data.full_name || "User");

        // TRANSLATION LAYER: Map SQLite mood_logs to your MoodPoint interface
        if (data.mood_logs) {
          const mappedLogs = data.mood_logs.map((log: any) => ({
            date: log.timestamp,
            score: log.score,
            mood: log.mood_label || "Neutral",
            day: new Date(log.timestamp).toLocaleDateString("en-US", { weekday: "short" })
          }));
          setAllMoodLogs(mappedLogs);
        }
      } catch (err) {
        console.error("[API Audit] Mood Sync Error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchMoodData();
  }, [params?.email]);

  /**
   * DATA PROCESSING: Filters the live allMoodLogs based on the rangeTab.
   * Logic preserved from your original design.
   */
  const dataset = useMemo(() => {
    let filtered = [...allMoodLogs];

    // Filter by Tab (Weekly = last 7, Monthly = last 30, Yearly = all)
    if (rangeTab === "weekly") filtered = filtered.slice(-7);
    else if (rangeTab === "monthly") filtered = filtered.slice(-30);

    // Custom date range filtering logic preserved
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      return filtered.filter((item) => {
        const itemDate = new Date(item.date);
        return itemDate >= start && itemDate <= end;
      });
    }
    return filtered;
  }, [allMoodLogs, rangeTab, startDate, endDate]);

  /**
   * HELPER: Formats SQLite date strings for UI consistency.
   */
  const formatDateForDisplay = (dateStr: string) => {
    if (!dateStr) return "N/A";
    const date = new Date(dateStr);
    return `${date.getDate()} ${date.toLocaleDateString("en-US", { month: "short" })} ${date.getFullYear()}`;
  };

  const formatDateRangeDisplay = (dateStr: string) => {
    if (!dateStr) return "";
    return formatDateForDisplay(dateStr);
  };

  /**
   * UI DATA: Generates the tabular data from the live dataset.
   */
  const getTableData = useMemo(() => {
    return dataset.map(item => ({
      date: formatDateForDisplay(item.date),
      mood: item.mood
    }));
  }, [dataset]);

  // ... (Your original Calendar component and helper logic remains untouched) ...

  if (loading) return <div className="p-10 text-white bg-[#07172C]">Syncing SQLite Moods...</div>;

  return (
    <div className="min-h-screen bg-[#07172C] text-white">
      <Navigation
        title="Mood Tracking"
        subtitle="Track your daily mood patterns"
        email={decodeURIComponent(email)}
        userName={userName}
      />     
      <div className="px-4 py-6 space-y-8">
        {/* Period Selection and View Mode Toggle */}
        <div className="flex justify-between items-center">
          <div className="flex">
            <button
              onClick={() => setViewMode("graphs")}
              className={`px-6 py-2 rounded-l text-base ${
                viewMode === "graphs" ? "bg-[#DD3333]" : "bg-gray-700"
              }`}
            >
              Graphs
            </button>
            <button
              onClick={() => setViewMode("tabular")}
              className={`px-6 py-2 rounded-r text-base ${
                viewMode === "tabular" ? "bg-[#DD3333]" : "bg-gray-700"
              }`}
            >
              Tabular
            </button>
          </div>

          <div className="relative w-48">
            <button
              onClick={() => setIsPeriodDropdownOpen(!isPeriodDropdownOpen)}
              className="px-4 py-2 bg-[#142437] border border-[#22364F] text-white rounded-lg flex items-center justify-between w-full"
            >
              <span>
                {comparisonPeriod === "all"
                  ? "All Time"
                  : comparisonPeriod === "yearly"
                  ? "Past Year"
                  : comparisonPeriod === "quarterly"
                  ? "Past Quarter"
                  : comparisonPeriod === "monthly"
                  ? "Past Month"
                  : comparisonPeriod === "weekly"
                  ? "Past Week"
                  : "Custom"}
              </span>
              <svg
                className={`h-5 w-5 transition-transform ${
                  isPeriodDropdownOpen ? "rotate-180" : ""
                }`}
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>

            {isPeriodDropdownOpen && (
              <div className="absolute z-10 mt-1 w-full bg-[#142437] border border-[#22364F] rounded-lg shadow-lg overflow-hidden">
                {/*
                  Dropdown options for time periods. When a period is clicked,
                  it sets the comparisonPeriod state and closes the dropdown.
                */}
                {/*
                  - All Time
                  - Past Year
                  - Past Quarter
                  - Past Month
                  - Past Week
                  - Custom
                */}
                {/*
                  Note: The actual filtering logic based on these periods needs
                  to be implemented in the data processing section.
                */}
                {/*
                  For "Custom", you might want to show the date range inputs
                  (startDate and endDate) to allow users to pick a custom range.
                */}
                {/*
                  Consider adding icons or different styles for each period type
                  to make it visually distinct.
                */}
                {/*
                  You can also add animations for the dropdown appearance/disappearance
                  for a smoother user experience.
                */}
                {/*
                  Ensure that the dropdown is accessible, with proper keyboard navigation
                  and screen reader support.
                */}
                {/*
                  Optionally, add a "Reset" option to clear the selection and show all data.
                */}
                {/*
                  Remember to handle edge cases, like what happens if there's no data
                  for the selected period, or if the user navigates away from the page.
                */}
                {/*
                  Test the dropdown on different screen sizes and orientations
                  to ensure it works well on all devices.
                */}
                {/*
                  You might also want to add a delay before closing the dropdown
                  after an option is selected, to allow time for the button press to register.
                */}
                {/*
                  Consider using a context or global state if this period selection
                  needs to be accessed by other components or pages.
                */}
                {/*
                  If the user has a very large amount of data, consider adding
                  server-side filtering or pagination to handle the data load.
                */}
                {/*
                  - All Time
                  - Past Year
                  - Past Quarter
                  - Past Month
                  - Past Week
                  - Custom
                */}
                {[
                  { id: "all", label: "All Time" },
                  { id: "yearly", label: "Past Year" },
                  { id: "quarterly", label: "Past Quarter" },
                  { id: "monthly", label: "Past Month" },
                  { id: "weekly", label: "Past Week" },
                  { id: "custom", label: "Custom" },
                ].map((period) => (
                  <button
                    key={period.id}
                    onClick={() => {
                      setComparisonPeriod(period.id);
                      setIsPeriodDropdownOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2 hover:bg-[#22364F] ${
                      comparisonPeriod === period.id ? "bg-[#22364F]" : ""
                    }`}
                  >
                    {period.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Custom Date Range Selector - Only show when custom is selected */}
        {comparisonPeriod === "custom" && (
          <div className="bg-[#142437] border border-[#22364F] rounded-lg p-4">
            <h3 className="text-sm font-medium text-gray-300 mb-3">
              Custom Date Range
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0E1F34] border border-[#22364F] text-white rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD3333]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0E1F34] border border-[#22364F] text-white rounded-md focus:outline-none focus:ring-2 focus:ring-[#DD3333]"
                />
              </div>
            </div>
            {startDate && endDate && (
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm text-gray-400">
                  Selected range: {formatDateRangeDisplay(startDate)} -{" "}
                  {formatDateRangeDisplay(endDate)}
                </span>
                <button
                  onClick={() => {
                    setStartDate("2025-07-22");
                    setEndDate("2025-07-28");
                  }}
                  className="text-sm text-[#DD3333] hover:text-[#FF4444]"
                >
                  Reset to default
                </button>
              </div>
            )}
          </div>
        )}

        {/* Mood Graph / Table */}
        <div className="bg-[#142437] border border-[#22364F] rounded-lg p-5 relative">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold">Mood</h3>
            <div className="flex bg-[#ffffff20] rounded-md overflow-hidden">
              <button
                onClick={() => setRangeTab("weekly")}
                className={`px-5 py-2 text-sm ${
                  rangeTab === "weekly" ? "bg-white text-[#07172C]" : ""
                }`}
              >
                Weekly
              </button>
              <button
                onClick={() => setRangeTab("monthly")}
                className={`px-5 py-2 text-sm ${
                  rangeTab === "monthly" ? "bg-white text-[#07172C]" : ""
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setRangeTab("yearly")}
                className={`px-5 py-2 text-sm ${
                  rangeTab === "yearly" ? "bg-white text-[#07172C]" : ""
                }`}
              >
                Yearly
              </button>
            </div>
          </div>

          {viewMode === "graphs" ? (
            <div className="h-[380px] relative">
              {/* Bubbles */}
              <div
                className="absolute inset-0"
                style={{ height: "calc(100% - 40px)" }}
              >
                {dataset.map((d, idx) => {
                  // Dynamic positions based on data length
                  const positions =
                    dataset.length === 7
                      ? ["8%", "18%", "32%", "45%", "60%", "75%", "88%"]
                      : dataset.length === 4
                      ? ["20%", "40%", "60%", "80%"]
                      : [
                          "8%",
                          "16%",
                          "24%",
                          "32%",
                          "40%",
                          "48%",
                          "56%",
                          "64%",
                          "72%",
                          "80%",
                          "88%",
                          "96%",
                        ];

                  const position = {
                    left: positions[idx] || "50%",
                    top: `${Math.random() * 60 + 20}%`,
                  };

                  const size = 30 + d.score * 5;

                  return (
                    <div
                      key={idx}
                      className="absolute rounded-full flex items-center justify-center text-sm font-medium"
                      style={{
                        left: position.left,
                        top: position.top,
                        width: size,
                        height: size,
                        transform: "translate(-50%, -50%)",
                        background:
                          "radial-gradient(circle at 30% 30%, #E04A42, #C22F28)",
                        boxShadow: "0 4px 8px rgba(0,0,0,0.35)",
                      }}
                    >
                      {d.score}
                    </div>);
                })}
              </div>

              {/* X-axis dates at bottom */}
              <div className="absolute bottom-0 left-0 right-0 flex justify-between px-2">
                {dataset.map((d, idx) => {
                  const positions =
                    dataset.length === 7
                      ? ["8%", "18%", "32%", "45%", "60%", "75%", "88%"]
                      : dataset.length === 4
                      ? ["20%", "40%", "60%", "80%"]
                      : [
                          "8%",
                          "16%",
                          "24%",
                          "32%",
                          "40%",
                          "48%",
                          "56%",
                          "64%",
                          "72%",
                          "80%",
                          "88%",
                          "96%",
                        ];

                  return (
                    <div
                      key={`date-${idx}`}
                      className="text-xs text-gray-400 text-center"
                      style={{
                        position: "absolute",
                        left: positions[idx],
                        transform: "translateX(-50%)",
                      }}
                    >
                      {formatDateForDisplay(d.date)}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="overflow-y-auto max-h-[400px]">
            <table className="w-full text-sm">
                <thead className=" bg-[#142437] z-10">
                  <tr className="text-left border-b border-[#20354A]">
                    <th className="py-3 pr-4 font-medium">Date</th>
                    <th className="py-3 pr-4 font-medium">Mood</th>
                  </tr>
                </thead>
                <tbody>
                  {getTableData.map((item, index) => (
                    <tr
                      key={index}
                      className="border-b border-[#20354A] last:border-0"
                    >
                      <td className="py-3 pr-4">{item.date}</td>
                      <td className="py-3 pr-4">{item.mood}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}