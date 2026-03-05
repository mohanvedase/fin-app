"use client";

import { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

// ✅ Verify this matches your running backend IP
const API_BASE_URL = "http://192.168.0.103:8000";

export default function WeightScreen() {
  const params = useParams();
  const router = useRouter();
  const email = params.email as string;

  // --- EXISTING STATE ---
  const [viewMode, setViewMode] = useState<"graphs" | "tabular">("graphs");
  const [rangeTab, setRangeTab] = useState<"weekly" | "monthly" | "yearly">("weekly");
  const [userName, setUserName] = useState<string>("User");
  const [loading, setLoading] = useState(true);
  const [sqliteWeightLogs, setSqliteWeightLogs] = useState<any[]>([]);

  // --- LAYOUT STATE ---
  const [showNav, setShowNav] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());

  // 1. Fetch Weight Data from SQLite via Python API
  useEffect(() => {
    const fetchData = async () => {
      if (!email) return;
      try {
        setLoading(true);
        const decodedEmail = decodeURIComponent(email).toLowerCase();
        
        const response = await fetch(`${API_BASE_URL}/intake/${decodedEmail}`);
        if (!response.ok) throw new Error("Failed to reach Python backend");

        const data = await response.json();
        setUserName(data.full_name || "New Legend");

        // Map flat logs from SQLite response
        if (data.weight_logs && Array.isArray(data.weight_logs)) {
          const mappedLogs = data.weight_logs
            .filter((log: any) => log.weight_kg && log.timestamp) // Safety filter
            .map((log: any) => {
              const logDate = new Date(log.timestamp);
              return {
                originalTimestamp: log.timestamp, // Keep original for precise sorting
                date: log.timestamp.split('T')[0],
                formattedDate: logDate.toLocaleDateString("en-US", { day: 'numeric', month: 'short' }),
                dayName: logDate.toLocaleDateString("en-US", { weekday: 'short' }),
                weight: parseFloat(log.weight_kg).toFixed(1),
              };
            });

          // Sort by the raw timestamp string
          mappedLogs.sort((a: any, b: any) => a.originalTimestamp.localeCompare(b.originalTimestamp));
          
          setSqliteWeightLogs(mappedLogs);
        }
        
      } catch (err) {
        console.error("[Weight Audit] Fetch Error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [email]);

  // 2. Filter data based on Range Tabs
  const displayData = useMemo(() => {
    let filtered = [...sqliteWeightLogs];

    if (rangeTab === "weekly") return filtered.slice(-7);
    if (rangeTab === "monthly") return filtered.slice(-30);
    return filtered; // Yearly/All
  }, [rangeTab, sqliteWeightLogs]);

  // Scaling logic for Recharts
  const chartDomain = useMemo(() => {
    if (displayData.length === 0) return [0, 100];
    const weights = displayData.map(d => parseFloat(d.weight));
    const min = Math.min(...weights);
    const max = Math.max(...weights);
    return [Math.floor(min - 2), Math.ceil(max + 2)];
  }, [displayData]);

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
    { label: "Details", path: "/details", icon: <DetailsIcon /> },
    { label: "Steps", path: "/steps", icon: <StepsIcon /> },
    { label: "Macro", path: "/macro", icon: <NutritionIcon /> },
    { label: "Energy", path: "/energy", icon: <EnergyIcon /> },
    { label: "Weight", path: "/weight", icon: <WeightIcon /> },
    { label: "Circumference", path: "/circumference", icon: <CircumferenceIcon /> },
    { label: "Workout", path: "/program", icon: <WorkoutIcon /> },
    // { label: "Sleep", path: "/sleep", icon: <SleepIcon /> },
    // { label: "Mood", path: "/mood", icon: <MoodIcon /> },
    
  ];

  const CloseIcon = () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" /></svg>;

  if (loading) return <div className="p-10 text-white bg-[#07172C] min-h-screen text-center flex items-center justify-center">Reading SQLite Weight Logs...</div>;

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
                    <h1 className="text-xl font-bold">Weight Tracking</h1>
                    <p className="text-xs text-gray-400">Analysis for {userName}</p>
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
                
                {/* Period Selection & View Toggle */}
                <div className="flex justify-between items-center">
                  <div className="flex bg-[#142437] p-1 rounded-lg border border-[#22364F]">
                    <button onClick={() => setViewMode("graphs")} className={`px-6 py-2 rounded text-sm transition-all ${viewMode === "graphs" ? "bg-[#DD3333] text-white" : "text-gray-400 hover:text-white"}`}>Graphs</button>
                    <button onClick={() => setViewMode("tabular")} className={`px-6 py-2 rounded text-sm transition-all ${viewMode === "tabular" ? "bg-[#DD3333] text-white" : "text-gray-400 hover:text-white"}`}>Tabular</button>
                  </div>
                  
                  <div className="flex bg-[#0E1F34] rounded-lg p-1 border border-[#22364F]">
                      {["weekly", "monthly", "yearly"].map(t => (
                        <button key={t} onClick={() => setRangeTab(t as any)} className={`px-4 py-1 text-xs rounded transition-all ${rangeTab === t ? 'bg-[#DD3333] text-white' : 'text-gray-500 hover:text-gray-300'}`}>
                          {t.toUpperCase()}
                        </button>
                      ))}
                  </div>
                </div>

                {/* Visualization Card */}
                <div className="bg-[#142437] border border-[#22364F] rounded-2xl p-6 shadow-2xl">
                  <div className="flex justify-between items-center mb-8">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        <span className="w-2 h-6 bg-blue-500 rounded-full"></span>
                        Weight Trend (kg)
                    </h2>
                    <div className="text-xs bg-green-500/20 text-green-400 px-2 py-1 rounded border border-green-500/30">SQLite Sync: Active</div>
                  </div>

                  {viewMode === "graphs" ? (
                    <div className="h-[400px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={displayData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#22364F" vertical={false} />
                          <XAxis dataKey="formattedDate" stroke="#9CA3AF" fontSize={12} tickMargin={10} axisLine={false} tickLine={false} />
                          <YAxis stroke="#9CA3AF" fontSize={12} domain={chartDomain} axisLine={false} tickLine={false} />
                          <Tooltip 
                            contentStyle={{ backgroundColor: '#0B1F35', border: '1px solid #22364F', borderRadius: '8px', color: '#fff' }} 
                            itemStyle={{ color: '#fff' }}
                            labelStyle={{ color: '#9CA3AF', marginBottom: '0.5rem' }}
                          />
                          <Line 
                            type="monotone" 
                            dataKey="weight" 
                            stroke="#3B82F6" 
                            strokeWidth={4} 
                            dot={{ r: 4, fill: '#07172C', stroke: '#3B82F6', strokeWidth: 2 }} 
                            activeDot={{ r: 6, fill: '#3B82F6' }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-[#22364F]">
                      <table className="w-full text-left">
                        <thead className="bg-[#07172C] text-gray-500 uppercase text-[10px] font-bold tracking-widest border-b border-[#22364F]">
                          <tr>
                            <th className="py-4 pl-6">Date</th>
                            <th className="py-4">Weight</th>
                            <th className="py-4 text-right pr-6">Status</th>
                          </tr>
                        </thead>
                        <tbody className="text-sm bg-[#0B1F35]/50">
                          {displayData.slice().reverse().map((item, i) => (
                            <tr key={i} className="border-b border-[#22364F] hover:bg-white/[0.02] transition-colors">
                              <td className="py-4 pl-6 text-gray-300">{item.formattedDate}</td>
                              <td className="py-4 font-bold text-white text-lg">{item.weight} <span className="text-xs text-gray-500 font-normal">kg</span></td>
                              <td className="py-4 text-right pr-6"><span className="text-green-400 bg-green-400/10 px-2 py-1 rounded text-xs font-medium">✓ Logged</span></td>
                            </tr>
                          ))}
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
            <button key={i} onClick={() => { router.push(item.label === "Dashboard" ? "/" : `/${params.email}${item.path}`); setShowNav(false); }} className={`flex items-center w-full py-4 px-6 text-white/80 hover:bg-[#1e3252]/50 hover:text-white transition-colors ${item.label === "Weight" ? "bg-[#1e3252] text-white" : ""}`}>
              <span className="mr-3">{item.icon}</span>
              <span className="text-lg">{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
      
      {/* Backdrop */}
      {showNav && <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40" onClick={() => setShowNav(false)} />}
    </div>
  );
}
const DashboardIcon = () => <span className="text-xl">🏠</span>;
const OverviewIcon = () => <span className="text-xl">📊</span>;
const EnergyIcon = () => <span className="text-xl">⚡</span>;
const NutritionIcon = () => <span className="text-xl">🥗</span>;
const TrackerIcon = () => <span className="text-xl">📋</span>;
const WorkoutIcon = () => <span className="text-xl">🏋️</span>;