"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// ✅ Verify this matches your running backend IP
const API_BASE_URL = "http://192.168.0.101:8000";

/**
 * Interface mapping for individual measurement logs from Python.
 */
interface CircumferenceLog {
  date?: string;        // Optional because yearly data uses 'month'
  month?: string;       // Optional because raw logs use 'date'
  label?: string;       // Used for yearly X-Axis
  formattedDate?: string; 
  dayName?: string;      
  waist: number;
  hip: number;
}

export default function CircumferenceScreen() {
  const params = useParams();
  const router = useRouter();
  const email = params.email as string;

  // UI state management preserved from your original design
  const [viewMode, setViewMode] = useState<"graphs" | "tabular">("graphs");
  const [rangeTab, setRangeTab] = useState<"weekly" | "monthly" | "yearly">("weekly");
  const [comparisonPeriod, setComparisonPeriod] = useState<string>("all");
  const [isPeriodDropdownOpen, setIsPeriodDropdownOpen] = useState(false);
  const [startDate, setStartDate] = useState<string>("2025-07-22");
  const [endDate, setEndDate] = useState<string>("2025-07-28");
  const [userName, setUserName] = useState<string>("User");
  const [loading, setLoading] = useState(true);

  // Layout State
  const [showNav, setShowNav] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());

  const formatDateRangeDisplay = (dateStr: string) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    return `${date.getDate()} ${date.toLocaleDateString("en-US", { month: "short" })} ${date.getFullYear()}`;
  };

  const CircumferenceTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-gray-900 text-white p-3 rounded-lg shadow-lg border border-gray-700">
          <p className="font-medium">{rangeTab === "yearly" ? data.label : `${data.dayName} - ${data.formattedDate}`}</p>
          {payload.map((entry: any) => (
            <p key={entry.dataKey} style={{ color: entry.color }}>
              <strong>{entry.dataKey === "waist" ? "Waist" : "Hip"}:</strong> {entry.value} cm
            </p>
          ))}
        </div>
      );
    }
    return null;
  };
  
  // DATA EXCHANGE: Dynamic state for live SQLite data instead of dummy arrays
  const [circumferenceData, setCircumferenceData] = useState<CircumferenceLog[]>([]);

  useEffect(() => {
    const fetchCircumferenceData = async () => {
      if (!email) return;
      try {
        setLoading(true);
        const decodedEmail = decodeURIComponent(email).toLowerCase();
        
        // Fetch consolidated data from backend
        const res = await fetch(`${API_BASE_URL}/intake/${decodedEmail}`);
        if (!res.ok) throw new Error("Failed to reach Python backend");
        
        const data = await res.json();
        setUserName(data.full_name || "New Student");
        
        // TRANSLATION: Map the SQL response to your UI's expected object structure
        if (data.circumference_logs && Array.isArray(data.circumference_logs)) {
          const mappedLogs = data.circumference_logs.map((log: any) => ({
              date: log.timestamp.split('T')[0], // Extract YYYY-MM-DD
              formattedDate: new Date(log.timestamp).toLocaleDateString("en-US", { day: 'numeric', month: 'short', year: 'numeric' }), 
              dayName: new Date(log.timestamp).toLocaleDateString("en-US", { weekday: "short" }),
              waist: parseFloat(log.waist) || 0,
              hip: parseFloat(log.hip) || 0
          }));
          
          // Sort Chronologically
          mappedLogs.sort((a: any, b: any) => new Date(a.date!).getTime() - new Date(b.date!).getTime());

          setCircumferenceData(mappedLogs);
        }

      } catch (err) {
        console.error("[API Audit] Error syncing circumference:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchCircumferenceData();
  }, [email]);

  /**
   * Logic for filtering and yearly averaging remains 100% identical
   * to your original work, but now uses the dynamic 'circumferenceData' state.
   */
  const getCircumferenceData = (): any[] => {
    let filteredData = [...circumferenceData];

    // 1. Filter by Custom Date Range
    if (comparisonPeriod === "custom" && startDate && endDate) {
      const startDateObj = new Date(startDate);
      const endDateObj = new Date(endDate);
      endDateObj.setHours(23, 59, 59, 999);

      filteredData = circumferenceData.filter((day) => {
        const dayDate = new Date(day.date!); 
        return dayDate >= startDateObj && dayDate <= endDateObj;
      });
    } 
    
    // 2. Filter by Comparison Periods (Weekly, Monthly, etc.)
    else if (comparisonPeriod !== "all") {
      const now = new Date();
      const cutoffDate = new Date();

      switch (comparisonPeriod) {
        case "weekly": cutoffDate.setDate(now.getDate() - 7); break;
        case "monthly": cutoffDate.setMonth(now.getMonth() - 1); break;
        case "quarterly": cutoffDate.setMonth(now.getMonth() - 3); break;
        case "yearly": cutoffDate.setFullYear(now.getFullYear() - 1); break;
      }

      filteredData = circumferenceData.filter(
        (day) => new Date(day.date!) >= cutoffDate
      );
    }

    // 3. Apply Yearly Averaging Logic
    if (rangeTab === "yearly") {
      const monthlyData: {
        [month: string]: { waistTotal: number; hipTotal: number; count: number };
      } = {};

      filteredData.forEach((day) => {
        const date = new Date(day.date!); // Assertion added to fix 'undefined' error
        const monthKey = `${date.getFullYear()}-${String(
          date.getMonth() + 1
        ).padStart(2, "0")}`;

        if (!monthlyData[monthKey]) {
          monthlyData[monthKey] = { waistTotal: 0, hipTotal: 0, count: 0 };
        }

        monthlyData[monthKey].waistTotal += day.waist;
        monthlyData[monthKey].hipTotal += day.hip;
        monthlyData[monthKey].count += 1;
      });

      // Return as 'any' to stop the property conflict between 'month' and 'date'
      return Object.entries(monthlyData).map(([monthKey, data]) => ({
        month: monthKey,
        label: new Date(monthKey + "-01").toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
        }),
        waist: parseFloat((data.waistTotal / data.count).toFixed(1)),
        hip: parseFloat((data.hipTotal / data.count).toFixed(1)),
        formattedDate: new Date(monthKey + "-01").toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
        }),
      })) as any[]; 
    }

    // Default return for Weekly/Monthly views
    return (rangeTab === "weekly" ? filteredData.slice(-7) : filteredData.slice(-30)) as any[];
  };

  // --- LAYOUT HELPERS ---
  const generateDateStrip = () => {
    const days = ["S", "M", "T", "W", "Th", "F", "S"];
    const today = new Date();
    const dates = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      dates.push({
        day: days[date.getDay()],
        date: date.getDate(),
        fullDate: new Date(date),
        isSelected: date.toDateString() === selectedDate.toDateString(),
        isToday: date.toDateString() === today.toDateString(),
      });
    }
    return dates;
  };

  const menuItems = [
    { label: "Dashboard", path: "/", icon: <DashboardIcon /> },
    { label: "Overview", path: "/", icon: <OverviewIcon /> },
    //{ label: "Details", path: "/details", icon: <DetailsIcon /> },
    //{ label: "Steps", path: "/steps", icon: <StepsIcon /> },
    { label: "Energy", path: "/energy", icon: <EnergyIcon /> },
    { label: "Macro", path: "/macro", icon: <NutritionIcon /> },
    //{ label: "Weight", path: "/weight", icon: <WeightIcon /> },
    //{ label: "Circumference", path: "/circumference", icon: <CircumferenceIcon /> },
    { label: "Workout", path: "/program", icon: <WorkoutIcon /> },
    // { label: "Sleep", path: "/sleep", icon: <SleepIcon /> },
    // { label: "Mood", path: "/mood", icon: <MoodIcon /> },
    
  ];

  const CloseIcon = () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" /></svg>;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#07172C] text-white flex items-center justify-center">
        <div className="px-4 py-6 flex justify-center items-center h-64 text-gray-400 italic">
          Fetching SQLite Body Comp logs...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07172C] text-white font-sans relative">
      
      {/* ✅ MAIN CONTENT WRAPPER */}
      <div className="flex flex-col h-screen overflow-hidden">
        
        {/* ✅ TOP BAR */}
        <div className="flex justify-between items-center px-6 pt-6 pb-4 shrink-0">
            {/* Left Side: Menu Toggle */}
            <div className="flex items-center gap-4">
                <button onClick={() => setShowNav(true)} className="text-white p-2 hover:bg-white/10 rounded-lg transition-colors">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
                </button>
                <div className="hidden sm:block">
                    <h1 className="text-xl font-bold">Circumference</h1>
                    <p className="text-xs text-gray-400">Waist & Hip Tracking</p>
                </div>
            </div>

            {/* Right Side: Date Strip */}
            <div className="hidden lg:flex space-x-1 lg:space-x-2 items-center">
                {generateDateStrip().map((item, idx) => (
                    <button key={idx} onClick={() => setSelectedDate(item.fullDate)} className={`flex flex-col items-center justify-center w-[34px] h-[60px] rounded-full transition-all ${item.isSelected ? "bg-[#616A77]/50" : "border border-white/10 hover:border-white/30"}`}>
                        <span className="text-[10px] font-medium text-white/60 mb-1">{item.day}</span>
                        <div className={`flex items-center justify-center w-7 h-7 ${item.isSelected ? "bg-[#DD3333] rounded-full" : ""}`}>
                            <span className={`text-sm ${item.isSelected ? "font-bold text-white" : "text-white/90"}`}>{item.date}</span>
                        </div>
                    </button>
                ))}
            </div>
        </div>

        {/* ✅ SCROLLABLE CONTENT AREA */}
        <div className="flex-1 overflow-y-auto px-4 lg:px-8 pb-20 [&::-webkit-scrollbar]:hidden">
            <div className="max-w-7xl mx-auto space-y-8 mt-4">
               
               {/* Period Selection and View Mode Toggle */}
               <div className="flex justify-between items-center">
                 <div className="flex bg-[#142437] p-1 rounded-lg border border-[#22364F]">
                   <button onClick={() => setViewMode("graphs")} className={`px-6 py-2 rounded text-sm transition-all ${viewMode === "graphs" ? "bg-[#DD3333] text-white" : "text-gray-400 hover:text-white"}`}>Graphs</button>
                   <button onClick={() => setViewMode("tabular")} className={`px-6 py-2 rounded text-sm transition-all ${viewMode === "tabular" ? "bg-[#DD3333] text-white" : "text-gray-400 hover:text-white"}`}>Tabular</button>
                 </div>

                 <div className="relative w-48">
                   <button onClick={() => setIsPeriodDropdownOpen(!isPeriodDropdownOpen)} className="px-4 py-2 bg-[#142437] border border-[#22364F] text-white rounded-lg flex items-center justify-between w-full text-sm">
                     <span>
                       {comparisonPeriod === "all" ? "All Time" : comparisonPeriod === "yearly" ? "Past Year" : comparisonPeriod === "quarterly" ? "Past Quarter" : comparisonPeriod === "monthly" ? "Past Month" : comparisonPeriod === "weekly" ? "Past Week" : "Custom"}
                     </span>
                     <svg className={`h-4 w-4 transition-transform ${isPeriodDropdownOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                   </button>

                   {isPeriodDropdownOpen && (
                     <div className="absolute z-10 mt-1 w-full bg-[#142437] border border-[#22364F] rounded-lg shadow-lg overflow-hidden">
                       {[{ id: "all", label: "All Time" }, { id: "yearly", label: "Past Year" }, { id: "quarterly", label: "Past Quarter" }, { id: "monthly", label: "Past Month" }, { id: "custom", label: "Custom" }].map((period) => (
                         <button key={period.id} onClick={() => { setComparisonPeriod(period.id); setIsPeriodDropdownOpen(false); }} className={`w-full text-left px-4 py-2 text-sm hover:bg-[#22364F] ${comparisonPeriod === period.id ? "bg-[#22364F]" : ""}`}>{period.label}</button>
                       ))}
                     </div>
                   )}
                 </div>
               </div>

               {/* Custom Date Range Selector */}
               {comparisonPeriod === "custom" && (
                 <div className="bg-[#142437] border border-[#22364F] rounded-lg p-4">
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                     <div><label className="block text-xs text-gray-400 mb-1">Start Date</label><input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 bg-[#0E1F34] border border-[#22364F] text-white rounded-md text-sm" /></div>
                     <div><label className="block text-xs text-gray-400 mb-1">End Date</label><input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 bg-[#0E1F34] border border-[#22364F] text-white rounded-md text-sm" /></div>
                   </div>
                 </div>
               )}

               {/* Graph/Table Card */}
               <div className="bg-[#142437] border border-[#22364F] rounded-2xl p-6 shadow-2xl">
                 <div className="flex justify-between items-center mb-6">
                   <div className="flex items-center space-x-4">
                     <h2 className="text-xl font-bold flex items-center gap-2"><span className="w-2 h-6 bg-[#FF6B6B] rounded-full"></span>Measurements</h2>
                     <div className="flex space-x-2">
                       <div className="bg-[#4CAF50]/20 text-[#4CAF50] text-xs rounded px-2 py-1 border border-[#4CAF50]/30">On Track</div>
                     </div>
                   </div>
                   <div className="flex bg-[#0E1F34] rounded-lg p-1 border border-[#22364F]">
                      {["weekly", "monthly", "yearly"].map(t => (
                        <button key={t} onClick={() => setRangeTab(t as any)} className={`px-4 py-1 text-xs rounded transition-all ${rangeTab === t ? 'bg-white text-[#07172C] font-bold' : 'text-gray-500 hover:text-gray-300'}`}>
                          {t.toUpperCase()}
                        </button>
                      ))}
                   </div>
                 </div>

                 {viewMode === "graphs" ? (
                   <div className="h-[400px]">
                     {getCircumferenceData().length === 0 ? (
                       <div className="flex items-center justify-center h-full text-gray-400">No data available</div>
                     ) : (
                       <ResponsiveContainer width="100%" height="100%">
                         <LineChart data={getCircumferenceData()}>
                           <CartesianGrid strokeDasharray="3 3" stroke="#22364F" vertical={false} />
                           <XAxis dataKey={rangeTab === "yearly" ? "label" : "formattedDate"} stroke="#9CA3AF" fontSize={12} tickMargin={10} axisLine={false} tickLine={false} />
                           <YAxis stroke="#9CA3AF" fontSize={12} domain={["dataMin - 5", "dataMax + 5"]} axisLine={false} tickLine={false} />
                           <Tooltip content={<CircumferenceTooltip />} />
                           <Line type="monotone" dataKey="hip" stroke="#FF6B6B" strokeWidth={3} dot={{ fill: "#FF6B6B", r: 4 }} activeDot={{ r: 6 }} name="Hip" />
                           <Line type="monotone" dataKey="waist" stroke="#4ECDC4" strokeWidth={3} dot={{ fill: "#4ECDC4", r: 4 }} activeDot={{ r: 6 }} name="Waist" />
                         </LineChart>
                       </ResponsiveContainer>
                     )}
                   </div>
                 ) : (
                   <div className="overflow-x-auto rounded-xl border border-[#22364F]">
                     <table className="w-full text-sm text-left">
                       <thead className="bg-[#07172C] text-gray-500 uppercase text-[10px] font-bold tracking-widest border-b border-[#22364F]">
                         <tr>
                           <th className="py-3 pl-4">{rangeTab === "yearly" ? "Month" : "Date"}</th>
                           <th className="py-3">Waist</th>
                           <th className="py-3">Hip</th>
                           <th className="py-3 text-right pr-4">Change</th>
                         </tr>
                       </thead>
                       <tbody className="bg-[#0B1F35]/50">
                         {getCircumferenceData().slice().reverse().map((item, i, arr) => {
                           const nextItem = arr[i + 1];
                           const waistChange = nextItem ? (item.waist - nextItem.waist).toFixed(1) : null;
                           return (
                             <tr key={i} className="border-b border-[#22364F] hover:bg-white/[0.02]">
                               <td className="py-3 pl-4 text-gray-300">{rangeTab === "yearly" ? item.label : item.formattedDate}</td>
                               <td className="py-3 font-bold text-white">{item.waist} cm</td>
                               <td className="py-3 font-bold text-white">{item.hip} cm</td>
                               <td className="py-3 text-right pr-4">
                                 {waistChange ? (
                                   <span className={parseFloat(waistChange) > 0 ? "text-red-400" : "text-green-400"}>
                                     {parseFloat(waistChange) > 0 ? "+" : ""}{waistChange} cm
                                   </span>
                                 ) : <span className="text-gray-500">-</span>}
                               </td>
                             </tr>
                           );
                         })}
                       </tbody>
                     </table>
                   </div>
                 )}
               </div>
            </div>
        </div>
      </div>

      {/* ✅ SLIDE-OUT MENU */}
      <div 
        className={`fixed top-0 left-0 h-full w-[240px] bg-[#0B1F35]/95 border-r border-white/10 z-50 transform transition-transform duration-300 ease-in-out ${
            showNav ? "translate-x-0" : "-translate-x-full"
        }`}
      >
         <div className="p-6 flex justify-between items-center">
            <h1 className="text-xl font-bold text-[#3B82F6]">CYMRON</h1>
            <button onClick={() => setShowNav(false)} className="text-white hover:text-red-500"><CloseIcon /></button>
         </div>
        <nav className="mt-4">
          {menuItems.map((item, i) => (
            <button key={i} onClick={() => { router.push(item.label === "Dashboard" ? "/" : `/${params.email}${item.path}`); setShowNav(false); }} className={`flex items-center w-full py-4 px-6 text-white/80 hover:bg-[#1e3252]/50 hover:text-white transition-colors ${item.label === "Circumference" ? "bg-[#1e3252] text-white" : ""}`}>
              <span className="mr-3">{item.icon}</span>
              <span className="text-lg">{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
      
      {showNav && <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40" onClick={() => setShowNav(false)} />}
    </div>
  );
}