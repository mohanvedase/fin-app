"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Image from "next/image";
import API_BASE_URL from "@/config";

const MENU_ITEMS = [
  { label: "Dashboard", path: "/",        icon: "🏠" },
  { label: "Overview",  path: "/",        icon: "📊" },
  { label: "Energy",    path: "/energy",  icon: "⚡" },
  { label: "Macro",     path: "/macro",   icon: "🥗" },
  { label: "Body Composition",   path: "/report", icon: "📋" },
  { label: "Workout",   path: "/program", icon: "🏋️" },
];

interface IntakeForm {
  fullName: string; email: string; phoneNumber: string;
  age: string; height: string; weight: string; bodyFat: string; occupation: string;
  houseNumber: string; street: string; postalCode: string; city: string; country: string;
  wrist_circumference?: string | number; ankle_circumference?: string | number;
  hip_circumference?: string | number; waist_circumference?: string | number;
  bench_press_weight: string; benchPressReps: string;
  squatWeight: string; squatReps: string;
  deadliftWeight: string; deadliftReps: string;
  overheadPressWeight: string; overheadPressReps: string;
  goal1: string; goal2: string; goal3: string; obstacle: string;
  medicalConditions: string; stressLevel: string; activityLevel: string; diet: string;
  intakeFormCompleted: boolean;
  lastUpdated?: { toDate: () => Date }; timestamp?: { toDate: () => Date };
  bodyPhotoUrls?: string[];
  profile_image?: string;
}
interface MacroTargets {
  calories: number; protein: number; fat: number; carbs: number;
}

export default function UserDetails() {
  const params = useParams();
  const router = useRouter();
  const email  = decodeURIComponent(params.email as string);

  const [form,         setForm]         = useState<IntakeForm | null>(null);
  const [macroTargets, setMacroTargets] = useState<{ training: MacroTargets; rest: MacroTargets } | null>(null);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState<string | null>(null);
  const [selectedPhoto,setSelectedPhoto]= useState<string | null>(null);
  const [showNav,      setShowNav]      = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());

  useEffect(() => {
    const fetchDetails = async () => {
      if (!email) return;
      try {
        setLoading(true);
        const enc = encodeURIComponent(email);

        // Fetch Intake, Calculated Targets, and Active Targets simultaneously
        const [res, targetRes, activeRes] = await Promise.all([
          fetch(`${API_BASE_URL}/intake/${enc}`),
          fetch(`${API_BASE_URL}/nutrition/targets/${enc}`),
          fetch(`${API_BASE_URL}/nutrition/targets/active/${enc}`)
        ]);

        if (!res.ok) throw new Error("Failed to fetch client details.");
        const data = await res.json();

        // Parse Macro Targets
        if (targetRes.ok) {
          const t = await targetRes.json();
          let training = t.training;
          let rest = t.rest;

          if (activeRes.ok) {
            const active = await activeRes.json();
            // If trainer has saved custom macros, override the calculated ones
            if (active.has_targets && active.training && active.rest) {
              training = active.training;
              rest = active.rest;
            }
          }
          setMacroTargets({ training, rest });
        }

        let parsedGoals: string[] = [];
        if (data.goals) {
          try { parsedGoals = data.goals.trim().startsWith("[") ? JSON.parse(data.goals) : [data.goals]; }
          catch { parsedGoals = [data.goals]; }
        }

        const f: IntakeForm = {
          fullName:             data.full_name,
          email:                data.email,
          phoneNumber:          data.phone_number || "N/A",
          age:                  data.age,
          height:               data.height,
          weight:               data.weight,
          bodyFat:              data.body_fat,
          occupation:           data.real_occupation || data.occupation || "N/A",
          medicalConditions:    data.real_medical || data.medical_conditions || "None reported",
          stressLevel:          data.real_stress || data.stress_level || "N/A",
          activityLevel:        data.real_activity || data.activity_level || "N/A",
          diet:                 data.diet || "N/A",
          goal1:                parsedGoals[0] || "",
          goal2:                parsedGoals[1] || "",
          goal3:                parsedGoals[2] || "",
          obstacle:             data.obstacles || data.obstacle || "",
          houseNumber:          data.real_house || data.house_number || "",
          street:               data.real_street || data.street || "",
          city:                 data.real_city || data.city || "",
          postalCode:           data.real_zip || data.postal_code || "",
          country:              data.real_country || data.country || "",
          bench_press_weight:   data.real_bench_weight || data.bench_press_weight,
          benchPressReps:       data.real_bench_reps || data.bench_press_reps,
          squatWeight:          data.real_squat_weight || data.squat_weight,
          squatReps:            data.real_squat_reps || data.squat_reps,
          deadliftWeight:       data.real_deadlift_weight || data.deadlift_weight,
          deadliftReps:         data.real_deadlift_reps || data.deadlift_reps,
          overheadPressWeight:  data.real_ohp_weight || data.overhead_press_weight,
          overheadPressReps:    data.real_ohp_reps || data.overhead_press_reps,
          wrist_circumference:  data.real_wrist || data.wrist_circumference || data.wrist,
          ankle_circumference:  data.real_ankle || data.ankle_circumference || data.ankle,
          hip_circumference:    data.real_hip || data.hip_circumference || data.hip,
          waist_circumference:  data.real_waist || data.waist_circumference || data.waist,
          lastUpdated:          data.created_at ? { toDate: () => new Date(data.created_at) } : undefined,
          timestamp:            data.created_at ? { toDate: () => new Date(data.created_at) } : undefined,
          intakeFormCompleted:  !!data.weight,
          bodyPhotoUrls:        data.body_photo_urls || [],
          profile_image:        data.profile_image,
        };
        setForm(f);
      } catch (err: any) { setError(err.message || "Failed to load."); }
      finally { setLoading(false); }
    };
    fetchDetails();
  }, [email]);

  const formatDate = (d?: { toDate: () => Date }) => {
    if (!d) return "N/A";
    try { return d.toDate().toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }); }
    catch { return "N/A"; }
  };

  const generateDateStrip = () => {
    const days = ["S", "M", "T", "W", "Th", "F", "S"];
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(today); date.setDate(today.getDate() - (6 - i));
      return { day: days[date.getDay()], date: date.getDate(), fullDate: new Date(date), isSelected: date.toDateString() === selectedDate.toDateString() };
    });
  };

  if (loading) return <div className="min-h-screen bg-[#07172C] flex items-center justify-center"><div className="w-10 h-10 border-2 border-[#DD3333]/30 border-t-[#DD3333] rounded-full animate-spin" /></div>;
  if (error) return <div className="min-h-screen bg-[#07172C] flex items-center justify-center text-red-400">{error}</div>;

  return (
    <div className="min-h-screen bg-[#07172C] text-white">
      <div className="flex flex-col h-screen overflow-hidden">

        {/* ── TOP BAR ──────────────────────────────────────────────────── */}
        <header className="flex items-center justify-between px-6 pt-5 pb-4 shrink-0 border-b border-white/[0.06]">
          {/* Left */}
          <div className="flex items-center gap-4">
            <button onClick={() => setShowNav(true)} className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/10 transition-colors">
              <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 className="text-lg font-bold text-white hidden sm:block">Client Details</h1>
          </div>

          {/* Centre: date strip */}
          <div className="hidden lg:flex space-x-1 lg:space-x-2 items-center">
            {generateDateStrip().map((item, idx) => (
              <button key={idx} onClick={() => setSelectedDate(item.fullDate)}
                className={`flex flex-col items-center justify-center w-[34px] h-[60px] rounded-full transition-all ${item.isSelected ? "bg-[#616A77]/50" : "border border-white/10 hover:border-white/30"}`}>
                <span className="text-[10px] font-medium text-white/60 mb-1">{item.day}</span>
                <div className={`flex items-center justify-center w-7 h-7 ${item.isSelected ? "bg-[#DD3333] rounded-full shadow-md" : ""}`}>
                  <span className={`text-sm ${item.isSelected ? "font-bold text-white" : "text-white/90"}`}>{item.date}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Right: user pill */}
          {form && (
            <div className="flex items-center gap-3 bg-[#0F1D3C] border border-white/10 rounded-full pl-1 pr-5 py-1">
              <div className="w-9 h-9 rounded-full overflow-hidden bg-gray-700 relative shrink-0">
                <Image src={form.profile_image || "/User.png"} alt={form.fullName || "User"} fill style={{ objectFit: "cover" }} />
              </div>
              <div className="hidden sm:flex flex-col">
                <span className="text-sm font-bold text-white leading-tight">{form.fullName}</span>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">Client</span>
              </div>
            </div>
          )}
        </header>

        {/* ── CONTENT ──────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-4 lg:px-8 pb-20 [&::-webkit-scrollbar]:hidden">
          <div className="max-w-7xl mx-auto mt-6">

            {/* Summary Bar */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              {[
                { label: "Signup Status", value: form?.intakeFormCompleted ? "Completed" : "Incomplete", color: form?.intakeFormCompleted ? "text-green-400" : "text-yellow-400" },
                { label: "Last Updated",  value: formatDate(form?.lastUpdated) },
                { label: "Account Created", value: formatDate(form?.timestamp) },
                { label: "Email", value: form?.email },
              ].map((stat, i) => (
                <div key={i} className="bg-[#0D1E31] border border-white/[0.06] p-4 rounded-2xl shadow-lg">
                  <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">{stat.label}</p>
                  <p className={`font-semibold truncate ${stat.color || "text-white"}`}>{stat.value || "N/A"}</p>
                </div>
              ))}
            </div>

            {/* Detail Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

              {/* Col 1: Basic + Location */}
              <div className="space-y-6">
                <Section title="Basic Information" color="text-blue-400" dot="bg-blue-400">
                  {[
                    { label: "Phone",      value: form?.phoneNumber },
                    { label: "Age",        value: form?.age },
                    { label: "Height",     value: form?.height ? `${form.height} cm` : "N/A" },
                    { label: "Weight",     value: form?.weight ? `${form.weight} kg` : "N/A" },
                    { label: "Body Fat",   value: form?.bodyFat ? `${form.bodyFat}%` : "N/A" },
                    { label: "Occupation", value: form?.occupation },
                  ].map((r, i) => <Row key={i} label={r.label} value={r.value || "N/A"} />)}
                </Section>

                <Section title="Location" color="text-purple-400" dot="bg-purple-400">
                  <p className="text-sm text-gray-300 leading-relaxed">
                    {form?.houseNumber} {form?.street}<br />
                    {form?.city}, {form?.postalCode}<br />
                    {form?.country || "—"}
                  </p>
                </Section>
              </div>

              {/* Col 2: Nutrition + Health + Goals */}
              <div className="space-y-6">
                
                {/* NEW: Nutrition Targets Section */}
                {macroTargets && (
                  <Section title="Current Macro Targets" color="text-emerald-400" dot="bg-emerald-400">
                    <div className="space-y-4">
                      {/* Training Day */}
                      <div>
                        <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Training Day</p>
                        <div className="flex justify-between items-end">
                          <span className="text-lg font-bold text-white">{Math.round(macroTargets.training.calories)} <span className="text-xs font-normal text-gray-400">kcal</span></span>
                          <span className="text-sm font-medium text-gray-300">
                            <span className="text-blue-400">P:{Math.round(macroTargets.training.protein)}</span> · <span className="text-amber-400">F:{Math.round(macroTargets.training.fat)}</span> · <span className="text-green-400">C:{Math.round(macroTargets.training.carbs)}</span>
                          </span>
                        </div>
                      </div>
                      
                      {/* Rest Day */}
                      <div className="pt-3 border-t border-white/5">
                        <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Rest Day</p>
                        <div className="flex justify-between items-end">
                          <span className="text-lg font-bold text-white">{Math.round(macroTargets.rest.calories)} <span className="text-xs font-normal text-gray-400">kcal</span></span>
                          <span className="text-sm font-medium text-gray-300">
                            <span className="text-blue-400">P:{Math.round(macroTargets.rest.protein)}</span> · <span className="text-amber-400">F:{Math.round(macroTargets.rest.fat)}</span> · <span className="text-green-400">C:{Math.round(macroTargets.rest.carbs)}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </Section>
                )}

                <Section title="Medical & Lifestyle" color="text-red-400" dot="bg-red-400">
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs text-gray-500 uppercase">Medical Conditions</p>
                      <p className="text-sm mt-1">{form?.medicalConditions || "None"}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div><p className="text-xs text-gray-500 uppercase">Stress/Sleep</p><p className="text-sm mt-1">{form?.stressLevel || "N/A"}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase">Activity</p><p className="text-sm mt-1">{form?.activityLevel || "N/A"}</p></div>
                    </div>
                    <div><p className="text-xs text-gray-500 uppercase">Diet</p><p className="text-sm mt-1">{form?.diet || "N/A"}</p></div>
                  </div>
                </Section>

                <Section title="Goals & Obstacles" color="text-green-400" dot="bg-green-400">
                  <ul className="space-y-2 text-sm">
                    {[form?.goal1, form?.goal2, form?.goal3].filter(Boolean).map((g, i) => (
                      <li key={i} className="flex gap-2"><span className="text-[#DD3333]">•</span>{g}</li>
                    ))}
                    {!form?.goal1 && <li className="text-gray-500 italic">No goals set</li>}
                  </ul>
                  {form?.obstacle && (
                    <div className="mt-4 pt-4 border-t border-white/5">
                      <p className="text-xs text-gray-500 uppercase">Main Obstacle</p>
                      <p className="text-sm italic mt-1">"{form.obstacle}"</p>
                    </div>
                  )}
                </Section>
              </div>

              {/* Col 3: Strength + Circumferences */}
              <div className="space-y-6">
                <Section title="Strength Metrics" color="text-orange-400" dot="bg-orange-400">
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: "Bench",    weight: form?.bench_press_weight, reps: form?.benchPressReps },
                      { label: "Squat",    weight: form?.squatWeight, reps: form?.squatReps },
                      { label: "Deadlift", weight: form?.deadliftWeight, reps: form?.deadliftReps },
                      { label: "OHP",      weight: form?.overheadPressWeight, reps: form?.overheadPressReps },
                    ].map((m, i) => (
                      <div key={i} className="bg-black/20 p-3 rounded-xl border border-white/5">
                        <p className="text-[10px] text-gray-500 uppercase">{m.label}</p>
                        <p className="text-sm font-bold mt-1">{m.weight ? `${m.weight}kg × ${m.reps}` : "N/A"}</p>
                      </div>
                    ))}
                  </div>
                </Section>

                <Section title="Circumferences" color="text-cyan-400" dot="bg-cyan-400">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    {[
                      { label: "Wrist", val: form?.wrist_circumference },
                      { label: "Ankle", val: form?.ankle_circumference },
                      { label: "Hip",   val: form?.hip_circumference },
                      { label: "Waist", val: form?.waist_circumference },
                    ].map(({ label, val }, i) => (
                      <div key={i}>
                        <p className="text-gray-500 text-xs uppercase">{label}</p>
                        <p className="font-bold text-lg mt-1">{val || "N/A"}</p>
                      </div>
                    ))}
                  </div>
                </Section>
              </div>
            </div>

            {/* Photos */}
            {form?.bodyPhotoUrls && form.bodyPhotoUrls.length > 0 && (
              <section className="mt-8 bg-[#0D1E31] border border-white/[0.06] rounded-2xl p-6 shadow-xl">
                <h2 className="text-white font-bold mb-6">Progress Photos</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
                  {form.bodyPhotoUrls.map((url, i) => (
                    <div key={i} className="aspect-[3/4] rounded-xl overflow-hidden cursor-pointer hover:ring-2 ring-blue-500 transition-all" onClick={() => setSelectedPhoto(url)}>
                      <img src={url} alt="Progress" className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
        </div>

      {/* Photo modal */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-sm" onClick={() => setSelectedPhoto(null)}>
          <img src={selectedPhoto} alt="Body photo" className="max-w-4xl w-full max-h-[85vh] object-contain rounded-lg p-4" />
        </div>
      )}

      {/* ── SIDE NAV ─────────────────────────────────────────────────────── */}
      {showNav && <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40" onClick={() => setShowNav(false)} />}
      <div className={`fixed top-0 left-0 h-full w-[240px] bg-[#0B1F35]/95 border-r border-white/10 z-50 flex flex-col transform transition-transform duration-300 ${showNav ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.07]">
          <span className="text-lg font-bold text-[#3B82F6] tracking-wider">CYMRON</span>
          <button onClick={() => setShowNav(false)} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-white hover:bg-white/10 transition-colors">
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <nav className="flex-1 py-3">
          {MENU_ITEMS.map((item, i) => (
            <button key={i} onClick={() => { router.push(item.label === "Dashboard" ? "/" : `/${encodeURIComponent(email)}${item.path}`); setShowNav(false); }}
              className="flex items-center w-full px-6 py-4 text-sm font-medium text-gray-400 hover:text-white hover:bg-white/[0.04] transition-colors">
              <span className="mr-3 text-lg">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}

// ── Small helpers ────────────────────────────────────────────────────────
function Section({ title, color, dot, children }: { title: string; color: string; dot: string; children: React.ReactNode }) {
  return (
    <div className="bg-[#0D1E31] border border-white/[0.06] rounded-2xl p-5 shadow-xl">
      <h2 className={`font-bold mb-4 flex items-center gap-2 ${color}`}>
        <span className={`w-2 h-2 rounded-full ${dot}`} />{title}
      </h2>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-white/5 pb-2 last:border-0">
      <span className="text-gray-400 text-sm">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}