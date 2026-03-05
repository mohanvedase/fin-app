"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import API_BASE_URL from "@/config";

const MENU_ITEMS = [
  { label: "Dashboard",        path: "/",        icon: "🏠" },
  { label: "Overview",         path: "/overview",icon: "📊" },
  { label: "Energy",           path: "/energy",  icon: "⚡" },
  { label: "Macro",            path: "/macro",   icon: "🥗" },
  { label: "Body Composition", path: "/report",  icon: "📋" },
  { label: "Workout",          path: "/program", icon: "🏋️" },
];

const MUSCLE_GROUPS = [
  "Chest","Lateral Delts","Upper Traps","Lower Traps","Lats (Horizontal)","Lats (Vertical)",
  "Biceps","Triceps","Quads","Hamstrings","Calfs","Core","Glutes","Glutes (Abduction)","Hips",
];

const SMART_SUGGESTIONS: string[] = [];

interface ExerciseTemplate { exercise_name: string; sets: number; reps: string; muscle: string; }
interface SessionTemplate  { name: string; exercises: ExerciseTemplate[]; }
interface Template         { id: number; name: string; sessions: SessionTemplate[]; }

function SendIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13"/>
      <polygon points="22 2 15 22 11 13 2 9 22 2"/>
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={2.5} strokeLinecap="round">
      <line x1="12" y1="5" x2="12" y2="19"/>
      <line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  );
}

export default function WorkoutPage() {
  const params = useParams();
  const router = useRouter();
  const email  = decodeURIComponent(params.email as string);

  const [isDarkMode,    setIsDarkMode]    = useState(true);
  const [userName,      setUserName]      = useState("User");
  const [profileImage,  setProfileImage]  = useState("");
  const [selectedDate,  setSelectedDate]  = useState(new Date());
  const [showNav,       setShowNav]       = useState(false);

  const [searchQuery,   setSearchQuery]   = useState("");
  const [showDropdown,  setShowDropdown]  = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const [templates,          setTemplates]          = useState<Template[]>([]);
  const [selectedTemplate,   setSelectedTemplate]   = useState<Template | null>(null);
  const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);
  const [newTemplateName,    setNewTemplateName]     = useState("");

  const [expandedSessions,  setExpandedSessions]  = useState<string[]>([]);
  const [isAddingSession,   setIsAddingSession]   = useState(false);
  const [newSessionName,    setNewSessionName]    = useState("");

  const [library,             setLibrary]             = useState<any[]>([]);
  const [showAddExerciseForm, setShowAddExerciseForm] = useState<string | null>(null);
  const [newExercise,         setNewExercise]         = useState({ name: "", sets: 3, reps: "10" });
  const [muscleFilter,        setMuscleFilter]        = useState("");

  const [deleteTarget, setDeleteTarget] = useState<{
    type: "session" | "exercise";
    sessionName?: string; exerciseIndex?: number; exerciseName?: string;
  } | null>(null);

  const [sending,     setSending]     = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);

  // Style tokens — identical system as Energy page
  const bg      = isDarkMode ? "bg-[#0B1F35]"   : "bg-gray-50";
  const cardBg  = isDarkMode ? "bg-gray-700/50"  : "bg-white";
  const bdr     = isDarkMode ? "border-white/10" : "border-gray-200";
  const inBg    = isDarkMode ? "bg-[#0B1F35] border-white/10 text-white" : "bg-gray-50 border-gray-300 text-gray-900";
  const lbl     = isDarkMode ? "text-white/50"   : "text-gray-400";
  const txt     = isDarkMode ? "text-white"      : "text-gray-900";
  const muted   = isDarkMode ? "text-white/40"   : "text-gray-400";
  const innerBg = isDarkMode ? "bg-[#0B1F35]"   : "bg-gray-50";

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node))
        setShowDropdown(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  useEffect(() => {
    const init = async () => {
      try { const r = await fetch(`${API_BASE_URL}/intake/${email}`); if (r.ok) { const d = await r.json(); setUserName(d.full_name||"User"); setProfileImage(d.profile_image||""); } } catch {}
      try { const r = await fetch(`${API_BASE_URL}/exercises`); if (r.ok) setLibrary(await r.json()); } catch {}
      const saved = localStorage.getItem("workout_templates");
      if (saved) { setTemplates(JSON.parse(saved)); return; }
      const defaults: Template[] = [
        { id:1, name:"Upper Body Strength", sessions:[{ name:"Session A", exercises:[
          { exercise_name:"Bench Press",    sets:4, reps:"8-10",  muscle:"Chest" },
          { exercise_name:"Overhead Press", sets:3, reps:"10-12", muscle:"Lateral Delts" },
          { exercise_name:"Barbell Rows",   sets:4, reps:"8-10",  muscle:"Lats (Horizontal)" },
        ]}]},
        { id:2, name:"Lower Body Power", sessions:[{ name:"Session B", exercises:[
          { exercise_name:"Squats",    sets:5, reps:"5-8", muscle:"Quads" },
          { exercise_name:"Deadlifts", sets:4, reps:"6-8", muscle:"Hamstrings" },
        ]}]},
        { id:3, name:"Novice 6x Female w/DB",  sessions:[] },
        { id:4, name:"Novice 6x Female w/The", sessions:[] },
        { id:5, name:"Home TRX 6x",            sessions:[] },
        { id:6, name:"Advanced Gym 5x",        sessions:[] },
        { id:7, name:"Bands TRX Chin-up 6",    sessions:[] },
        { id:8, name:"Booty Building Marino",  sessions:[] },
      ];
      setTemplates(defaults);
      localStorage.setItem("workout_templates", JSON.stringify(defaults));
    };
    init();
  }, [email]);

  const generateDateStrip = () => {
    const days = ["S","M","T","W","Th","F","S"], today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today); d.setDate(today.getDate() - (6-i));
      return { day: days[d.getDay()], date: d.getDate(), fullDate: new Date(d), isToday: d.toDateString()===today.toDateString(), isSelected: d.toDateString()===selectedDate.toDateString() };
    });
  };
  const dateStrip = generateDateStrip();

  const save           = (updated: Template[]) => { setTemplates(updated); localStorage.setItem("workout_templates", JSON.stringify(updated)); };
  const updateTemplate = (t: Template) => { save(templates.map(x => x.id===t.id?t:x)); setSelectedTemplate(t); };

  const filteredTemplates = templates.filter(t => t.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const handleSelect = (t: Template) => { setSelectedTemplate(t); setSearchQuery(t.name); setShowDropdown(false); setSentSuccess(false); setExpandedSessions([]); };
  const handleCreate = () => {
    if (!newTemplateName.trim()) return;
    const t: Template = { id:Date.now(), name:newTemplateName, sessions:[] };
    save([...templates, t]); setSelectedTemplate(t); setSearchQuery(t.name); setNewTemplateName(""); setIsCreatingTemplate(false);
  };
  const handleDeleteTemplate = (id: number) => { save(templates.filter(t=>t.id!==id)); if (selectedTemplate?.id===id) { setSelectedTemplate(null); setSearchQuery(""); } };
  const handleAddSession = () => {
    if (!newSessionName.trim() || !selectedTemplate) return;
    updateTemplate({ ...selectedTemplate, sessions:[...selectedTemplate.sessions, { name:newSessionName, exercises:[] }] });
    setExpandedSessions(p=>[...p, newSessionName]); setIsAddingSession(false); setNewSessionName("");
  };
  const handleDeleteSession  = (name: string) => { if (!selectedTemplate) return; updateTemplate({ ...selectedTemplate, sessions:selectedTemplate.sessions.filter(s=>s.name!==name) }); setDeleteTarget(null); };
  const handleAddExercise    = (sessionName: string) => {
    if (!newExercise.name || !selectedTemplate) return;
    const ex = library.find(x=>x.name===newExercise.name);
    updateTemplate({ ...selectedTemplate, sessions:selectedTemplate.sessions.map(s=>s.name===sessionName?{...s,exercises:[...s.exercises,{exercise_name:newExercise.name,sets:newExercise.sets,reps:newExercise.reps,muscle:ex?.category||"Other"}]}:s) });
    setShowAddExerciseForm(null); setNewExercise({name:"",sets:3,reps:"10"}); setMuscleFilter("");
  };
  const handleDeleteExercise = (sessionName: string, idx: number) => {
    if (!selectedTemplate) return;
    updateTemplate({ ...selectedTemplate, sessions:selectedTemplate.sessions.map(s=>s.name===sessionName?{...s,exercises:s.exercises.filter((_,i)=>i!==idx)}:s) });
    setDeleteTarget(null);
  };
  const handleSend = async () => {
    if (!selectedTemplate) return;
    setSending(true);
    try { await fetch(`${API_BASE_URL}/workout/send`, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({email, template:selectedTemplate}) }); } catch {}
    setSending(false); setSentSuccess(true); setTimeout(()=>setSentSuccess(false), 3000);
  };

  const filteredLibrary = library.filter(ex => !muscleFilter || ex.category===muscleFilter);
  const allSessions     = selectedTemplate?.sessions ?? [];

  const renderSession = (session: SessionTemplate) => {
    const isOpen = expandedSessions.includes(session.name);
    return (
      <div key={session.name} className={`${cardBg} rounded-2xl border ${bdr} overflow-hidden`}>
        {/* Session header */}
        <div className={`px-5 py-4 flex justify-between items-center cursor-pointer transition ${isDarkMode?"hover:bg-white/5":"hover:bg-gray-50"}`}
          onClick={() => setExpandedSessions(p => isOpen ? p.filter(n=>n!==session.name) : [...p, session.name])}>
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-sm bg-[#DD3333] shrink-0"/>
            <span className={`font-bold text-sm ${txt}`}>{session.name}</span>
            <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-lg ${isDarkMode?"bg-white/5 text-white/40":"bg-gray-100 text-gray-400"}`}>
              {session.exercises.length} exercises
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={e => { e.stopPropagation(); setDeleteTarget({ type:"session", sessionName:session.name }); }}
              className={`p-1 transition-colors ${muted} hover:text-[#DD3333]`}>
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
              </svg>
            </button>
            <svg className={`w-4 h-4 transition-transform ${lbl} ${isOpen?"rotate-180":""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/>
            </svg>
          </div>
        </div>

        {isOpen && (
          <div className={`px-5 pb-5 border-t ${bdr} ${isDarkMode?"bg-black/10":"bg-gray-50/50"}`}>
            {/* Column headers */}
            <div className={`grid grid-cols-12 text-[10px] uppercase font-bold pt-4 pb-2 ${muted}`}>
              <div className="col-span-5">Exercise</div>
              <div className="col-span-3">Muscle</div>
              <div className="col-span-2 text-center">Sets</div>
              <div className="col-span-2 text-center">Reps</div>
            </div>

            <div className="space-y-0.5 mb-4">
              {session.exercises.map((ex, idx) => (
                <div key={idx} className={`grid grid-cols-12 items-center py-2.5 border-b last:border-0 ${bdr} ${isDarkMode?"hover:bg-white/5":"hover:bg-gray-100"} rounded px-1 -mx-1 transition`}>
                  <div className={`col-span-5 text-sm truncate pr-2 ${txt}`}>{ex.exercise_name}</div>
                  <div className="col-span-3">
                    <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">{ex.muscle}</span>
                  </div>
                  <div className="col-span-2 text-center text-sm font-bold text-[#DD3333]">{ex.sets}</div>
                  <div className={`col-span-2 text-center text-sm ${lbl} flex items-center justify-center gap-1.5`}>
                    <span>{ex.reps}</span>
                    <button onClick={() => setDeleteTarget({ type:"exercise", sessionName:session.name, exerciseIndex:idx, exerciseName:ex.exercise_name })}
                      className={`transition-colors ${muted} hover:text-[#DD3333]`}>
                      <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
              {session.exercises.length === 0 && <p className={`text-xs italic py-3 ${muted}`}>No exercises yet</p>}
            </div>

            {showAddExerciseForm === session.name ? (
              <div className={`rounded-xl border ${bdr} p-4 ${innerBg}`}>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  {[
                    { label:"Muscle Group", content: (
                      <select className={`w-full rounded-lg px-3 py-2 text-sm outline-none border focus:border-[#DD3333] transition ${inBg}`}
                        value={muscleFilter} onChange={e=>setMuscleFilter(e.target.value)}>
                        <option value="">All</option>
                        {MUSCLE_GROUPS.map(m=><option key={m} value={m}>{m}</option>)}
                      </select>
                    )},
                    { label:"Exercise", content: (
                      <select className={`w-full rounded-lg px-3 py-2 text-sm outline-none border focus:border-[#DD3333] transition ${inBg}`}
                        value={newExercise.name} onChange={e=>setNewExercise({...newExercise,name:e.target.value})}>
                        <option value="">-- Select --</option>
                        {filteredLibrary.map((ex,i)=><option key={i} value={ex.name}>{ex.name}</option>)}
                      </select>
                    )},
                    { label:"Sets", content: (
                      <input type="number" className={`w-full rounded-lg px-3 py-2 text-sm text-center outline-none border focus:border-[#DD3333] transition ${inBg}`}
                        value={isNaN(newExercise.sets)?"":newExercise.sets}
                        onChange={e=>setNewExercise({...newExercise,sets:e.target.value===""?NaN:parseInt(e.target.value)})}/>
                    )},
                    { label:"Reps", content: (
                      <input type="text" className={`w-full rounded-lg px-3 py-2 text-sm text-center outline-none border focus:border-[#DD3333] transition ${inBg}`}
                        value={newExercise.reps} onChange={e=>setNewExercise({...newExercise,reps:e.target.value})}/>
                    )},
                  ].map(({ label, content }) => (
                    <div key={label}>
                      <label className={`text-[10px] font-bold uppercase tracking-widest block mb-1.5 ${lbl}`}>{label}</label>
                      {content}
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button onClick={()=>handleAddExercise(session.name)} className="flex-1 py-2 rounded-lg text-xs font-bold uppercase tracking-wider bg-[#DD3333] hover:bg-red-700 text-white transition">Save</button>
                  <button onClick={()=>{ setShowAddExerciseForm(null); setNewExercise({name:"",sets:3,reps:"10"}); setMuscleFilter(""); }}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase tracking-wider border transition ${isDarkMode?"bg-white/5 hover:bg-white/10 border-white/10 text-white":"bg-gray-100 hover:bg-gray-200 border-gray-200 text-gray-600"}`}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button onClick={()=>setShowAddExerciseForm(session.name)}
                className={`w-full py-2.5 border border-dashed rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${isDarkMode?"border-white/10 text-white/25 hover:text-white/60 hover:border-white/25 bg-[#DD3333]/10":"border-gray-300 text-gray-400 hover:text-gray-600 hover:border-gray-400 bg-[#DD3333]/5"}`}>
                + Add Exercise
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`min-h-screen ${bg} ${txt} font-sans pb-20 transition-colors duration-300`}>

      {/* ── SLIDE NAV ─────────────────────────────────────────────────────── */}
      <div className={`fixed inset-y-0 left-0 transform ${showNav?"translate-x-0":"-translate-x-full"} ${isDarkMode?"bg-[#0B1F35] text-white":"bg-white text-gray-900"} w-[240px] z-50 transition-transform duration-300 border-r ${bdr} shadow-2xl`}>
        <div className="p-6 flex justify-between items-center">
          <h1 className="text-xl font-bold tracking-wider text-[#3B82F6]">CYMRON</h1>
          <button onClick={()=>setShowNav(false)} className="hover:opacity-70">
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <nav className="mt-4"><ul>
          {MENU_ITEMS.map((item,i)=>(
            <li key={i} className={`border-b ${isDarkMode?"border-gray-700/50":"border-gray-100"}`}>
              <button onClick={()=>{ router.push(item.label==="Dashboard"?"/":`/${encodeURIComponent(email)}${item.path}`); setShowNav(false); }}
                className={`flex items-center w-full py-6 px-8 transition-colors ${item.label==="Workout"
                  ?`${isDarkMode?"bg-white/5":"bg-gray-50"} border-l-2 border-[#DD3333] ${txt}`
                  :isDarkMode?"text-gray-400 hover:bg-white/5 hover:text-white":"text-gray-500 hover:bg-gray-50"}`}>
                <span className="mr-4 text-lg">{item.icon}</span>
                <span className="text-lg font-medium">{item.label}</span>
              </button>
            </li>
          ))}
        </ul></nav>
      </div>
      {showNav && <div className="fixed inset-0 bg-black/50 z-40" onClick={()=>setShowNav(false)}/>}

      {/* ── HEADER ────────────────────────────────────────────────────────── */}
      <div className={`px-4 md:px-6 pt-4 pb-3 sticky top-0 z-30 ${isDarkMode?"bg-[#0B1F35]":"bg-white"}`}>
        <div className="flex items-center justify-between border-b border-gray-700/50 pb-4 relative">
          <div className="flex items-center gap-3">
            <button onClick={()=>setShowNav(true)} className="p-2 hover:bg-white/10 rounded-lg">
              <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
            </button>
            {/* Dark/light toggle pill */}
            <div className={`flex items-center border ${isDarkMode?"border-white/10 bg-[#0F1D3C]":"border-gray-300 bg-gray-200"} rounded-full px-1`}>
              <button onClick={()=>setIsDarkMode(true)}  className={`p-1 rounded-full ${isDarkMode?"bg-white text-gray-900":"text-gray-500"}`}><svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"/></svg></button>
              <button onClick={()=>setIsDarkMode(false)} className={`p-1 rounded-full ${!isDarkMode?"bg-white text-gray-900":"text-white/50"}`}><svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd"/></svg></button>
            </div>
            <div>
              <p className="text-lg lg:text-xl font-bold tracking-wider uppercase">Workout</p>
              <p className={`text-[10px] tracking-widest uppercase ${muted}`}>Program Builder</p>
            </div>
          </div>

          {/* Date strip — centered on desktop */}
          <div className="absolute left-1/2 -translate-x-1/2 hidden lg:flex">
            <div className="flex space-x-1">
              {dateStrip.map((item,idx)=>(
                <button key={idx} onClick={()=>setSelectedDate(item.fullDate)}
                  className={`flex flex-col items-center justify-center w-[30px] h-[58px] rounded-full transition-all ${item.isSelected?isDarkMode?"bg-gray-700":"bg-gray-200":isDarkMode?"border border-gray-600 hover:border-gray-400":"border border-gray-300 hover:border-gray-400"}`}>
                  <span className={`text-[10px] opacity-70 ${isDarkMode?"text-white":"text-gray-600"}`}>{item.day}</span>
                  <div className={`w-6 h-6 flex items-center justify-center mt-1 ${item.isSelected?"bg-[#DD3333] rounded-full":""}`}>
                    <span className={`text-xs font-bold ${isDarkMode||item.isSelected?"text-white":"text-gray-800"}`}>{item.date}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Avatar */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gray-600 overflow-hidden shrink-0 ring-2 ring-white/10">
              {profileImage
                ?<img src={profileImage} className="w-full h-full object-cover" alt=""/>
                :<div className="w-full h-full flex items-center justify-center text-sm font-bold text-white bg-gradient-to-br from-blue-400 to-cyan-300">{userName.substring(0,2).toUpperCase()}</div>}
            </div>
            <div className="hidden sm:flex flex-col">
              <span className={`text-lg font-bold leading-tight ${isDarkMode?"text-white":"text-gray-900"}`}>{userName}</span>
              <span className={`text-xs uppercase tracking-widest ${muted}`}>Client</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── MAIN ────────────────────────────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto px-4 md:px-6 py-6 space-y-4">

        {/* Section label */}
        <div className="flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={lbl}>
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
          </svg>
          <span className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>Program Overview</span>
        </div>

        {/* ── TOOLBAR ─────────────────────────────────────────────────────── */}
        <div className="flex items-start gap-3">

          {/* Search dropdown */}
          <div ref={searchRef} className="relative" style={{ width: 220 }}>
            <div className={`flex items-center rounded-xl border px-3 py-2.5 ${isDarkMode?"bg-gray-700/50 border-white/10":"bg-white border-gray-200"}`}>
              <svg className={`w-4 h-4 mr-2 shrink-0 ${muted}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
              </svg>
              <input type="text" placeholder="Search templates…" value={searchQuery}
                onChange={e=>{ setSearchQuery(e.target.value); setShowDropdown(true); }}
                onFocus={()=>setShowDropdown(true)}
                className={`bg-transparent outline-none text-sm placeholder-opacity-40 w-full ${txt} ${isDarkMode?"placeholder-white/25":"placeholder-gray-400"}`}/>
            </div>

            {showDropdown && (
              <div className={`absolute top-full left-0 right-0 mt-1 rounded-xl border z-50 overflow-hidden shadow-2xl ${isDarkMode?"bg-[#0B1F35] border-white/10":"bg-white border-gray-200"}`}
                style={{ maxHeight:320, overflowY:"auto" }}>
                {filteredTemplates.length===0
                  ?<p className={`px-4 py-3 text-xs italic ${muted}`}>No templates found</p>
                  :filteredTemplates.map(t=>(
                    <div key={t.id}
                      className={`flex items-center justify-between px-4 py-2.5 cursor-pointer transition ${isDarkMode?"hover:bg-white/5":"hover:bg-gray-50"}`}
                      style={{ borderLeft: selectedTemplate?.id===t.id?"2px solid #DD3333":"2px solid transparent" }}
                      onClick={()=>handleSelect(t)}>
                      <span className={`text-sm ${selectedTemplate?.id===t.id?`font-bold ${txt}`:lbl}`}>{t.name}</span>
                      <button onClick={e=>{ e.stopPropagation(); handleDeleteTemplate(t.id); }}
                        className={`${muted} hover:text-[#DD3333] transition-colors ml-2 shrink-0`}>
                        <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                        </svg>
                      </button>
                    </div>
                  ))
                }
              </div>
            )}
          </div>

          {/* Add button */}
          <button onClick={()=>setIsCreatingTemplate(true)}
            className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-[#DD3333] hover:bg-red-700 text-white transition">
            Add
          </button>

          {/* Smart Suggestions panel */}
          <div className={`flex-1 rounded-xl border overflow-hidden ${isDarkMode?"bg-[#071A2E] border-[#0EA5E9]/30":"bg-sky-50 border-sky-200"}`}>
            <div className={`flex items-center justify-between px-4 py-2.5 border-b ${isDarkMode?"border-[#0EA5E9]/20":"border-sky-200"}`}>
              <div className="flex items-center gap-2">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" strokeWidth={2}>
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                </svg>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#38BDF8]">Smart Suggestions</span>
              </div>
              <button className={`transition-colors ${muted} hover:text-[#38BDF8]`}>
                <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
                </svg>
              </button>
            </div>
            <div className={`px-4 py-3 text-xs italic ${isDarkMode?"text-[#38BDF8]/40":"text-sky-400"}`}>
              Coming soon — suggestions will appear here
            </div>
          </div>
        </div>

        {/* ── ACTION ROW (template name + send) ─────────────────────────── */}
        {isCreatingTemplate ? (
          <div className="flex items-center gap-3">
            <input autoFocus type="text" placeholder="Enter Template Name"
              value={newTemplateName}
              onChange={e=>setNewTemplateName(e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&handleCreate()}
              className={`flex-1 rounded-xl px-4 py-2.5 text-sm outline-none border focus:border-[#DD3333] transition ${inBg}`}/>
            <button onClick={handleCreate} className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-[#DD3333] hover:bg-red-700 text-white transition">Save</button>
            <button onClick={()=>{ setIsCreatingTemplate(false); setNewTemplateName(""); }}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border transition ${isDarkMode?"bg-white/5 hover:bg-white/10 border-white/10 text-white/60":"bg-gray-100 hover:bg-gray-200 border-gray-200 text-gray-500"}`}>
              <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              Cancel
            </button>
            <button onClick={handleSend} disabled={!selectedTemplate||sending}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white transition-all disabled:opacity-40 ml-auto"
              style={{ backgroundColor: sentSuccess?"#059669":"#DD3333" }}>
              <SendIcon/>{sentSuccess?"Sent!":sending?"Sending…":"Send to Client"}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            {selectedTemplate && (
              <span className={`text-sm font-bold px-4 py-2.5 rounded-xl border ${isDarkMode?"bg-gray-700/50 border-white/10 text-white":"bg-white border-gray-200 text-gray-800"}`}>
                {selectedTemplate.name}
              </span>
            )}
            <button onClick={()=>setIsCreatingTemplate(true)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border transition ${isDarkMode?"bg-gray-700/50 border-white/10 text-white/70 hover:text-white":"bg-white border-gray-200 text-gray-600 hover:text-gray-900"}`}>
              <PlusIcon/>Create New Template
            </button>
            <button onClick={handleSend} disabled={!selectedTemplate||sending}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white transition-all disabled:opacity-40"
              style={{ backgroundColor: sentSuccess?"#059669":"#DD3333" }}>
              {sentSuccess
                ?<><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><polyline points="20 6 9 17 4 12"/></svg>Sent!</>
                :sending
                  ?<><div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"/>Sending…</>
                  :<><SendIcon/>Send to Client</>}
            </button>
          </div>
        )}

        {/* ── SESSIONS ──────────────────────────────────────────────────── */}
        {selectedTemplate ? (
          allSessions.length === 0 ? (
            <div className={`rounded-2xl border border-dashed p-16 text-center ${isDarkMode?"border-white/10":"border-gray-300"}`}>
              <p className={`text-sm italic mb-5 ${muted}`}>No sessions yet</p>
              <button onClick={()=>{ setNewSessionName(""); setIsAddingSession(true); }}
                className="px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-[#DD3333] hover:bg-red-700 transition">
                + Create First Session
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {allSessions.map(renderSession)}
              <button onClick={()=>{ setNewSessionName(""); setIsAddingSession(true); }}
                className={`w-full py-4 rounded-2xl border border-dashed text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 min-h-[80px] ${isDarkMode?"border-white/10 text-white/25 hover:text-white/50 hover:border-white/20":"border-gray-300 text-gray-400 hover:text-gray-600 hover:border-gray-400"}`}>
                <PlusIcon/>Add Another Session
              </button>
            </div>
          )
        ) : (
          <div className={`rounded-2xl border border-dashed p-24 text-center ${isDarkMode?"border-white/10":"border-gray-300"}`}>
            <p className={`text-base mb-1 ${muted}`}>Select a template to get started</p>
            <p className={`text-sm ${isDarkMode?"text-white/15":"text-gray-300"}`}>Search above or create a new template</p>
          </div>
        )}
      </main>

      {/* ── Add Session Modal ─────────────────────────────────────────────── */}
      {isAddingSession && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[60]">
          <div className={`rounded-2xl border w-[400px] p-6 shadow-2xl ${isDarkMode?"bg-gray-700/80 border-white/10":"bg-white border-gray-200"}`}>
            <h3 className={`text-lg font-bold mb-4 ${txt}`}>New Session</h3>
            <input autoFocus type="text"
              className={`w-full rounded-xl px-4 py-3 outline-none border focus:border-[#DD3333] transition mb-5 ${inBg}`}
              placeholder="Session name (e.g. Leg Day)"
              value={newSessionName}
              onChange={e=>setNewSessionName(e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&handleAddSession()}/>
            <div className="flex gap-3 justify-end">
              <button onClick={()=>{ setIsAddingSession(false); setNewSessionName(""); }}
                className={`px-4 py-2 rounded-xl text-sm font-medium border transition ${isDarkMode?"bg-white/5 hover:bg-white/10 border-white/10":"bg-gray-100 hover:bg-gray-200 border-gray-200"}`}>Cancel</button>
              <button onClick={handleAddSession}
                className="px-4 py-2 rounded-xl text-sm font-medium bg-[#DD3333] hover:bg-red-700 text-white transition">Create</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirm Modal ──────────────────────────────────────────── */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100]">
          <div className={`rounded-2xl border w-[400px] p-6 shadow-2xl ${isDarkMode?"bg-gray-700/80 border-white/10":"bg-white border-gray-200"}`}>
            <h3 className={`text-lg font-bold mb-2 ${txt}`}>Delete {deleteTarget.type==="session"?"Session":"Exercise"}?</h3>
            <p className={`text-sm mb-6 ${muted}`}>
              {deleteTarget.type==="session"
                ?`This will delete "${deleteTarget.sessionName}" and all its exercises.`
                :`Remove "${deleteTarget.exerciseName}"?`}
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={()=>setDeleteTarget(null)}
                className={`px-4 py-2 rounded-xl text-sm font-medium border transition ${isDarkMode?"bg-white/5 hover:bg-white/10 border-white/10":"bg-gray-100 hover:bg-gray-200 border-gray-200"}`}>Cancel</button>
              <button onClick={()=>{
                if (deleteTarget.type==="session"&&deleteTarget.sessionName) handleDeleteSession(deleteTarget.sessionName);
                else if (deleteTarget.sessionName&&deleteTarget.exerciseIndex!==undefined) handleDeleteExercise(deleteTarget.sessionName, deleteTarget.exerciseIndex);
              }} className="px-4 py-2 rounded-xl text-sm font-medium bg-[#DD3333] hover:bg-red-700 text-white transition">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Success Toast ─────────────────────────────────────────────────── */}
      {sentSuccess && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[200] flex items-center gap-3 px-6 py-3.5 rounded-2xl shadow-2xl"
          style={{ background:"rgba(6,78,59,0.95)", border:"1px solid rgba(52,211,153,0.3)" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#34D399" strokeWidth={2.5}><polyline points="20 6 9 17 4 12"/></svg>
          <span className="text-sm font-bold text-emerald-300">Workout sent to {userName} successfully!</span>
        </div>
      )}
    </div>
  );
}