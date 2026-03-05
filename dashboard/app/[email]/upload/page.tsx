"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Navigation from "@/components/shared/Navigation";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

// CRITICAL: Pointing to your verified local Python Audit Backend
const API_BASE_URL = "http://192.168.0.101.168.0.1032:8000";

// Interface definitions preserved
interface DayData {
  weight: string;
  email: string;
  timestamp: string;
  Mood: { value: number; color: string };
  "Sleep Quality": { value: number; color: string };
  "Hunger Level": { value: number; color: string };
}

interface WeekData {
  [day: string]: any; 
  waist?: string;
  hip?: string;
}

interface WeeklyForms {
  [week: string]: WeekData;
}

export default function WeightScreen() {
  const params = useParams();
  const router = useRouter();
  const email = params.email as string;
  
  // UI States preserved from original design
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [viewMode, setViewMode] = useState<"graphs" | "tabular">("graphs");
  const [rangeTab, setRangeTab] = useState<"weekly" | "monthly" | "yearly">("weekly");
  const [comparisonPeriod, setComparisonPeriod] = useState<string>("all");
  const [isPeriodDropdownOpen, setIsPeriodDropdownOpen] = useState(false);
  const [startDate, setStartDate] = useState<string>("2025-07-22");
  const [endDate, setEndDate] = useState<string>("2025-07-28");
  const [userName, setUserName] = useState<string>("User");
  const [status, setStatus] = useState<string | null>(null); // Re-added status state

  // SQLite data states
  const [weeklyData, setWeeklyData] = useState<WeeklyForms | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // --- TRANSFORMATION HELPERS PRESERVED ---
  const formatDate = (timestamp: string) => {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    return `${date.getDate()} ${date.toLocaleDateString("en-US", { month: "short" })} ${date.getFullYear()}`;
  };

  const formatDateRangeDisplay = (dateStr: string) => {
    if (!dateStr) return "";
    return formatDate(dateStr);
  };

  const getDayName = (timestamp: string) => {
    if (!timestamp) return "";
    return new Date(timestamp).toLocaleDateString("en-US", { weekday: "short" });
  };

  const handleJsonUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setLoading(true);
      setStatus("Processing file..."); // Fixed setter call
      const reader = new FileReader();
      
      reader.onload = async (e) => {
        try {
          const jsonData = JSON.parse(e.target?.result as string);
          const res = await fetch(`${API_BASE_URL}/intake/upload-logs/${email}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(jsonData),
          });
          
          if (res.ok) {
            setStatus("Success: Data synced with SQLite.");
            window.location.reload();
          } else {
            setStatus("Error: Failed to sync with Python backend.");
          }
        } catch (err) {
          setStatus("Error: Invalid JSON file format.");
        }
      };
      reader.readAsText(file);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      if (!params?.email) return;
      try {
        setLoading(true);
        const decodedEmail = decodeURIComponent(params.email as string);
        const res = await fetch(`${API_BASE_URL}/intake/${decodedEmail}`);
        
        if (!res.ok) throw new Error("Weight data not found in SQLite.");
        const data = await res.json();
        
        setUserName(data.full_name || "User");

        if (data.weight_logs) {
          const forms: WeeklyForms = {};
          data.weight_logs.forEach((log: any) => {
            const weekKey = `week${log.week_number || 1}`;
            if (!forms[weekKey]) forms[weekKey] = {};
            const dayName = new Date(log.timestamp).toLocaleDateString("en-US", { weekday: "long" });
            
            forms[weekKey][dayName] = {
              weight: log.weight?.toString() || "",
              email: data.email,
              timestamp: log.timestamp,
              Mood: { value: log.mood_score || 0, color: "blue" },
              "Sleep Quality": { value: log.sleep_score || 0, color: "green" },
              "Hunger Level": { value: log.hunger_score || 0, color: "amber" },
            };
          });
          setWeeklyData(forms);
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [params?.email]);

  const calculateDailyWeights = () => {
    if (!weeklyData) return [];
    const allDays: any[] = [];
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

    Object.entries(weeklyData).forEach(([_, weekData]) => {
      days.forEach((day) => {
        const dayData = weekData[day];
        if (!dayData || !dayData.weight) return;
        allDays.push({
          date: dayData.timestamp,
          formattedDate: formatDate(dayData.timestamp),
          weight: parseFloat(dayData.weight).toFixed(1),
          dayName: getDayName(dayData.timestamp),
        });
      });
    });

    return allDays.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  };

  const calculateMonthlyAverages = () => {
    const dailyData = calculateDailyWeights();
    const monthlyData: { [key: string]: { total: number; count: number } } = {};

    dailyData.forEach((day) => {
      const date = new Date(day.date);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      if (!monthlyData[monthKey]) monthlyData[monthKey] = { total: 0, count: 0 };
      monthlyData[monthKey].total += parseFloat(day.weight);
      monthlyData[monthKey].count += 1;
    });

    return Object.entries(monthlyData).map(([monthKey, data]) => ({
      label: new Date(monthKey + "-01").toLocaleDateString("en-US", { month: "short", year: "numeric" }),
      weight: (data.total / data.count).toFixed(1),
      month: monthKey
    })).sort((a, b) => new Date(a.month + "-01").getTime() - new Date(b.month + "-01").getTime());
  };

  const getFilteredData = () => {
    const dailyData = calculateDailyWeights();
    if (!dailyData.length) return [];

    switch (rangeTab) {
      case "weekly": return dailyData.slice(-7);
      case "monthly": return dailyData.slice(-30);
      case "yearly": return calculateMonthlyAverages();
      default: return dailyData;
    }
  };

  const WeightTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-gray-900 text-white p-3 rounded-lg border border-gray-700">
          <p className="font-medium">{rangeTab === "yearly" ? data.label : `${data.dayName} - ${data.formattedDate}`}</p>
          <p style={{ color: payload[0].color }}><strong>Weight:</strong> {payload[0].value} kg</p>
        </div>
      );
    }
    return null;
  };

  if (loading) return <div className="p-10 text-white bg-[#07172C]">Syncing SQLite Weights...</div>;

  return (
    <div className="min-h-screen bg-[#07172C] text-white">
      <Navigation title="Weight" subtitle="Track your weight progress" email={decodeURIComponent(email)} userName={userName} />
      
      <div className="px-4 py-6 space-y-8">
        <div className="bg-[#142437] border border-[#22364F] rounded-lg p-6">
          <h1 className="text-2xl font-bold mb-4">Upload Body Composition JSON</h1>
          <input
            type="file"
            accept=".json"
            ref={fileInputRef}
            className="hidden"
            onChange={handleJsonUpload}
            disabled={loading}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className={`w-full py-2 rounded font-medium ${
              loading
                ? "bg-gray-600 cursor-not-allowed"
                : "bg-blue-600 hover:bg-blue-700 text-white"
            }`}
          >
            {loading ? "Processing..." : "Select JSON to Audit"}
          </button>
          {status && (
            <p
              className={`mt-4 p-2 rounded text-sm ${
                status.includes("Success") ? "bg-green-900/50 text-green-300" : "bg-red-900/50 text-red-300"
              }`}
            >
              {status}
            </p>
          )}
        </div>

        {/* Design preserved: Charts/Tabs section */}
        <div className="flex bg-gray-700 w-fit rounded-lg overflow-hidden mb-6">
          <button onClick={() => setViewMode("graphs")} className={`px-6 py-2 ${viewMode === "graphs" ? "bg-[#DD3333]" : ""}`}>Graphs</button>
          <button onClick={() => setViewMode("tabular")} className={`px-6 py-2 ${viewMode === "tabular" ? "bg-[#DD3333]" : ""}`}>Tabular</button>
        </div>

        {viewMode === "graphs" ? (
          <div className="h-[400px] bg-[#142437] p-5 rounded-lg border border-[#22364F]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={getFilteredData()}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey={rangeTab === "yearly" ? "label" : "formattedDate"} stroke="#94a3b8" />
                <YAxis domain={["dataMin - 2", "dataMax + 2"]} stroke="#94a3b8" />
                <Tooltip content={<WeightTooltip />} />
                <Line type="monotone" dataKey="weight" stroke="#DD3333" strokeWidth={3} dot={{ fill: "#DD3333", r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="bg-[#142437] rounded-lg border border-[#22364F] overflow-hidden">
             <table className="w-full text-left text-sm">
                <thead className="bg-[#0E1F34] text-gray-400">
                   <tr>
                      <th className="px-6 py-3">Date</th>
                      <th className="px-6 py-3">Weight</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-[#22364F]">
                   {getFilteredData().slice().reverse().map((item: any, idx: number) => (
                      <tr key={idx}>
                         <td className="px-6 py-4">{rangeTab === "yearly" ? item.label : item.formattedDate}</td>
                         <td className="px-6 py-4">{item.weight} kg</td>
                      </tr>
                   ))}
                </tbody>
             </table>
          </div>
        )}
      </div>
    </div>
  );
}