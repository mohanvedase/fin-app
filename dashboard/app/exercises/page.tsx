"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import API_BASE_URL from "@/config"; // ← change IP in config.ts only

const MUSCLE_GROUPS = [
  "Chest", "Lateral Delts", "Upper Traps", "Lower Traps", "Lats (Horizontal)", "Lats (Vertical)",
  "Biceps", "Triceps", "Quads", "Hamstrings", "Calfs", "Glutes", "Glutes (Abduction)", "Hips",
];

interface Exercise {
  name: string;
  link: string;
  muscle: string;
  isOwnVideo?: boolean;
}

export default function ExercisesPage() {
  const router = useRouter();

  const [showNav, setShowNav] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());

  const [muscle, setMuscle] = useState<string>("Chest");
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [videoSource, setVideoSource] = useState<"My Video" | "External">("External");

  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [isInputFocused, setIsInputFocused] = useState(false);

  const menuItems = [
    { label: "Dashboard", path: "/", icon: <DashboardIcon /> },
    { label: "Exercises", path: "/exercises", icon: <DumbbellIcon /> },
    { label: "Slack", path: "/slack", icon: "💬" },
    { label: "Slack DMs", path: "/slack/dms", icon: <SlackDMIcon /> },
  ];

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
        isSelected: date.toDateString() === new Date().toDateString(),
      });
    }
    return dates;
  };

  async function fetchExerciseLinks() {
    try {
      setIsLoading(true);
      const res = await fetch(`${API_BASE_URL}/exercises`);
      if (!res.ok) throw new Error("Failed to reach Backend");
      const data = await res.json();
      const formattedData = data.map((ex: any) => ({
        name: ex.name,
        muscle: ex.category,
        link: ex.video_url || "",
        isOwnVideo: ex.video_source === "My Video",
      }));
      setAllExercises(formattedData);
    } catch (error) {
      console.error("Fetch error:", error);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => { fetchExerciseLinks(); }, []);

  const suggestions = useMemo(() => {
    if (!name.trim()) return [];
    return allExercises.filter(
      (ex) => ex.muscle === muscle && ex.name.toLowerCase().includes(name.toLowerCase())
    );
  }, [name, muscle, allExercises]);

  const handleSelectSuggestion = (ex: Exercise) => {
    setName(ex.name);
    setLink(ex.link);
    setVideoSource(ex.isOwnVideo ? "My Video" : "External");
    setIsInputFocused(false);
    setStatus(`Loaded existing: ${ex.name}`);
    setTimeout(() => setStatus(null), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setStatus("Name required"); return; }
    const isDuplicate = allExercises.some(
      (ex) => ex.name.toLowerCase() === name.trim().toLowerCase()
    );
    try {
      setIsSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/exercises`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          category: muscle,
          video_url: link.trim(),
          video_source: videoSource,
        }),
      });
      if (!res.ok) throw new Error("Save failed");
      await fetchExerciseLinks();
      setName(""); setLink("");
      setStatus(isDuplicate ? "Updated!" : "Added!");
      setTimeout(() => setStatus(null), 3000);
    } catch (error: any) {
      setStatus(`Error: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteExercise = async (exerciseName: string) => {
    if (!confirm(`Delete ${exerciseName}?`)) return;
    try {
      const res = await fetch(
        `${API_BASE_URL}/exercises/${encodeURIComponent(exerciseName)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Delete failed");
      await fetchExerciseLinks();
    } catch (error: any) {
      setStatus(`Error: ${error.message}`);
    }
  };

  const groupedExercises = allExercises.reduce((groups, exercise) => {
    const muscleName = exercise.muscle || "Other";
    if (!groups[muscleName]) groups[muscleName] = [];
    groups[muscleName].push(exercise);
    return groups;
  }, {} as Record<string, Exercise[]>);

  Object.keys(groupedExercises).forEach((group) => {
    groupedExercises[group].reverse();
  });

  const currentList = groupedExercises[muscle] || [];

  const getMuscleColor = (m: string) => {
    switch (m) {
      case "Chest": return "bg-blue-500/10 text-blue-400 border-blue-500/20";
      case "Lateral Delts": return "bg-purple-500/10 text-purple-400 border-purple-500/20";
      case "Upper Traps": return "bg-red-500/10 text-red-400 border-red-500/20";
      case "Biceps": return "bg-green-500/10 text-green-400 border-green-500/20";
      case "Triceps": return "bg-yellow-500/10 text-yellow-400 border-yellow-500/20";
      case "Quads": return "bg-orange-500/10 text-orange-400 border-orange-500/20";
      case "Hamstrings": return "bg-pink-500/10 text-pink-400 border-pink-500/20";
      default: return "bg-gray-500/10 text-gray-400 border-gray-500/20";
    }
  };

  return (
    <div className={`min-h-screen ${isDarkMode ? "bg-[#0B1F35]" : "bg-gray-50"} font-sans transition-colors duration-300`}>

      {/* Side Nav — identical to home page */}
      <div className={`fixed inset-y-0 left-0 transform ${showNav ? "translate-x-0" : "-translate-x-full"} ${isDarkMode ? "bg-[#0B1F35] text-white" : "bg-white text-gray-900"} w-[240px] z-50 transition-transform duration-300 border-r ${isDarkMode ? "border-gray-700" : "border-gray-200"} shadow-2xl`}>
        <div className="p-6 flex justify-between items-center">
          <h1 className="text-xl font-bold tracking-wider text-[#3B82F6]">CYMRON</h1>
          <button onClick={() => setShowNav(false)} className="hover:opacity-70"><CloseIcon /></button>
        </div>
        <nav className="mt-4">
          <ul>
            {menuItems.map((item, i) => (
              <li key={i} className={`border-b ${isDarkMode ? "border-gray-700/50" : "border-gray-100"}`}>
                <button
                  onClick={() => { router.push(item.path); setShowNav(false); }}
                  className={`flex items-center w-full py-6 px-8 transition-colors ${isDarkMode ? "hover:bg-white/5" : "hover:bg-gray-50"}`}
                >
                  <span className={`mr-4 ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>{item.icon}</span>
                  <span className={`text-lg font-medium ${isDarkMode ? "text-white" : "text-gray-900"}`}>{item.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {showNav && <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowNav(false)} />}

      <main className="transition-all duration-300 w-full">

        {/* ── Header — matches home page exactly, no search bar ── */}
        <div className={`px-4 md:px-6 pt-4 pb-3 ${isDarkMode ? "bg-[#0B1F35] text-white" : "bg-white text-gray-900"}`}>
          <div className="flex flex-col lg:flex-row lg:items-center gap-4 border-b border-gray-700/50 pb-4 relative">

            {/* Left: menu + toggle + title + avatar */}
            <div className="flex items-center justify-between w-full lg:w-auto">
              <div className="flex items-center">
                <button onClick={() => setShowNav(true)} className="mr-4 p-2 hover:bg-white/10 rounded-lg">
                  <MenuIcon />
                </button>
                <div className={`flex items-center border ${isDarkMode ? "border-white/10 bg-[#0F1D3C]" : "border-gray-300 bg-gray-200"} rounded-full px-1`}>
                  <button onClick={() => setIsDarkMode(true)} className={`p-1 rounded-full ${isDarkMode ? "bg-white text-gray-900" : "text-gray-500"}`}><MoonIcon /></button>
                  <button onClick={() => setIsDarkMode(false)} className={`p-1 rounded-full ${!isDarkMode ? "bg-white text-gray-900" : "text-white/50"}`}><SunIcon /></button>
                </div>
                <div className="ml-4">
                  <p className="text-lg lg:text-xl font-bold tracking-wider uppercase">Exercise Library</p>
                  <p className="text-[10px] opacity-50 tracking-widest uppercase">Manage Database</p>
                </div>
              </div>
              <div className="h-10 w-10 lg:h-12 lg:w-12 rounded-full bg-gray-600 overflow-hidden relative lg:ml-6">
                <Image src="/cymron.png" alt="Profile" fill style={{ objectFit: "cover" }} />
              </div>
            </div>

            {/* Centre: date strip — mx-auto keeps it centred */}
            <div className="absolute left-1/2 -translate-x-1/2 mt-4 lg:mt-0">
              <div className="flex space-x-1">
                {generateDateStrip().map((item, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col items-center justify-center w-[30px] h-[58px] rounded-full ${
                      item.isSelected
                        ? isDarkMode ? "bg-gray-700" : "bg-gray-200"
                        : isDarkMode ? "border border-gray-600" : "border border-gray-300"
                    }`}
                  >
                    <span className={`text-[10px] opacity-70 ${isDarkMode ? "text-white" : "text-gray-600"}`}>{item.day}</span>
                    <div className={`w-6 h-6 flex items-center justify-center mt-1 ${item.isSelected ? "bg-[#DD3333] rounded-full text-white" : ""}`}>
                      <span className={`text-xs font-bold ${isDarkMode || item.isSelected ? "text-white" : "text-gray-800"}`}>{item.date}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
        {/* ── End Header ── */}

        <div className="max-w-6xl mx-auto px-4 py-6 pb-20">

          {/* Add / Update form */}
          <form
            onSubmit={handleSubmit}
            className={`p-6 rounded-2xl shadow-xl mb-10 relative z-20 ${isDarkMode ? "bg-[#142437] border border-white/10" : "bg-white border border-gray-200"}`}
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">

              {/* Muscle Group */}
              <div className="md:col-span-1">
                <label className={`block text-[10px] font-bold uppercase mb-1 tracking-widest opacity-60 ${isDarkMode ? "text-white" : "text-gray-600"}`}>
                  Muscle Group
                </label>
                <div className="relative">
                  <select
                    value={muscle}
                    onChange={(e) => { setMuscle(e.target.value); setName(""); }}
                    className={`w-full border rounded-lg px-3 py-2 text-sm appearance-none outline-none focus:border-[#DD3333] cursor-pointer ${isDarkMode ? "bg-[#0B1F35] border-white/10 text-white" : "bg-gray-50 border-gray-300 text-gray-900"}`}
                  >
                    {MUSCLE_GROUPS.map((m) => (<option key={m} value={m}>{m}</option>))}
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-50 text-[10px]">▼</div>
                </div>
              </div>

              {/* Source */}
              <div className="md:col-span-1">
                <label className={`block text-[10px] font-bold uppercase mb-1 tracking-widest opacity-60 ${isDarkMode ? "text-white" : "text-gray-600"}`}>
                  Source
                </label>
                <div className="relative">
                  <select
                    value={videoSource}
                    onChange={(e) => setVideoSource(e.target.value as "My Video" | "External")}
                    className={`w-full border rounded-lg px-3 py-2 text-sm appearance-none outline-none focus:border-[#DD3333] cursor-pointer ${isDarkMode ? "bg-[#0B1F35] border-white/10 text-white" : "bg-gray-50 border-gray-300 text-gray-900"}`}
                  >
                    <option value="External">External Link</option>
                    <option value="My Video">My Video</option>
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-50 text-[10px]">▼</div>
                </div>
              </div>

              {/* Exercise Name with autocomplete */}
              <div className="md:col-span-1 relative">
                <label className={`block text-[10px] font-bold uppercase mb-1 tracking-widest opacity-60 ${isDarkMode ? "text-white" : "text-gray-600"}`}>
                  Exercise Name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onFocus={() => setIsInputFocused(true)}
                  onBlur={() => setTimeout(() => setIsInputFocused(false), 200)}
                  className={`w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-[#DD3333] ${isDarkMode ? "bg-[#0B1F35] border-white/10 text-white" : "bg-gray-50 border-gray-300 text-gray-900"}`}
                  placeholder={`Search ${muscle}...`}
                  autoComplete="off"
                />
                {isInputFocused && suggestions.length > 0 && (
                  <div className={`absolute top-full left-0 right-0 mt-1 border rounded-lg shadow-xl z-50 max-h-48 overflow-y-auto ${isDarkMode ? "bg-[#0F2942] border-white/20" : "bg-white border-gray-200"}`}>
                    {suggestions.map((ex, idx) => (
                      <div
                        key={idx}
                        onClick={() => handleSelectSuggestion(ex)}
                        className="px-3 py-2 hover:bg-[#DD3333] cursor-pointer flex justify-between items-center group border-b last:border-0 border-white/5"
                      >
                        <span className={`text-xs ${isDarkMode ? "text-white" : "text-gray-800"} group-hover:text-white`}>{ex.name}</span>
                        <span className="text-[9px] opacity-50 group-hover:text-white">Exists</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Video URL */}
              <div className="md:col-span-1">
                <label className={`block text-[10px] font-bold uppercase mb-1 tracking-widest opacity-60 ${isDarkMode ? "text-white" : "text-gray-600"}`}>
                  Video URL
                </label>
                <input
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  className={`w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-[#DD3333] ${isDarkMode ? "bg-[#0B1F35] border-white/10 text-white" : "bg-gray-50 border-gray-300 text-gray-900"}`}
                  placeholder="Paste link..."
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-4 bg-[#DD3333] py-2.5 rounded-lg font-bold text-xs uppercase tracking-[0.2em] hover:bg-[#c02020] transition-all text-white border border-[#FF4444]/20"
            >
              {isSubmitting ? "Saving..." : "Save / Update Library"}
            </button>

            {status && (
              <p className={`text-center text-xs mt-2 ${status.includes("Error") ? "text-red-400" : "text-green-400"}`}>
                {status}
              </p>
            )}
          </form>

          {/* Exercise list for selected muscle */}
          <div className="space-y-8">
            <div key={muscle}>
              <h3 className={`text-xs font-bold uppercase tracking-[0.2em] mb-3 border-b pb-2 flex justify-between ${isDarkMode ? "text-white/50 border-white/10" : "text-gray-400 border-gray-200"}`}>
                <span>{muscle}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${isDarkMode ? "bg-white/10 text-white/40" : "bg-gray-100 text-gray-500"}`}>
                  {currentList.length} exercises
                </span>
              </h3>

              {currentList.length === 0 ? (
                <div className={`text-center py-12 italic text-sm ${isDarkMode ? "text-white/20" : "text-gray-400"}`}>
                  No exercises found for {muscle}. Add one above!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {currentList.map((ex) => (
                    <div
                      key={ex.name}
                      className={`p-3 rounded-xl border hover:shadow-lg transition-all group min-h-[90px] flex flex-col justify-between ${
                        isDarkMode
                          ? "bg-gray-700/50 border-white/10 hover:border-white/25"
                          : "bg-white border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex gap-1 flex-wrap">
                          <span className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded border ${getMuscleColor(ex.muscle)}`}>
                            {ex.muscle}
                          </span>
                          <span className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                            ex.isOwnVideo
                              ? isDarkMode ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" : "bg-yellow-100 text-yellow-700 border-yellow-200"
                              : isDarkMode ? "bg-white/10 text-white/40 border-white/10" : "bg-gray-100 text-gray-500 border-gray-200"
                          }`}>
                            {ex.isOwnVideo ? "My Video" : "External"}
                          </span>
                        </div>
                        <button
                          onClick={() => deleteExercise(ex.name)}
                          className={`hover:text-red-500 transition-colors ${isDarkMode ? "text-white/10" : "text-gray-300"}`}
                        >
                          <svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>

                      <div>
                        <h4 className={`font-semibold text-xs leading-tight tracking-wide ${isDarkMode ? "text-[#CFE0FF]" : "text-gray-900"}`}>
                          {ex.name}
                        </h4>
                        <div className="flex justify-end mt-2">
                          {ex.link && (
                            <a
                              href={ex.link}
                              target="_blank"
                              className="text-[9px] text-[#DD3333] hover:underline font-bold flex items-center tracking-widest uppercase"
                            >
                              Watch
                              <svg className="w-2.5 h-2.5 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                              </svg>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}

// ── Icons (identical to home page) ──────────────────────────────────────────
const DashboardIcon = () => (
  <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
  </svg>
);
const DumbbellIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M6.5 7h11M6 17h12M6 4v16M18 4v16M4 7h2v10H4zM18 7h2v10h-2z" />
  </svg>
);
const MenuIcon = () => (
  <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);
const CloseIcon = () => (
  <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
    <path d="M6 18L18 6M6 6l12 12" />
  </svg>
);
const MoonIcon = () => (
  <svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20">
    <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
  </svg>
);
const SunIcon = () => (
  <svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20">
    <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
  </svg>
);
function SlackDMIcon() {
  return (
    <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v3l-4-3H9a2 2 0 01-2-2v-1" />
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M3 4h11a2 2 0 012 2v6a2 2 0 01-2 2H9l-4 3V6a2 2 0 012-2z" />
    </svg>
  );
}