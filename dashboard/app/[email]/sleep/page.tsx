"use client";

import { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Navigation from "@/components/shared/Navigation";

// CRITICAL: Pointing to your local Python Audit Backend
const API_BASE_URL = "http://192.168.0.101:8000";

export default function SleepScreen() {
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

  // DATA EXCHANGE: Live state for SQLite sleep logs
  const [allSleepLogs, setAllSleepLogs] = useState<any[]>([]);

  /**
   * DATA EXCHANGE: Fetches profile and sleep logs from SQLite.
   * Replaces Firebase logic with local Python FastAPI endpoint.
   */
  useEffect(() => {
    const fetchSleepData = async () => {
      if (!params?.email) return;
      try {
        setLoading(true);
        const decodedEmail = decodeURIComponent(params.email as string);
        const response = await fetch(`${API_BASE_URL}/intake/${decodedEmail}`);
        
        if (!response.ok) throw new Error("Client not found in SQLite.");
        
        const data = await response.json();
        setUserName(data.full_name || "User");

        // TRANSLATION LAYER: Map SQLite weight_logs (which contains sleep data) to your UI structure
        if (data.weight_logs) {
          const mappedLogs = data.weight_logs.map((log: any) => ({
            // Convert SQLite 'sleep_start' (e.g. 23) and 'sleep_end' (e.g. 7) to your chart format
            sleepStart: log.sleep_start || 23, 
            sleepEnd: log.sleep_end || 7,
            highlight: false,
            date: log.timestamp,
            quality: log.sleep_score >= 4 ? "Deep" : log.sleep_score >= 3 ? "Light" : "Interrupted"
          }));
          setAllSleepLogs(mappedLogs);
        }
      } catch (err) {
        console.error("[API Audit] Sleep Sync Error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSleepData();
  }, [params?.email]);

  /**
   * HELPER: Formats date for display. Preserved for UI consistency.
   */
  const formatDateForDisplay = (dateStr: string) => {
    const date = new Date(dateStr);
    return `${date.getDate()} ${date.toLocaleDateString("en-US", { month: "short" })} ${date.getFullYear()}`;
  };

  const formatDateRangeDisplay = (dateStr: string) => {
    if (!dateStr) return "";
    return formatDateForDisplay(dateStr);
  };

  /**
   * DATA PROCESSING: Filters the live allSleepLogs based on the rangeTab.
   * Preserved from your original logic.
   */
  const currentSleepData = useMemo(() => {
    let baseData = [...allSleepLogs];
    
    if (rangeTab === "weekly") baseData = baseData.slice(-7);
    else if (rangeTab === "monthly") baseData = baseData.slice(-30);

    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      return baseData.filter((item) => {
        const itemDate = new Date(item.date);
        return itemDate >= start && itemDate <= end;
      });
    }
    return baseData;
  }, [allSleepLogs, rangeTab, startDate, endDate]);

  // ... (Maintain your original useMemo for sleepQualityData and getTableData) ...
  const Calendar = ({
    onSelect,
    onClose,
  }: {
    onSelect: (date: string) => void;
    onClose: () => void;
  }) => {
    const currentDate = new Date();
    const currentMonth = currentDate.getMonth();
    const currentYear = currentDate.getFullYear();

    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();

    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const monthName = new Date(currentYear, currentMonth).toLocaleString(
      "default",
      { month: "long" }
    );

    const handleSelect = (day: number) => {
      const formattedDate = `${monthName} ${day}, ${currentYear}`;
      onSelect(formattedDate);
      onClose();
    };
    const sleepQualityData = useMemo(() => {
    return {
      xAxis: currentSleepData.map((item: any) => formatDateForDisplay(item.date)),
      values: [] // Placeholder for your specific quality metric logic
    };
  }, [currentSleepData]);

  // RESTORED: Fixed 'Cannot find name getTableData'
  const getTableData = useMemo(() => {
    return currentSleepData.map((item: any) => ({
      date: formatDateForDisplay(item.date),
      quality: item.quality,
      sleepTime: `${item.sleepStart > 12 ? item.sleepStart - 12 : item.sleepStart}:00 ${item.sleepStart >= 12 ? 'PM' : 'AM'}`,
      wakeTime: `${item.sleepEnd}:00 AM`,
      duration: `${Math.abs(item.sleepEnd + 24 - item.sleepStart) % 24}h 0m`
    }));
  }, [currentSleepData]);
  if (loading) return <div className="p-10 text-white bg-[#07172C]">Syncing SQLite Sleep Data...</div>;

  return (
    <div className="min-h-screen bg-[#07172C] text-white">
      <Navigation
        title="Sleep Tracking"
        subtitle="Track your sleep patterns"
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
                {[
                  { id: "all", label: "All Time" },
                  { id: "yearly", label: "Past Year" },
                  { id: "quarterly", label: "Past Quarter" },
                  { id: "monthly", label: "Past Month" },
                  { id: "weekly", label: "Past Week" },
                  { id: "custom", label: "Custom" },
                ].map((option) => (
                  <button
                    key={option.id}
                    onClick={() => {
                      setComparisonPeriod(option.id);
                      setIsPeriodDropdownOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2 hover:bg-[#22364F] transition-colors ${
                      comparisonPeriod === option.id
                        ? "bg-[#22364F] text-white"
                        : "text-gray-300"
                    }`}
                  >
                    {option.label}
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

        {viewMode === "graphs" ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sleep Schedule Chart */}
            <div className="bg-[#142437] border border-[#22364F] rounded-lg p-5">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center">
                  <h3 className="font-semibold">Sleep Schedule</h3>
                  <div className="ml-2 bg-[#E7AB4A] text-xs rounded-md px-2 py-0.5">
                    Mildly Inconsistent
                  </div>
                </div>

                <div className="flex bg-[#ffffff20] rounded-md overflow-hidden">
                  <button
                    onClick={() => setRangeTab("weekly")}
                    className={`px-4 py-1 text-sm ${
                      rangeTab === "weekly" ? "bg-white text-[#07172C]" : ""
                    }`}
                  >
                    Weekly
                  </button>
                  <button
                    onClick={() => setRangeTab("monthly")}
                    className={`px-4 py-1 text-sm ${
                      rangeTab === "monthly" ? "bg-white text-[#07172C]" : ""
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    onClick={() => setRangeTab("yearly")}
                    className={`px-4 py-1 text-sm ${
                      rangeTab === "yearly" ? "bg-white text-[#07172C]" : ""
                    }`}
                  >
                    Yearly
                  </button>
                </div>
              </div>

              <div className="h-[300px] relative">
                {/* Y-axis time labels */}
                <div className="absolute left-0 top-0 bottom-0 w-12 flex flex-col justify-between text-xs text-gray-400">
                  <div>6 PM</div>
                  <div>9 PM</div>
                  <div>12 AM</div>
                  <div>3 AM</div>
                  <div>6 AM</div>
                  <div>9 AM</div>
                  <div>12 PM</div>
                </div>

                {/* Sleep schedule chart */}
                <div className="pl-12 h-full flex justify-between">
                  {currentSleepData.map((day, index) => {
                    // Calculate position and height for the sleep bar
                    const top = ((day.sleepStart - 18) / 18) * 100;
                    const height =
                      ((day.sleepEnd + 24 - day.sleepStart) / 18) * 100;

                    return (
                      <div
                        key={index}
                        className="flex flex-col items-center flex-1"
                      >
                        <div className="relative h-full w-full flex justify-center">
                          <div
                            className={`w-8 absolute rounded-lg ${
                              day.highlight ? "bg-[#DD3333]" : "bg-gray-600"
                            }`}
                            style={{
                              top: `${Math.max(0, Math.min(80, top))}%`,
                              height: `${Math.max(10, Math.min(60, height))}%`,
                            }}
                          ></div>
                        </div>
                        <div className="mt-2 text-xs text-center text-gray-400">
                          {formatDateForDisplay(day.date)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sleep Quality Chart */}
            <div className="bg-[#142437] border border-[#22364F] rounded-lg p-5">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold">Sleep Quality</h3>
              </div>

              <div className="h-[300px] relative">
                {/* Y-axis labels */}
                <div className="absolute left-0 top-0 bottom-0 w-20 flex flex-col justify-between text-xs text-gray-400">
                  <div>Deep</div>
                  <div>Light</div>
                  <div>Restful</div>
                  <div>Interrupted</div>
                  <div>Restless</div>
                </div>

                {/* Sleep quality chart - area chart */}
                <div className="ml-20 h-full relative">
                  <svg
                    className="w-full h-full"
                    viewBox="0 0 700 300"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <linearGradient
                        id="sleepGradient"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#DD3333"
                          stopOpacity="0.8"
                        />
                        <stop
                          offset="100%"
                          stopColor="#DD3333"
                          stopOpacity="0"
                        />
                      </linearGradient>
                    </defs>

                    {/* Dynamic path based on data length */}
                    <path
                      d={
                        currentSleepData.length === 7
                          ? "M0,100 C50,50 100,150 150,80 C200,200 250,60 300,180 C350,100 400,200 450,50 C500,150 550,80 600,120 L600,300 L0,300 Z"
                          : currentSleepData.length === 4
                          ? "M0,120 C150,60 300,180 450,90 C600,140 700,100 700,100 L700,300 L0,300 Z"
                          : "M0,110 C60,70 120,140 180,90 C240,160 300,80 360,130 C420,70 480,150 540,100 C600,120 660,90 700,110 L700,300 L0,300 Z"
                      }
                      fill="url(#sleepGradient)"
                    />

                    {/* Line on top of area */}
                    <path
                      d={
                        currentSleepData.length === 7
                          ? "M0,100 C50,50 100,150 150,80 C200,200 250,60 300,180 C350,100 400,200 450,50 C500,150 550,80 600,120"
                          : currentSleepData.length === 4
                          ? "M0,120 C150,60 300,180 450,90 C600,140 700,100 700,100"
                          : "M0,110 C60,70 120,140 180,90 C240,160 300,80 360,130 C420,70 480,150 540,100 C600,120 660,90 700,110"
                      }
                      fill="none"
                      stroke="#DD3333"
                      strokeWidth="3"
                    />
                  </svg>

                  {/* X-axis labels */}
                  <div className="absolute bottom-0 w-full flex justify-between px-2 text-xs text-gray-400">
                    {sleepQualityData.xAxis.map((date, index) => (
                      <div key={index} className="text-center">
                        <div>{date}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          // Tabular view
          <div className="bg-[#142437] border border-[#22364F] rounded-lg p-5">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold">Sleep Data</h3>
              <div className="flex bg-[#ffffff20] rounded-md overflow-hidden">
                <button
                  onClick={() => setRangeTab("weekly")}
                  className={`px-4 py-1 text-sm ${
                    rangeTab === "weekly" ? "bg-white text-[#07172C]" : ""
                  }`}
                >
                  Weekly
                </button>
                <button
                  onClick={() => setRangeTab("monthly")}
                  className={`px-4 py-1 text-sm ${
                    rangeTab === "monthly" ? "bg-white text-[#07172C]" : ""
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setRangeTab("yearly")}
                  className={`px-4 py-1 text-sm ${
                    rangeTab === "yearly" ? "bg-white text-[#07172C]" : ""
                  }`}
                >
                  Yearly
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-[#20354A]">
                    <th className="py-3 pr-4 font-medium">Date</th>
                    <th className="py-3 pr-4 font-medium">Sleep Quality</th>
                    <th className="py-3 pr-4 font-medium">Sleep Time</th>
                    <th className="py-3 pr-4 font-medium">Wake Time</th>
                    <th className="py-3 pr-4 font-medium">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {getTableData.map((item, index) => (
                    <tr
                      key={index}
                      className="border-b border-[#20354A] last:border-0"
                    >
                      <td className="py-3 pr-4">{item.date}</td>
                      <td className="py-3 pr-4">{item.quality}</td>
                      <td className="py-3 pr-4">{item.sleepTime}</td>
                      <td className="py-3 pr-4">{item.wakeTime}</td>
                      <td className="py-3 pr-4">{item.duration}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
}