"use client";

import { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation"; // Added useRouter

// ✅ Verify this matches your running backend IP
const API_BASE_URL = "http://192.168.0.101:8000";

export default function StepsScreen() {
  const params = useParams();
  const router = useRouter(); // Hook for navigation
  const email = decodeURIComponent(params.email as string);

  const [viewMode, setViewMode] = useState<"graphs" | "tabular">("graphs");
  const [rangeTab, setRangeTab] = useState("weekly");
  const [isLoading, setIsLoading] = useState(true);
  const [userName, setUserName] = useState("User");
  const [allStepLogs, setAllStepLogs] = useState<any[]>([]);

  // Layout State
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showNav, setShowNav] = useState(false); // Menu hidden by default

  useEffect(() => {
    let isMounted = true; 

    const fetchStepData = async () => {
      try {
        setIsLoading(true);
        // Use the decoded email from params directly
        const response = await fetch(`${API_BASE_URL}/intake/${email}`);
        
        if (!response.ok) throw new Error("Step data not found in SQLite.");
        
        const data = await response.json();

        if (isMounted) {
          setUserName(data.full_name || "User");

          // TRANSLATION LAYER: Map SQLite step_logs table to UI
          if (data.step_logs) {
            const mappedLogs = data.step_logs.map((log: any) => ({
              steps: log.steps || 0,
              date: log.timestamp, // Matches your 'timestamp' column
              highlight: (log.steps || 0) > 9000
            }));
            // Sort by date ascending for the graph
            mappedLogs.sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());
            setAllStepLogs(mappedLogs);
          }
        }
      } catch (err) {
        console.error("[API Audit] Steps Sync Error:", err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchStepData();
    return () => { isMounted = false; };
  }, [email]);

  const currentStepsData = useMemo(() => {
    let baseData = [...allStepLogs];
    
    // Slice data based on selected tab
    if (rangeTab === "weekly") baseData = baseData.slice(-7);
    else if (rangeTab === "monthly") baseData = baseData.slice(-30);

    return baseData;
  }, [allStepLogs, rangeTab]);

  const formatDateForDisplay = (dateStr: string) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    return `${date.getDate()} ${date.toLocaleDateString("en-US", { month: "short" })}`;
  };

  const { minSteps, maxSteps } = useMemo(() => {
    if (currentStepsData.length === 0) return { minSteps: 0, maxSteps: 10000 };
    const steps = currentStepsData.map((d) => d.steps);
    const min = Math.min(...steps);
    const max = Math.max(...steps);
    // Add buffer for visual breathing room
    const buffer = (max - min) * 0.1 || 1000;
    return { minSteps: Math.max(0, min - buffer), maxSteps: max + buffer };
  }, [currentStepsData]);

  const getTableData = useMemo(() => {
    // Reverse for table view (newest first)
    return [...currentStepsData].reverse().map((item, index, array) => {
      // Note: array is reversed, so 'next' item is actually the previous day
      const nextItem = array[index + 1]; 
      const diff = nextItem ? item.steps - nextItem.steps : 0;
      return {
        date: formatDateForDisplay(item.date),
        steps: item.steps,
        change: diff >= 0 ? `+${diff}` : `${diff}`
      };
    });
  }, [currentStepsData]);

  // --- HELPER FUNCTIONS FOR LAYOUT ---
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

  // ✅ CONSISTENT MENU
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

  if (isLoading) return <div className="min-h-screen bg-[#07172C] flex items-center justify-center text-white">Syncing Steps...</div>;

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
                    <h1 className="text-xl font-bold">Steps Progress</h1>
                    <p className="text-xs text-gray-400">Tracking for {userName}</p>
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
            <div className="max-w-7xl mx-auto space-y-8">
                
                {/* Header Controls (Graph/Table Toggle) */}
                <div className="flex justify-between items-end mt-4">
                    <div className="sm:hidden">
                        <h1 className="text-2xl font-bold text-white">Steps</h1>
                    </div>
                    
                    <div className="flex bg-[#142437] rounded-lg p-1 border border-[#22364F] ml-auto">
                        <button 
                            onClick={() => setViewMode("graphs")}
                            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${viewMode === "graphs" ? "bg-[#DD3333] text-white shadow-lg" : "text-gray-400 hover:text-white"}`}
                        >
                            Graphs
                        </button>
                        <button 
                            onClick={() => setViewMode("tabular")}
                            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${viewMode === "tabular" ? "bg-[#DD3333] text-white shadow-lg" : "text-gray-400 hover:text-white"}`}
                        >
                            Tabular
                        </button>
                    </div>
                </div>

                {/* Main Card */}
                <div className="bg-[#142437] border border-[#22364F] rounded-2xl p-6 lg:p-8 shadow-2xl">
                    <div className="flex justify-between items-center mb-8">
                        <h3 className="text-lg lg:text-xl font-semibold text-gray-200">Historical Data</h3>
                        <div className="flex gap-1 bg-[#07172C] p-1 rounded-xl border border-[#22364F]">
                            {["weekly", "monthly"].map((tab) => (
                                <button
                                key={tab}
                                onClick={() => setRangeTab(tab)}
                                className={`px-4 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${rangeTab === tab ? "bg-white text-[#07172C]" : "text-gray-500 hover:text-gray-300"}`}
                                >
                                {tab}
                                </button>
                            ))}
                        </div>
                    </div>

                    {viewMode === "graphs" ? (
                        <div className="relative h-[400px] mt-4 flex bg-[#0E1F34]/50 rounded-xl p-4 border border-[#22364F]/50">
                        
                        {/* Y-AXIS RULER */}
                        <div className="flex flex-col justify-between pb-8 pr-4 text-right text-[10px] text-gray-500 font-mono w-12 lg:w-16 border-r border-gray-700/30">
                            <span>{Math.round(maxSteps).toLocaleString()}</span>
                            <span>{Math.round((maxSteps + minSteps) * 0.75).toLocaleString()}</span>
                            <span>{Math.round((maxSteps + minSteps) * 0.5).toLocaleString()}</span>
                            <span>{Math.round((maxSteps + minSteps) * 0.25).toLocaleString()}</span>
                            <span>{Math.round(minSteps).toLocaleString()}</span>
                        </div>

                        {/* CHART AREA */}
                        <div className="relative flex-1 flex items-end gap-2 lg:gap-3 pb-8 px-2 lg:px-4">
                            {/* Horizontal Grid Lines */}
                            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-8 px-2 lg:px-4">
                                {[...Array(5)].map((_, i) => (
                                    <div key={i} className="w-full border-t border-gray-700/10"></div>
                                ))}
                            </div>

                            {currentStepsData.length > 0 ? (
                            currentStepsData.map((item, index) => (
                                <div key={index} className="flex-1 flex flex-col items-center group relative z-10 h-full justify-end">
                                {/* Tooltip */}
                                <div className="absolute bottom-[calc(100%+10px)] bg-white text-[#07172C] px-2 py-1 rounded text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-all duration-200 shadow-xl whitespace-nowrap z-20 pointer-events-none transform translate-y-2 group-hover:translate-y-0">
                                    {item.steps.toLocaleString()} steps
                                </div>

                                {/* Bar */}
                                <div
                                    className={`w-full max-w-[20px] lg:max-w-[40px] rounded-t-sm transition-all duration-500 group-hover:opacity-80 ${
                                    item.highlight ? "bg-[#DD3333]" : "bg-gray-600"
                                    }`}
                                    style={{
                                    height: `${((item.steps - minSteps) / (maxSteps - minSteps || 1)) * 100}%`,
                                    minHeight: "4px"
                                    }}
                                ></div>

                                {/* X-Axis Date */}
                                <div className="absolute -bottom-8 lg:-bottom-6 whitespace-nowrap">
                                    <p className="text-[9px] lg:text-[10px] text-gray-500 font-medium rotate-45 lg:rotate-0 origin-left lg:origin-center">
                                    {formatDateForDisplay(item.date)}
                                    </p>
                                </div>
                                </div>
                            ))
                            ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-500 italic text-sm">
                                No movement data recorded yet.
                            </div>
                            )}
                        </div>
                        </div>
                    ) : (
                        <div className="overflow-hidden rounded-xl border border-[#22364F]">
                        <table className="w-full text-left">
                            <thead className="bg-[#07172C] text-gray-400 text-[10px] uppercase tracking-widest">
                            <tr>
                                <th className="px-6 py-4">Date</th>
                                <th className="px-6 py-4">Total Steps</th>
                                <th className="px-6 py-4">Daily Change</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-[#22364F] text-sm">
                            {getTableData.map((row, i) => (
                                <tr key={i} className="hover:bg-[#FFFFFF05] transition-colors">
                                <td className="px-6 py-4 font-medium text-gray-300">{row.date}</td>
                                <td className="px-6 py-4 text-blue-400 font-bold">{row.steps.toLocaleString()}</td>
                                <td className={`px-6 py-4 font-bold ${row.change.startsWith('+') ? "text-green-400" : "text-red-400"}`}>
                                    {row.change}
                                </td>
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

      {/* ✅ SLIDE-OUT MENU (Overlay) */}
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
            <button key={i} onClick={() => { router.push(item.label === "Dashboard" ? "/" : `/${params.email}${item.path}`); setShowNav(false); }} className={`flex items-center w-full py-4 px-6 text-white/80 hover:bg-[#1e3252]/50 hover:text-white transition-colors ${item.label === "Steps" ? "bg-[#1e3252] text-white" : ""}`}>
              <span className="mr-3">{item.icon}</span>
              <span className="text-lg">{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
      
      {/* Backdrop */}
      {showNav && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40" onClick={() => setShowNav(false)} />
      )}

    </div>
  );
}

// --- ICONS ---
const CloseIcon = () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" /></svg>;
const DashboardIcon = () => <span className="text-xl">🏠</span>;
const OverviewIcon = () => <span className="text-xl">📊</span>;
const DetailsIcon = () => <span className="text-xl">📝</span>;
const StepsIcon = () => <span className="text-xl">👣</span>;
const NutritionIcon = () => <span className="text-xl">🥗</span>;
const WeightIcon = () => <span className="text-xl">⚖️</span>;
const CircumferenceIcon = () => <span className="text-xl">📏</span>;
const SleepIcon = () => <span className="text-xl">😴</span>;
const MoodIcon = () => <span className="text-xl">😊</span>;
const WorkoutIcon = () => <span className="text-xl">🏋️</span>;
const EnergyIcon = () => <span className="text-xl">⚡</span>;