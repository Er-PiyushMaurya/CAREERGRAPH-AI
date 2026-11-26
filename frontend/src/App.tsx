import { useEffect, useState } from "react";
import {
  Download,
  Activity,
  Bot,
  Briefcase,
  CheckCircle2,
  Circle,
  Code2,
  Database,
  FileText,
  GitBranch,
  GraduationCap,
  Layers,
  Lock,
  Map,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  TrendingUp,
  Unlock,
  Upload,
  Users,
  X,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

type HealthResponse = { status: string; service: string };
type AnalyzeResponse = { total_skills: number; normalized_skills: string[] };
type PdfAnalyzeResponse = { filename: string; extracted_characters: number; total_skills: number; normalized_skills: string[] };
type CareerMatchItem = { role: string; match_score: number; matched_skills: string[]; missing_skills: string[] };
type RoadmapStep = { step: number; skill: string; prerequisites_to_cover: string[]; estimated_duration: string; suggested_project: string };
type RoadmapResponse = { target_role: string; already_have: string[]; total_steps: number; steps: RoadmapStep[] };
type CopilotResponse = { answer: string; grounded_on_skills: string[]; target_role: string };
type ProfileStateResponse = { target_role: string; skills: string[]; completed_skills: string[]; last_resume_filename: string };
type ChatMessage = { sender: "user" | "bot"; text: string };
type NavTab = "overview" | "resume" | "careers" | "gaps" | "graph" | "roadmap" | "copilot";

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof Layers }[] = [
  { id: "overview", label: "Overview", icon: Layers },
  { id: "resume", label: "Resume Analyzer", icon: FileText },
  { id: "careers", label: "Career Matcher", icon: Briefcase },
  { id: "gaps", label: "Skill Gap", icon: Activity },
  { id: "graph", label: "Knowledge Graph", icon: GitBranch },
  { id: "roadmap", label: "Roadmap", icon: Map },
  { id: "copilot", label: "AI Copilot", icon: Bot },
];

const ALL_KNOWN_SKILLS = [
  "Python", "SQL", "Git", "Pandas", "NumPy", "Scikit-learn",
  "Machine Learning", "Deep Learning", "JavaScript", "TypeScript",
  "React", "FastAPI", "Docker", "AWS",
];

const ROLES = ["Data Scientist", "AI/ML Engineer", "Data Analyst", "Data Engineer", "Software Engineer"];

const GRAPH_NODES: {
  id: string;
  x: number;
  y: number;
  prereqs: string[];
  duration: string;
  tip: string;
}[] = [
  { id: "Python", x: 90, y: 120, prereqs: [], duration: "2 weeks", tip: "Core language for data, ML, and FastAPI backends." },
  { id: "SQL", x: 90, y: 240, prereqs: [], duration: "2 weeks", tip: "Essential for querying relational databases and analytics." },
  { id: "Git", x: 90, y: 340, prereqs: [], duration: "1 week", tip: "Version control foundation before containerization." },
  { id: "Pandas", x: 280, y: 70, prereqs: ["Python"], duration: "2 weeks", tip: "DataFrame manipulation and tabular data cleaning." },
  { id: "NumPy", x: 280, y: 165, prereqs: ["Python"], duration: "1-2 weeks", tip: "Vectorized numerical computing and matrix math." },
  { id: "FastAPI", x: 280, y: 255, prereqs: ["Python"], duration: "2 weeks", tip: "High-speed Python REST APIs for ML & web apps." },
  { id: "Docker", x: 280, y: 340, prereqs: ["Git"], duration: "2 weeks", tip: "Package apps & models into reproducible containers." },
  { id: "Scikit-learn", x: 490, y: 115, prereqs: ["Python", "Pandas", "NumPy"], duration: "2-3 weeks", tip: "Classical ML algorithms, pipelines, and evaluation." },
  { id: "AWS", x: 490, y: 340, prereqs: ["Docker"], duration: "2-3 weeks", tip: "Deploy containerized services to cloud infrastructure." },
  { id: "Machine Learning", x: 690, y: 115, prereqs: ["Python", "Scikit-learn"], duration: "3-4 weeks", tip: "End-to-end predictive modeling & feature engineering." },
  { id: "Deep Learning", x: 860, y: 115, prereqs: ["Python", "Machine Learning"], duration: "4 weeks", tip: "Neural networks for vision, NLP, and sequence tasks." },
];

const GRAPH_EDGES: [string, string][] = [
  ["Python", "Pandas"],
  ["Python", "NumPy"],
  ["Python", "FastAPI"],
  ["Pandas", "Scikit-learn"],
  ["NumPy", "Scikit-learn"],
  ["Scikit-learn", "Machine Learning"],
  ["Machine Learning", "Deep Learning"],
  ["Git", "Docker"],
  ["Docker", "AWS"],
];

const JOURNEY_MILESTONES: { title: string; subtitle: string; tab: NavTab; icon: typeof Code2; glow: string }[] = [
  { title: "Learn", subtitle: "Structured DAG Roadmap", tab: "roadmap", icon: Code2, glow: "from-cyan-500/30 to-blue-600/30 border-cyan-400/50" },
  { title: "Build Skills", subtitle: "Interactive Skill Graph", tab: "graph", icon: Briefcase, glow: "from-blue-500/30 to-indigo-600/30 border-blue-400/50" },
  { title: "Get Hired", subtitle: "What-If Role Simulator", tab: "careers", icon: Users, glow: "from-violet-500/30 to-purple-600/30 border-violet-400/50" },
  { title: "Grow", subtitle: "AI Career Copilot", tab: "copilot", icon: TrendingUp, glow: "from-fuchsia-500/30 to-pink-600/30 border-fuchsia-400/50" },
];

const QUICK_PROMPTS = [
  "What should I learn first for my target role?",
  "Suggest hands-on projects for my missing skills",
  "Compare Data Analyst vs Data Scientist",
];

function BrandLogo() {
  return (
    <svg viewBox="0 0 64 64" className="w-10 h-10 shrink-0 drop-shadow-[0_0_12px_rgba(56,189,248,0.45)]">
      <defs>
        <linearGradient id="cgBar" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="55%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#ec4899" />
        </linearGradient>
      </defs>
      <rect x="8" y="36" width="10" height="18" rx="4" fill="url(#cgBar)" opacity="0.85" />
      <rect x="24" y="26" width="10" height="28" rx="4" fill="url(#cgBar)" opacity="0.92" />
      <rect x="40" y="16" width="10" height="38" rx="4" fill="url(#cgBar)" />
      <path
        d="M10 31 C 22 28, 34 20, 52 8 M 42 7 L 53 7 L 53 18"
        fill="none"
        stroke="#38bdf8"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [backendStatus, setBackendStatus] = useState<string>("Checking...");
  const [serviceName, setServiceName] = useState<string>("");
  const [isError, setIsError] = useState<boolean>(false);
  const [dbHydrated, setDbHydrated] = useState<boolean>(false);
  const [lastResumeFile, setLastResumeFile] = useState<string>("");

  const [resumeText, setResumeText] = useState<string>("B.Tech CSE student with experience in Python, ML, Machine Learning, SQL, Pandas, NumPy, and Git.");
  const [skills, setSkills] = useState<string[]>(["Python", "Machine Learning", "Pandas", "NumPy", "SQL", "Git"]);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [uploadingPdf, setUploadingPdf] = useState<boolean>(false);
  const [pdfInfo, setPdfInfo] = useState<string>("");
  const [analyzeError, setAnalyzeError] = useState<string>("");

  const [matches, setMatches] = useState<CareerMatchItem[]>([]);
  const [loadingMatches, setLoadingMatches] = useState<boolean>(false);
  const [simulatedSkills, setSimulatedSkills] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState<string>("");

  function addCustomSkill() {
    const cleaned = customSkill.trim();
    if (!cleaned) return;
    setSkills((prev) => Array.from(new Set([...prev, cleaned])));
    setCustomSkill("");
  }

  const [targetRole, setTargetRole] = useState<string>("Data Scientist");
  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null);
  const [loadingRoadmap, setLoadingRoadmap] = useState<boolean>(false);
  const [completedSkills, setCompletedSkills] = useState<string[]>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string>("Scikit-learn");

  const [question, setQuestion] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    { sender: "bot", text: "Hi! Click any quick prompt below or ask me what to learn first, which projects to build, or to compare roles." },
  ]);
  const [askingCopilot, setAskingCopilot] = useState<boolean>(false);

  useEffect(() => {
    fetch(`${API_BASE}/health`)
      .then((res) => {
        if (!res.ok) throw new Error("Health check failed");
        return res.json() as Promise<HealthResponse>;
      })
      .then((data) => {
        setBackendStatus(data.status);
        setServiceName(data.service);
        setIsError(false);
      })
      .catch(() => {
        setBackendStatus("Offline");
        setIsError(true);
      });

    fetch(`${API_BASE}/api/state`)
      .then((res) => res.json())
      .then((state: ProfileStateResponse) => {
        if (state.target_role) setTargetRole(state.target_role);
        if (Array.isArray(state.skills)) setSkills(state.skills);
        if (Array.isArray(state.completed_skills)) setCompletedSkills(state.completed_skills);
        if (state.last_resume_filename) setLastResumeFile(state.last_resume_filename);
      })
      .finally(() => setDbHydrated(true));
  }, []);

  useEffect(() => {
    if (!dbHydrated) return;
    fetch(`${API_BASE}/api/state`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target_role: targetRole,
        skills,
        completed_skills: completedSkills,
      }),
    }).catch(() => {});
  }, [dbHydrated, targetRole, skills, completedSkills]);

  const effectiveSkills = Array.from(new Set([...skills, ...completedSkills, ...simulatedSkills]));

  useEffect(() => {
    setLoadingMatches(true);
    fetch(`${API_BASE}/api/match-careers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skills: effectiveSkills }),
    })
      .then((res) => res.json())
      .then((data: { matches: CareerMatchItem[] }) => setMatches(data.matches || []))
      .finally(() => setLoadingMatches(false));
  }, [effectiveSkills.join("|")]);

  useEffect(() => {
    setLoadingRoadmap(true);
    fetch(`${API_BASE}/api/roadmap`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current_skills: effectiveSkills, target_role: targetRole }),
    })
      .then((res) => res.json())
      .then((data: RoadmapResponse) => setRoadmap(data))
      .finally(() => setLoadingRoadmap(false));
  }, [effectiveSkills.join("|"), targetRole]);

  function toggleUserSkill(skillName: string) {
    if (effectiveSkills.includes(skillName)) {
      setSkills((prev) => prev.filter((s) => s !== skillName));
      setCompletedSkills((prev) => prev.filter((s) => s !== skillName));
      setSimulatedSkills((prev) => prev.filter((s) => s !== skillName));
    } else {
      setSkills((prev) => Array.from(new Set([...prev, skillName])));
    }
  }

  function toggleCompletedSkill(skillName: string) {
    setCompletedSkills((prev) =>
      prev.includes(skillName) ? prev.filter((s) => s !== skillName) : [...prev, skillName]
    );
  }

  function toggleSimulatedSkill(skillName: string) {
    setSimulatedSkills((prev) =>
      prev.includes(skillName) ? prev.filter((s) => s !== skillName) : [...prev, skillName]
    );
  }

  async function handleAnalyzeResume() {
    setAnalyzing(true);
    setAnalyzeError("");
    setPdfInfo("");
    try {
      const res = await fetch(`${API_BASE}/api/analyze-resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: resumeText }),
      });
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as AnalyzeResponse;
      setSkills(data.normalized_skills);
    } catch {
      setAnalyzeError("Could not connect to backend analyzer.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPdf(true);
    setAnalyzeError("");
    setPdfInfo("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${API_BASE}/api/upload-resume-pdf`, {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as PdfAnalyzeResponse & { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail || "PDF upload failed");
      }
      setSkills(data.normalized_skills);
      setLastResumeFile(data.filename);
      setPdfInfo(`Parsed & saved "${data.filename}" (${data.extracted_characters} chars) -> ${data.total_skills} normalized skills`);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : "Could not parse PDF resume.");
    } finally {
      setUploadingPdf(false);
      e.target.value = "";
    }
  }

  async function handleAskCopilot(customPrompt?: string) {
    const trimmed = (customPrompt ?? question).trim();
    if (!trimmed || askingCopilot) return;
    setMessages((prev) => [...prev, { sender: "user", text: trimmed }]);
    if (!customPrompt) setQuestion("");
    setAskingCopilot(true);
    try {
      const res = await fetch(`${API_BASE}/api/copilot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          current_skills: effectiveSkills,
          target_role: targetRole,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as CopilotResponse;
      setMessages((prev) => [...prev, { sender: "bot", text: data.answer }]);
    } catch {
      setMessages((prev) => [...prev, { sender: "bot", text: "Unable to reach AI Copilot backend right now." }]);
    } finally {
      setAskingCopilot(false);
    }
  }

  const activeTargetMatch = matches.find((m) => m.role === targetRole);
  const readinessScore = activeTargetMatch ? activeTargetMatch.match_score : 0;
  const topMatch = matches[0];
  const selectedNode = GRAPH_NODES.find((n) => n.id === selectedNodeId) || GRAPH_NODES[0];
  const nodeIsOwned = effectiveSkills.includes(selectedNode.id);
  const nodeIsUnlocked = !nodeIsOwned && selectedNode.prereqs.every((p) => effectiveSkills.includes(p));

  return (
    <div className="min-h-screen text-slate-100 flex flex-col">
      <header className="border-b border-indigo-500/25 bg-[#050922]/85 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo />
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-white leading-none">
                CareerGraph <span className="neon-gradient-text">AI</span>
              </h1>
              <p className="text-[10px] uppercase tracking-[0.26em] text-cyan-300/85 font-semibold mt-1">
                Discover &bull; Analyze &bull; Learn &bull; Grow
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 no-print"><button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition cursor-pointer"><Download className="w-3.5 h-3.5" />Download Report</button>
            {simulatedSkills.length > 0 && (
              <button
                onClick={() => setSimulatedSkills([])}
                className="flex items-center gap-1.5 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 px-3 py-1.5 text-xs text-fuchsia-200 cursor-pointer hover:bg-fuchsia-500/30"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset What-If ({simulatedSkills.length})
              </button>
            )}
            <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-indigo-950/70 border border-indigo-400/30 px-3 py-1.5 text-xs text-cyan-200">
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              <span>SQLite Synced</span>
            </div>
            <div className="flex items-center gap-2 rounded-full bg-indigo-950/70 border border-indigo-400/30 px-3 py-1.5 text-xs">
              <span className={`h-2 w-2 rounded-full ${isError ? "bg-red-400" : "bg-emerald-400 animate-pulse"}`} />
              <span className="text-slate-300">API:</span>
              <span className={`font-semibold ${isError ? "text-red-400" : "text-emerald-400"}`}>{backendStatus}</span>
            </div>
          </div>
        </div>

        <nav className="max-w-6xl mx-auto px-4 pb-3 flex gap-2 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition whitespace-nowrap cursor-pointer ${
                  active
                    ? "neon-btn text-white border border-cyan-300/40"
                    : "bg-indigo-950/50 text-slate-300 border border-indigo-500/20 hover:bg-indigo-900/60 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 py-8 flex-1">
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="rounded-2xl horizon-hero p-6 md:p-9">
              <svg
                viewBox="0 0 900 260"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full opacity-45"
              >
                <defs>
                  <linearGradient id="highwayGlow" x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="50%" stopColor="#a855f7" />
                    <stop offset="100%" stopColor="#ec4899" />
                  </linearGradient>
                </defs>
                <path d="M 120 260 C 340 240, 480 140, 880 75" fill="none" stroke="url(#highwayGlow)" strokeWidth="4" />
                <path d="M 180 260 C 390 248, 530 165, 900 110" fill="none" stroke="#38bdf8" strokeWidth="2" opacity="0.7" />
                <circle cx="760" cy="95" r="55" fill="#ec4899" opacity="0.18" />
              </svg>

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full bg-cyan-500/15 border border-cyan-400/35 px-3.5 py-1 text-xs font-semibold text-cyan-200">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                    AI-Powered Career Guidance for a Brighter Future
                  </div>

                  <h2 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-tight">
                    Map Your Skills to Your <span className="neon-gradient-text">Next Tech Role</span>
                  </h2>

                  <p className="text-slate-200/90 text-sm md:text-base max-w-xl">
                    Currently targeting <span className="text-cyan-300 font-semibold">{targetRole}</span> with{" "}
                    <span className="text-fuchsia-300 font-semibold">{effectiveSkills.length} active skills</span> synced across your ML matcher and NetworkX prerequisite roadmap.
                  </p>

                  <div className="flex flex-wrap items-end gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-cyan-300/80 mb-1">Target Role</label>
                      <select
                        value={targetRole}
                        onChange={(e) => setTargetRole(e.target.value)}
                        className="rounded-xl bg-[#050922]/90 border border-cyan-400/35 px-4 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                      >
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                    <button
                      onClick={() => setActiveTab("resume")}
                      className="neon-btn rounded-xl px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
                    >
                      Analyze Resume PDF
                    </button>
                  </div>

                  {lastResumeFile && (
                    <p className="text-xs text-cyan-200/80">
                      Last parsed resume: <span className="text-emerald-300 font-semibold">{lastResumeFile}</span>
                    </p>
                  )}
                </div>

                <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                  <button
                    onClick={() => setActiveTab("resume")}
                    className="glass-card rounded-xl p-3.5 flex items-center gap-3 text-left cursor-pointer border-cyan-400/40"
                  >
                    <div className="w-10 h-10 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">Analyze Your Skills</p>
                      <p className="text-xs text-slate-300">Extract &amp; normalize skills from PDF</p>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab("careers")}
                    className="glass-card rounded-xl p-3.5 flex items-center gap-3 text-left cursor-pointer border-indigo-400/40 lg:ml-6"
                  >
                    <div className="w-10 h-10 rounded-lg bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-300">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">Explore Career Options</p>
                      <p className="text-xs text-slate-300">TF-IDF + Cosine role recommendations</p>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab("copilot")}
                    className="glass-card rounded-xl p-3.5 flex items-center gap-3 text-left cursor-pointer border-fuchsia-400/40"
                  >
                    <div className="w-10 h-10 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/40 flex items-center justify-center text-fuchsia-300">
                      <Target className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">Get Personalized Guidance</p>
                      <p className="text-xs text-slate-300">Context-grounded AI Career Copilot</p>
                    </div>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {JOURNEY_MILESTONES.map((m, idx) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.title}
                    onClick={() => setActiveTab(m.tab)}
                    className={`rounded-2xl bg-gradient-to-br ${m.glow} border p-4 text-left backdrop-blur-md transition hover:-translate-y-1 cursor-pointer shadow-lg`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-bold text-white/70">0{idx + 1}</span>
                    </div>
                    <h3 className="text-base font-bold text-white mt-3">{m.title}</h3>
                    <p className="text-xs text-slate-200/85 mt-0.5">{m.subtitle}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl glass-panel p-5">
                <p className="text-xs text-cyan-300/80">Readiness for {targetRole}</p>
                <p className="text-3xl font-extrabold neon-gradient-text mt-1">{readinessScore}%</p>
                <div className="w-full h-2.5 rounded-full bg-slate-950/90 mt-3 overflow-hidden border border-indigo-500/30">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 transition-all duration-500"
                    style={{ width: `${readinessScore}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl glass-panel p-5">
                <p className="text-xs text-cyan-300/80">Active Skills Profile</p>
                <p className="text-3xl font-extrabold text-emerald-400 mt-1">{effectiveSkills.length}</p>
                <p className="text-xs text-slate-300 mt-2">
                  Completed roadmap skills: <span className="text-emerald-300 font-semibold">{completedSkills.length}</span>
                </p>
              </div>

              <div className="rounded-xl glass-panel p-5">
                <p className="text-xs text-cyan-300/80">Best Current Role Fit</p>
                <p className="text-xl font-bold text-white mt-1">{topMatch ? topMatch.role : "Calculating..."}</p>
                <p className="text-xs text-fuchsia-300 mt-2">
                  {topMatch ? `${topMatch.match_score}% hybrid ML + skill match` : ""}
                </p>
              </div>
            </div>

            <div className="rounded-2xl glass-panel p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-wider text-cyan-300 font-semibold">Interactive Skill Sandbox</p>
                  <p className="text-xs text-slate-300">Click any skill pill below to add or remove it live and watch your readiness update.</p>
                </div>
                <span className="text-xs text-slate-400">{effectiveSkills.length} / {ALL_KNOWN_SKILLS.length} selected</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {ALL_KNOWN_SKILLS.map((skill) => {
                  const active = effectiveSkills.includes(skill);
                  return (
                    <button
                      key={skill}
                      onClick={() => toggleUserSkill(skill)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                        active
                          ? "bg-cyan-500/20 border-cyan-400/60 text-cyan-100 shadow-[0_0_12px_rgba(56,189,248,0.2)]"
                          : "bg-indigo-950/50 border-indigo-500/25 text-slate-400 hover:text-white hover:border-indigo-400/50"
                      }`}
                    >
                      {active ? <X className="w-3.5 h-3.5 text-cyan-300" /> : <Plus className="w-3.5 h-3.5" />}
                      {skill}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-indigo-500/20">
                <input
                  type="text"
                  value={customSkill}
                  onChange={(e) => setCustomSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addCustomSkill();
                  }}
                  placeholder="Add any custom skill (e.g., Power BI, Redis, PyTorch)..."
                  className="flex-1 min-w-[220px] rounded-xl bg-[#050922]/90 border border-indigo-500/35 focus:border-cyan-400 focus:outline-none px-3.5 py-2 text-xs text-slate-100"
                />
                <button
                  onClick={addCustomSkill}
                  className="neon-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Skill
                </button>
              </div>
            </div>

            <div className="rounded-xl glass-card p-4 space-y-2">
              <p className="text-xs uppercase tracking-wider text-fuchsia-300 font-semibold">Printable Report Summary</p>
              <p className="text-xs text-slate-300">
                Target Role: <span className="text-white font-semibold">{targetRole}</span> &bull; Readiness:{" "}
                <span className="text-cyan-300 font-semibold">{readinessScore}%</span> &bull; Completed Steps:{" "}
                <span className="text-emerald-300 font-semibold">{completedSkills.length}</span>
              </p>
              <p className="text-xs text-slate-400">
                Active Skills: {effectiveSkills.join(", ") || "None"}
              </p>
            </div>

            {serviceName && (
              <div className="inline-block rounded-lg bg-indigo-950/60 border border-indigo-500/30 px-4 py-2 text-xs text-slate-300">
                Connected Backend Service: <span className="text-cyan-300 font-medium">{serviceName}</span>
              </div>
            )}
          </div>
        )}

        {activeTab === "resume" && (
          <div className="rounded-2xl glass-panel p-6 md:p-8 space-y-6">
            <div>
              <p className="text-xs uppercase tracking-wider text-cyan-400 font-semibold">Module 2 &bull; PDF Upload &amp; Skill Normalization</p>
              <h2 className="text-2xl font-bold text-white mt-1">AI Resume Skill Extractor</h2>
              <p className="text-slate-300 mt-1 text-sm">Upload a PDF resume or paste text below to extract, normalize, and save technical skills.</p>
            </div>

            <div className="rounded-xl glass-card border-dashed border-cyan-400/45 p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-white">Upload Resume PDF (.pdf)</p>
                <p className="text-xs text-slate-300">Extracts text via PyMuPDF and persists your active skill profile.</p>
              </div>
              <label className="neon-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white cursor-pointer">
                <Upload className="w-4 h-4" />
                {uploadingPdf ? "Reading PDF..." : "Choose PDF File"}
                <input type="file" accept=".pdf,application/pdf" onChange={handlePdfUpload} disabled={uploadingPdf} className="hidden" />
              </label>
            </div>

            {pdfInfo && <p className="text-xs text-emerald-400 font-medium">{pdfInfo}</p>}

            <textarea
              rows={5}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              className="w-full rounded-xl bg-[#050922]/90 border border-indigo-500/30 focus:border-cyan-400 focus:outline-none p-4 text-sm text-slate-100"
            />
            <button
              onClick={handleAnalyzeResume}
              disabled={analyzing}
              className="neon-btn inline-flex items-center gap-2 rounded-xl disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {analyzing ? "Analyzing..." : "Extract & Normalize Skills"}
            </button>
            {analyzeError && <p className="text-sm text-red-400">{analyzeError}</p>}
            {effectiveSkills.length > 0 && (
              <div className="rounded-xl glass-card p-5">
                <p className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">Active Normalized Skills ({effectiveSkills.length})</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {effectiveSkills.map((skill) => (
                    <span key={skill} className="rounded-full bg-cyan-500/15 border border-cyan-400/35 px-3.5 py-1 text-xs font-medium text-cyan-200">{skill}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "careers" && (
          <div className="rounded-2xl glass-panel p-6 md:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-cyan-400 font-semibold">Module 3 &bull; Career Recommendation &amp; What-If Simulator</p>
                <h2 className="text-2xl font-bold text-white mt-1">Recommended IT Career Paths</h2>
                <p className="text-slate-300 mt-1 text-sm">Click any missing skill chip inside a role card to simulate how your match score jumps!</p>
              </div>
              {simulatedSkills.length > 0 && (
                <button
                  onClick={() => setSimulatedSkills([])}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/40 px-3.5 py-2 text-xs font-semibold text-fuchsia-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear Simulation ({simulatedSkills.join(", ")})
                </button>
              )}
            </div>

            {loadingMatches ? (
              <p className="text-sm text-slate-400">Calculating career matches...</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {matches.map((item) => {
                  const isCurrentTarget = item.role === targetRole;
                  return (
                    <div
                      key={item.role}
                      className={`rounded-xl glass-card p-5 space-y-3 ${isCurrentTarget ? "border-cyan-400/70 shadow-[0_0_24px_rgba(56,189,248,0.18)]" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-bold text-white">{item.role}</h3>
                        <span className="rounded-full bg-gradient-to-r from-cyan-500/25 to-fuchsia-500/25 border border-cyan-400/40 text-cyan-200 px-3 py-1 text-xs font-semibold">
                          {item.match_score}% Match
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 transition-all duration-500"
                          style={{ width: `${item.match_score}%` }}
                        />
                      </div>
                      <p className="text-xs text-emerald-300/90">Matched: {item.matched_skills.join(", ") || "None"}</p>

                      {item.missing_skills.length > 0 ? (
                        <div className="space-y-1.5">
                          <p className="text-[11px] text-amber-300/90">Click missing skill to simulate:</p>
                          <div className="flex flex-wrap gap-1.5">
                            {item.missing_skills.map((ms) => (
                              <button
                                key={ms}
                                onClick={() => toggleSimulatedSkill(ms)}
                                className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 hover:bg-fuchsia-500/25 border border-amber-400/35 hover:border-fuchsia-400/50 px-2.5 py-0.5 text-[11px] text-amber-200 hover:text-fuchsia-200 transition cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                {ms}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-emerald-400 font-medium">All core skills covered!</p>
                      )}

                      <div className="pt-1">
                        <button
                          onClick={() => setTargetRole(item.role)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                            isCurrentTarget
                              ? "bg-emerald-500/20 border border-emerald-400/40 text-emerald-200"
                              : "bg-indigo-950/80 hover:bg-indigo-800/80 border border-indigo-400/30 text-cyan-200"
                          }`}
                        >
                          {isCurrentTarget ? "Active Target Role" : "Set as Target Role"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "gaps" && (
          <div className="rounded-2xl glass-panel p-6 md:p-8 space-y-6">
            <div>
              <p className="text-xs uppercase tracking-wider text-cyan-400 font-semibold">Module 4 &bull; Skill-Gap Analyzer</p>
              <h2 className="text-2xl font-bold text-white mt-1">Missing Skills Per Role</h2>
            </div>
            {loadingMatches ? (
              <p className="text-sm text-slate-400">Analyzing skill gaps...</p>
            ) : (
              <div className="space-y-4">
                {matches.map((item) => (
                  <div key={item.role} className="rounded-xl glass-card p-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-white">{item.role}</h3>
                      <span className="text-xs text-cyan-300">{item.missing_skills.length} missing skill(s)</span>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {item.missing_skills.length > 0 ? (
                        item.missing_skills.map((skill) => (
                          <span key={skill} className="rounded-full bg-amber-500/15 border border-amber-400/35 px-3 py-1 text-xs font-medium text-amber-200">{skill}</span>
                        ))
                      ) : (
                        <span className="text-xs text-emerald-400">All core skills matched!</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "graph" && (
          <div className="rounded-2xl glass-panel p-6 md:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-cyan-400 font-semibold">Module 5 &bull; Interactive NetworkX Skill Prerequisite DAG</p>
                <h2 className="text-2xl font-bold text-white mt-1">Click Any Skill Node to Inspect Dependencies</h2>
              </div>
              <div className="flex flex-wrap gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 text-emerald-300"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Mastered</span>
                <span className="inline-flex items-center gap-1.5 text-cyan-300"><span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> Unlocked Next</span>
                <span className="inline-flex items-center gap-1.5 text-slate-400"><span className="w-2.5 h-2.5 rounded-full bg-slate-600" /> Locked</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-8 rounded-xl glass-card p-3 overflow-x-auto">
                <svg viewBox="0 0 960 400" className="w-full min-w-[680px] h-[340px]">
                  <defs>
                    <linearGradient id="edgeActive" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#34d399" />
                      <stop offset="100%" stopColor="#38bdf8" />
                    </linearGradient>
                  </defs>

                  {GRAPH_EDGES.map(([fromId, toId]) => {
                    const from = GRAPH_NODES.find((n) => n.id === fromId)!;
                    const to = GRAPH_NODES.find((n) => n.id === toId)!;
                    const activeEdge = effectiveSkills.includes(fromId);
                    return (
                      <line
                        key={`${fromId}-${toId}`}
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke={activeEdge ? "url(#edgeActive)" : "#334155"}
                        strokeWidth={activeEdge ? 3 : 2}
                        strokeDasharray={activeEdge ? undefined : "6 6"}
                      />
                    );
                  })}

                  {GRAPH_NODES.map((node) => {
                    const owned = effectiveSkills.includes(node.id);
                    const unlocked = !owned && node.prereqs.every((p) => effectiveSkills.includes(p));
                    const isSelected = node.id === selectedNode.id;

                    const fill = owned ? "#064e3b" : unlocked ? "#0c4a6e" : "#0f172a";
                    const stroke = isSelected ? "#f472b6" : owned ? "#34d399" : unlocked ? "#38bdf8" : "#475569";

                    return (
                      <g
                        key={node.id}
                        onClick={() => setSelectedNodeId(node.id)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={node.x - 64}
                          y={node.y - 22}
                          width={128}
                          height={44}
                          rx={12}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isSelected ? 3 : 2}
                        />
                        <text
                          x={node.x}
                          y={node.y + 4}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="12"
                          fontWeight="700"
                        >
                          {node.id}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="lg:col-span-4 rounded-xl glass-card p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-cyan-300 font-semibold">Selected Node</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        nodeIsOwned
                          ? "bg-emerald-500/20 text-emerald-300"
                          : nodeIsUnlocked
                          ? "bg-cyan-500/20 text-cyan-300"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {nodeIsOwned ? <CheckCircle2 className="w-3.5 h-3.5" /> : nodeIsUnlocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      {nodeIsOwned ? "Mastered" : nodeIsUnlocked ? "Ready to Learn" : "Locked"}
                    </span>
                  </div>

                  <h3 className="text-2xl font-extrabold text-white">{selectedNode.id}</h3>
                  <p className="text-xs text-slate-300">{selectedNode.tip}</p>

                  <div className="pt-1 space-y-1 text-xs">
                    <p className="text-slate-400">
                      Estimated Time: <span className="text-white font-semibold">{selectedNode.duration}</span>
                    </p>
                    <p className="text-slate-400">
                      Prerequisites:{" "}
                      <span className="text-fuchsia-300 font-semibold">
                        {selectedNode.prereqs.length > 0 ? selectedNode.prereqs.join(", ") : "None (Entry Skill)"}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => toggleUserSkill(selectedNode.id)}
                  className={`w-full rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                    nodeIsOwned
                      ? "bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 hover:bg-red-500/20 hover:border-red-400/45 hover:text-red-200"
                      : "neon-btn text-white"
                  }`}
                >
                  {nodeIsOwned ? "Remove from Active Skills" : "Add Skill to My Profile"}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === "roadmap" && (
          <div className="rounded-2xl glass-panel p-6 md:p-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-cyan-400 font-semibold">Module 6 &bull; Topological Learning Roadmap</p>
                <h2 className="text-2xl font-bold text-white mt-1">Ordered Learning Plan &amp; Progress</h2>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                {completedSkills.length > 0 && (
                  <button
                    onClick={() => setCompletedSkills([])}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 px-3.5 py-2 text-xs font-semibold text-amber-200 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Completed ({completedSkills.length})
                  </button>
                )}
                <div>
                <label className="block text-xs text-cyan-300/80 mb-1">Select Target Role</label>
                <select
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="rounded-xl bg-[#050922]/90 border border-cyan-400/35 px-3.5 py-2 text-sm text-white focus:border-cyan-300 focus:outline-none"
                >
                  {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              </div>
            </div>

            {loadingRoadmap ? (
              <p className="text-sm text-slate-400">Generating roadmap...</p>
            ) : roadmap && roadmap.steps.length > 0 ? (
              <div className="space-y-3">
                {roadmap.steps.map((item) => {
                  const isDone = completedSkills.includes(item.skill);
                  return (
                    <div
                      key={item.step}
                      className="rounded-xl glass-card p-5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-cyan-300">
                          Step {item.step} &bull; Est. {item.estimated_duration}
                        </span>
                        <h3 className="text-lg font-bold text-white">{item.skill}</h3>
                        <p className="text-xs text-slate-300">Project: {item.suggested_project}</p>
                      </div>

                      <button
                        onClick={() => toggleCompletedSkill(item.skill)}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                          isDone
                            ? "bg-emerald-500/20 border border-emerald-400/45 text-emerald-200"
                            : "neon-btn text-white"
                        }`}
                      >
                        {isDone ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                        {isDone ? "Completed" : "Mark Completed"}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-emerald-400">You already cover the core skills for {targetRole}!</p>
            )}
          </div>
        )}

        {activeTab === "copilot" && (
          <div className="rounded-2xl glass-panel p-6 md:p-8 space-y-6">
            <div>
              <p className="text-xs uppercase tracking-wider text-cyan-400 font-semibold">Module 7 &bull; AI Career Copilot</p>
              <h2 className="text-2xl font-bold text-white mt-1">Career Guidance Assistant</h2>
              <p className="text-slate-300 mt-1 text-sm">
                Grounded on your {effectiveSkills.length} active skills and target role:{" "}
                <span className="text-cyan-300 font-semibold">{targetRole}</span>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  onClick={() => handleAskCopilot(qp)}
                  disabled={askingCopilot}
                  className="rounded-full bg-indigo-950/75 hover:bg-cyan-500/20 border border-indigo-400/35 hover:border-cyan-400/50 px-3.5 py-1.5 text-xs text-cyan-200 transition cursor-pointer"
                >
                  {qp}
                </button>
              ))}
            </div>

            <div className="rounded-xl glass-card p-4 space-y-3 max-h-80 overflow-y-auto">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3.5 text-sm ${
                    msg.sender === "user"
                      ? "bg-gradient-to-r from-blue-600/30 to-purple-600/30 border border-cyan-400/40 text-cyan-50 ml-8"
                      : "bg-[#070d2c]/85 border border-indigo-500/30 text-slate-200 mr-8"
                  }`}
                >
                  <p className="text-[11px] uppercase tracking-wider text-cyan-300/80 mb-1">
                    {msg.sender === "user" ? "You" : "CareerGraph Copilot"}
                  </p>
                  <p>{msg.text}</p>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAskCopilot();
                }}
                placeholder="Ask a question (e.g., What should I learn first? Suggest projects)..."
                className="flex-1 rounded-xl bg-[#050922]/90 border border-indigo-500/35 focus:border-cyan-400 focus:outline-none px-4 py-2.5 text-sm text-slate-100"
              />
              <button
                onClick={() => handleAskCopilot()}
                disabled={askingCopilot}
                className="neon-btn inline-flex items-center gap-2 rounded-xl disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {askingCopilot ? "Thinking..." : "Ask"}
              </button>
            </div>
          </div>
        )}  
      </main>
    </div>
  );
}


