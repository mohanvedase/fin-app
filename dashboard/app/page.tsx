"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import API_BASE_URL from "@/config"; // ← change IP in config.ts only

interface IntakeForm {
  id: string;
  fullName: string;
  email: string;
  profile?: string;
  timestamp: string;
  active?: boolean;
  age?: number;
}

const formatDMY = (dateStr: string): string => {
  if (!dateStr) return "N/A";
  const date = new Date(dateStr);
  const day = date.getDate();
  const month = date.toLocaleDateString("en-US", { month: "short" });
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
};

export default function Home() {
  const router = useRouter();
  const [intakeForms, setIntakeForms] = useState<IntakeForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<"name" | "date" | "active">("date");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [showNav, setShowNav] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [isDarkMode, setIsDarkMode] = useState(true);

  const fetchClients = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/users`);
      if (!res.ok) throw new Error(`Server responded with ${res.status}`);
      const data = await res.json();
      const mapped = data.map((item: any) => ({
        id: item.user_id,
        fullName: item.full_name || "Unknown User",
        email: item.email,
        profile: "/User.png", 
        timestamp: item.created_at || new Date().toISOString(),
        active: item.status === "Completed", 
        age: 0 
      }));
      setIntakeForms(mapped);
    } catch (err) {
      console.error("Backend Error:", err);
      setIntakeForms([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchClients(); }, []);

  const menuItems = [
    { label: "Dashboard", path: "/", icon: <DashboardIcon /> },
    { label: "Exercises", path: "/exercises", icon: <DumbbellIcon /> },
    { label:"Slack ", path: "/slack", icon: "💬" },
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
        isSelected: date.toDateString() === selectedDate.toDateString(),
      });
    }
    return dates;
  };

  const sortedIntakeForms = [...intakeForms].sort((a, b) => {
    if (sortBy === "name") return a.fullName.localeCompare(b.fullName);
    if (sortBy === "date") return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    if (sortBy === "active") return (b.active ? 1 : 0) - (a.active ? 1 : 0);
    return 0;
  });

  const visibleForms = sortedIntakeForms.filter(f => {
    const q = searchQuery.trim().toLowerCase();
    return !q || f.fullName.toLowerCase().includes(q) || f.email.toLowerCase().includes(q);
  });

  if (loading) return (
    <div className={`min-h-screen flex items-center justify-center ${isDarkMode ? "bg-[#0B1F35] text-white" : "bg-gray-50 text-gray-900"}`}>
      <p>Loading...</p>
    </div>
  );

  return (
    <div className={`min-h-screen ${isDarkMode ? "bg-[#0B1F35]" : "bg-gray-50"}`}>
      
      <div className={`fixed inset-y-0 left-0 transform ${showNav ? "translate-x-0" : "-translate-x-full"} ${isDarkMode ? "bg-[#0B1F35] text-white" : "bg-white text-gray-900"} w-[240px] z-50 transition-transform duration-300 border-r ${isDarkMode ? "border-gray-700" : "border-gray-200"} shadow-2xl`}>
        <div className="p-6 flex justify-between items-center">
          <h1 className="text-xl font-bold tracking-wider text-[#3B82F6]">CYMRON</h1>
          <button onClick={() => setShowNav(false)} className="hover:opacity-70"><CloseIcon /></button>
        </div>
        <nav className="mt-4">
          <ul>
            {menuItems.map((item, i) => (
              <li key={i} className={`border-b ${isDarkMode ? "border-gray-700/50" : "border-gray-100"}`}>
                <button onClick={() => { router.push(item.path); setShowNav(false); }} className={`flex items-center w-full py-6 px-8 transition-colors ${isDarkMode ? "hover:bg-white/5" : "hover:bg-gray-50"}`}>
                  <span className={`mr-4 ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>{item.icon}</span>
                  <span className="text-lg font-medium">{item.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {showNav && <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowNav(false)} />}

      <main className="transition-all duration-300 w-full">
        
        <div className={`px-4 md:px-6 pt-4 pb-3 ${isDarkMode ? "bg-[#0B1F35] text-white" : "bg-white text-gray-900"}`}>
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-gray-700/50 pb-4 relative">
            <div className="flex items-center justify-between w-full lg:w-auto">
              <div className="flex items-center">
                <button onClick={() => setShowNav(true)} className="mr-4 p-2 hover:bg-white/10 rounded-lg"><MenuIcon /></button>
                <div className={`flex items-center border ${isDarkMode ? "border-white/10 bg-[#0F1D3C]" : "border-gray-300 bg-gray-200"} rounded-full px-1`}>
                   <button onClick={() => setIsDarkMode(true)} className={`p-1 rounded-full ${isDarkMode ? "bg-white text-gray-900" : "text-gray-500"}`}><MoonIcon /></button>
                   <button onClick={() => setIsDarkMode(false)} className={`p-1 rounded-full ${!isDarkMode ? "bg-white text-gray-900" : "text-white/50"}`}><SunIcon /></button>
                </div>
                <div className="ml-4">
                  <p className="text-lg lg:text-xl font-semibold">Hi, Admin</p>
                </div>
              </div>
               <div className="h-10 w-10 lg:h-12 lg:w-12 rounded-full bg-gray-600 overflow-hidden relative lg:ml-6">
                  <Image src="/cymron.png" alt="Profile" fill style={{ objectFit: "cover" }} />
               </div>
            </div>

            <div className="flex flex-col md:flex-row gap-4 items-center justify-center mt-4 lg:mt-0 w-full">
               <div className="flex space-x-1 mx-auto">
                 {generateDateStrip().map((item, idx) => (
                   <div key={idx} className={`flex flex-col items-center justify-center w-[30px] h-[58px] rounded-full ${item.isSelected ? "bg-gray-700" : "border border-gray-600"}`}>
                     <span className="text-[10px] opacity-70">{item.day}</span>
                     <div className={`w-6 h-6 flex items-center justify-center mt-1 ${item.isSelected ? "bg-[#DD3333] rounded-full text-white" : ""}`}>
                       <span className="text-xs font-bold">{item.date}</span>
                     </div>
                   </div>
                 ))}
               </div>
               <div className={`flex items-center w-full md:w-[300px] rounded-full px-3 py-2 ${isDarkMode ? "bg-white/10" : "bg-gray-200"}`}>
                  <SearchIcon />
                  <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search Clients..." className={`bg-transparent outline-none ml-2 w-full text-sm ${isDarkMode ? "text-white" : "text-black"}`} />
               </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
             <StatCard label="Total Clients" value={intakeForms.length} isDarkMode={isDarkMode} />
             <StatCard label="Completed" value={intakeForms.filter(f => f.active).length} isDarkMode={isDarkMode} />
             <StatCard label="In Progress" value={intakeForms.filter(f => !f.active).length} isDarkMode={isDarkMode} />
          </div>
        </div>

        <div className="px-4 md:px-6 py-6 pb-20">
           <div className="flex justify-between items-center mb-4">
              <h2 className={`text-lg font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>Recent Clients</h2>
              <button onClick={() => setShowSortDropdown(!showSortDropdown)} className={`flex items-center text-sm ${isDarkMode ? "text-white/80" : "text-gray-600"}`}>Sort By <ChevronDownIcon /></button>
           </div>

           {showSortDropdown && (
              <div className={`absolute right-6 mt-[-10px] w-40 z-10 rounded-xl shadow-xl border ${isDarkMode ? "bg-[#142437] border-gray-700 text-white" : "bg-white border-gray-200 text-gray-900"}`}>
                 {['name', 'date', 'active'].map(opt => (
                    <button key={opt} onClick={() => { setSortBy(opt as any); setShowSortDropdown(false); }} className="block w-full text-left px-4 py-2 text-sm hover:opacity-70 capitalize">{opt}</button>
                 ))}
              </div>
           )}

           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleForms.map((form) => (
                 <div key={form.id} onClick={() => router.push(`/${encodeURIComponent(form.email)}`)} className={`border rounded-3xl p-4 flex items-center cursor-pointer hover:shadow-lg transition-all ${isDarkMode ? "bg-gray-700/50 border-white/10" : "bg-white border-gray-200"}`}>
                    <div className="h-14 w-14 rounded-full bg-gray-600 mr-4 overflow-hidden relative">
                       <Image src={form.profile || "/User.png"} alt="User" fill style={{ objectFit: "cover" }} />
                    </div>
                    <div>
                       <h3 className={`font-semibold text-lg ${isDarkMode ? "text-[#CFE0FF]" : "text-gray-900"}`}>{form.fullName}</h3>
                       <p className={`text-xs ${isDarkMode ? "text-white/60" : "text-gray-500"}`}>Joined: {formatDMY(form.timestamp)}</p>
                       <span className={`text-[10px] px-2 py-0.5 rounded-full mt-1 inline-block ${form.active ? "bg-green-500/20 text-green-400" : "bg-yellow-500/20 text-yellow-400"}`}>
                          {form.active ? "Completed" : "In Progress"}
                       </span>
                    </div>
                 </div>
              ))}
              {visibleForms.length === 0 && (
                <div className="col-span-full text-center py-10 opacity-50"><p>No clients found.</p></div>
              )}
           </div>
        </div>
      </main>
    </div>
  );
}

const DashboardIcon = () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>;
const DumbbellIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6.5 7h11M6 17h12M6 4v16M18 4v16M4 7h2v10H4zM18 7h2v10h-2z"/></svg>;
const MenuIcon = () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" /></svg>;
const CloseIcon = () => <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" /></svg>;
const SearchIcon = () => <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>;
const MoonIcon = () => <svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" /></svg>;
const SunIcon = () => <svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" /></svg>;
const ChevronDownIcon = () => <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7" /></svg>;
function SlackDMIcon() {
  return (
    <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v3l-4-3H9a2 2 0 01-2-2v-1" />
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M3 4h11a2 2 0 012 2v6a2 2 0 01-2 2H9l-4 3V6a2 2 0 012-2z" />
    </svg>
  );
}const StatCard = ({ label, value, isDarkMode }: any) => (
  <div className={`border rounded-xl p-4 flex flex-col items-center justify-center ${isDarkMode ? "bg-gray-700/50 border-white/10" : "bg-white border-gray-200"}`}>
    <span className={`text-xs mb-1 ${isDarkMode ? "text-white/70" : "text-gray-500"}`}>{label}</span>
    <span className={`text-2xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{value}</span>
  </div>
);