import React, { useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  Cloud,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Download,
  FileSearch,
  Flower2,
  Gauge,
  GraduationCap,
  History,
  LayoutDashboard,
  LaptopMinimal,
  Leaf,
  LoaderCircle,
  LogOut,
  LockKeyhole,
  Mail,
  Menu,
  Plane,
  Rocket,
  Search,
  Settings,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  UploadCloud,
  UserRound,
  WandSparkles,
  X,
  Zap,
  Star,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  analyzeResume,
  getAnalytics,
  getAnalysisHistory as loadAnalysisHistory,
  getCurrentUser,
  getProfile,
  getProfilePhotoUrl,
  getResumeDownloadUrl,
  getResumes,
  getSettings,
  login as loginUser,
  logout as logoutUser,
  matchJobRole,
  register as registerUser,
  saveResumeDraft as saveResumeDraftRequest,
  updateProfile as updateProfileRequest,
  updateSettings,
  uploadProfilePhoto,
} from "./services/api";
import "./App.css";

const navItems = [
  { path: "/", label: "Overview Dashboard", icon: LayoutDashboard },
  { path: "/builder", label: "AI Resume Builder", icon: WandSparkles },
  { path: "/analyzer", label: "Resume Analyzer", icon: FileSearch },
  { path: "/wheel", label: "Career Wheel Analyzer", icon: Target },
  { path: "/matcher", label: "Job Role Matcher", icon: BriefcaseBusiness },
  { path: "/skills", label: "Skills & Learning", icon: GraduationCap },
  { path: "/analytics", label: "Career Analytics", icon: Activity },
  { path: "/history", label: "Resume History", icon: History },
];

const roles = [
  "Software Developer",
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "Python Developer",
  "Data Analyst",
  "AI/ML Engineer",
  "Other",
];

function Logo() {
  return (
    <div className="brand">
      <div className="brand-mark"><Sparkles size={18} /></div>
      <div className="brand-copy">
        <span className="brand-name">Career<span>Lens</span></span>
        <span className="brand-subtitle">Resume Screening System</span>
      </div>
    </div>
  );
}

function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser);
      })
      .catch((error) => {
        if (!active) return;
        if (error.status !== 401) setAuthError(error.message);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => { active = false; };
  }, []);

  const handleAuthenticated = (currentUser) => {
    setUser(currentUser);
    setAuthError("");
    navigate("/");
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
      setUser(null);
      setProfileOpen(false);
      navigate("/login");
    } catch (error) {
      setAuthError(`Could not sign out: ${error.message}`);
    }
  };

  if (authLoading) {
    return <div className="session-loading"><LoaderCircle size={25} /><span>Checking your secure session...</span></div>;
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/register" element={<AuthPage initialMode="register" onAuthenticated={handleAuthenticated} serverError={authError} />} />
        <Route path="*" element={<AuthPage initialMode="login" onAuthenticated={handleAuthenticated} serverError={authError} />} />
      </Routes>
    );
  }

  return (
    <div className={`app-shell ${collapsed ? "is-collapsed" : ""}`}>
      <aside className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-head">
          <Logo />
          <button className="icon-button close-mobile" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? label : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <NavLink to="/profile" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
            <UserRound size={19} /><span>My Profile</span>
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
            <Settings size={19} /><span>Settings</span>
          </NavLink>
          <div className="sidebar-promo">
            <div className="promo-art" aria-hidden="true">
              <Cloud className="promo-cloud" size={20} />
              <Rocket className="promo-rocket" size={23} />
              <Star className="promo-star" size={11} />
            </div>
            <strong>Your Career Journey, Elevated!</strong>
            <button onClick={() => navigate("/skills")}>Explore More <ArrowUpRight size={14} /></button>
          </div>
          <button className="collapse-button" onClick={() => setCollapsed((value) => !value)}>
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            <span>Collapse</span>
          </button>
        </div>
      </aside>

      {mobileOpen && <button className="sidebar-overlay" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div className="topbar-search">
            <Search size={17} />
            <input aria-label="Search" placeholder="Search careers, resumes, skills..." />
            <kbd>⌘ K</kbd>
          </div>
          <div className="topbar-actions">
            <button className="icon-button notification-button" onClick={() => setNotificationsOpen((value) => !value)} aria-label="Notifications">
              <Bell size={19} />
            </button>
            <div className="profile-wrap">
              <button className="profile-button" onClick={() => setProfileOpen((value) => !value)}>
                {user.has_profile_photo
                  ? <img className="avatar profile-photo" src={getProfilePhotoUrl(user.updated_at)} alt="" />
                  : <div className="avatar">{user.full_name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</div>}
                <div className="profile-copy"><strong>{user.full_name}</strong><small>{user.email}</small></div>
                <ChevronDown size={15} />
              </button>
              {profileOpen && (
                <div className="popover profile-popover">
                  <button onClick={() => { navigate("/profile"); setProfileOpen(false); }}><CircleUserRound size={17} /> My profile</button>
                  <button onClick={() => { navigate("/settings"); setProfileOpen(false); }}><Settings size={17} /> Settings</button>
                  <button onClick={handleLogout}><LogOut size={17} /> Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        {notificationsOpen && (
          <div className="popover notification-popover">
            <div className="popover-title"><strong>Notifications</strong><button onClick={() => setNotificationsOpen(false)}><X size={15} /></button></div>
            <div className="notification-item"><div className="notice-icon"><Bell size={16} /></div><div><strong>You’re all caught up</strong><p>Resume and profile milestones appear in your activity as you use the app.</p></div></div>
          </div>
        )}

        <div className="page">
          {authError && <div className="form-error session-error">{authError}<button onClick={() => setAuthError("")} aria-label="Dismiss error"><X size={14} /></button></div>}
          <Routes>
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="/register" element={<Navigate to="/" replace />} />
            <Route path="/" element={<Overview user={user} />} />
            <Route path="/builder" element={<ResumeBuilder user={user} />} />
            <Route path="/analyzer" element={<ResumeAnalyzer />} />
            <Route path="/wheel" element={<CareerWheel />} />
            <Route path="/matcher" element={<JobMatcher />} />
            <Route path="/skills" element={<SkillsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/profile" element={<ProfilePage user={user} onUpdated={setUser} />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

function AuthPage({ initialMode, onAuthenticated, serverError }) {
  const [mode, setMode] = useState(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => setMode(initialMode), [initialMode]);

  const changeMode = (nextMode) => {
    setError("");
    setMode(nextMode);
    navigate(nextMode === "register" ? "/register" : "/login");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (mode === "register" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (mode === "register" && password.length < 10) {
      setError("Use a password with at least 10 characters.");
      return;
    }
    setLoading(true);
    try {
      const result = mode === "register"
        ? await registerUser({ full_name: fullName, email, password })
        : await loginUser({ email, password });
      onAuthenticated(result.user);
    } catch (caught) {
      setError(caught.message || "Unable to authenticate. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-art">
        <div className="auth-brand"><div className="brand-mark"><Sparkles size={18} /></div><div className="brand-copy"><span className="brand-name">Career<span>Lens</span></span><span className="brand-subtitle">Resume Screening System</span></div></div>
        <div className="auth-art-orbit"><div className="auth-art-screen"><LaptopMinimal size={52} /><Sparkles size={18} /></div><BookOpen className="auth-art-book" size={38} /><Flower2 className="auth-art-flower" size={31} /></div>
        <p className="auth-tagline">Dream. Prepare. <span>Achieve.</span></p>
        <p className="auth-art-copy">A calm, clear space to shape your next career chapter.</p>
      </div>
      <section className="auth-card">
        <div className="auth-mobile-brand"><div className="brand-mark"><Sparkles size={18} /></div><div className="brand-copy"><span className="brand-name">Career<span>Lens</span></span><span className="brand-subtitle">Resume Screening System</span></div></div>
        <p className="eyebrow">{mode === "register" ? "CREATE YOUR ACCOUNT" : "WELCOME BACK"}</p>
        <h1>{mode === "register" ? "Start your journey" : "Sign in to CareerLens"}</h1>
        <p className="auth-intro">{mode === "register" ? "Save your career progress securely in your own account." : "Your resume workspace is ready when you are."}</p>
        {serverError && <div className="form-error auth-server-error">{serverError}</div>}
        <form onSubmit={handleSubmit} className="auth-form">
          {mode === "register" && <label>Full name<span className="auth-input"><UserRound size={16} /><input autoComplete="name" required maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" /></span></label>}
          <label>Email address<span className="auth-input"><Mail size={16} /><input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></span></label>
          <label>Password<span className="auth-input"><LockKeyhole size={16} /><input type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={mode === "register" ? 10 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "register" ? "At least 10 characters" : "Your password"} /></span></label>
          {mode === "register" && <label>Confirm password<span className="auth-input"><LockKeyhole size={16} /><input type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter your password again" /></span></label>}
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button auth-submit" disabled={loading}>{loading ? <><span className="spinner" />Please wait...</> : mode === "register" ? "Create account" : "Sign in"}</button>
        </form>
        <p className="auth-switch">{mode === "register" ? "Already have an account?" : "New to CareerLens?"}<button onClick={() => changeMode(mode === "register" ? "login" : "register")}>{mode === "register" ? "Sign in" : "Create an account"}</button></p>
        <p className="auth-security"><LockKeyhole size={13} /> Your account data stays on this local application.</p>
      </section>
    </main>
  );
}

function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p>{description}</p>}</div>
      {action}
    </div>
  );
}

function ScoreRing({ value, label, size = 118 }) {
  const data = [{ name: "Score", value: value || 0 }, { name: "Remaining", value: 100 - (value || 0) }];
  return (
    <div className="score-ring" style={{ width: size, height: size }}>
      <PieChart width={size} height={size}>
        <Pie data={data} dataKey="value" innerRadius="72%" outerRadius="92%" startAngle={90} endAngle={-270} stroke="none">
          <Cell fill="#9a7bd4" /><Cell fill="#efedf7" />
        </Pie>
      </PieChart>
      <div className="score-ring-label"><strong>{value === null || value === undefined ? "N/A" : `${value}%`}</strong><span>{label}</span></div>
    </div>
  );
}

function Overview({ user }) {
  const navigate = useNavigate();
  const [history, setHistory] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [dataError, setDataError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([loadAnalysisHistory(), getResumes()])
      .then(([historyResult, resumeResult]) => {
        if (!active) return;
        setHistory(historyResult.reports);
        setResumes(resumeResult.resumes);
      })
      .catch((error) => {
        if (active) setDataError(error.message);
      });
    return () => { active = false; };
  }, []);
  const latest = history[0] || null;
  const activities = [
    ...history.map((item) => ({
      label: "Resume analyzed successfully",
      createdAt: item.created_at,
      category: "analysis",
    })),
    ...resumes.filter((item) => item.source === "builder").map((item) => ({
      label: "Resume draft saved",
      createdAt: item.created_at,
      category: "resume",
    })),
    ...(user.updated_at > user.created_at
      ? [{ label: "Profile updated", createdAt: user.updated_at, category: "profile" }]
      : []),
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const historyForChart = history.slice().reverse();
  const previousScore = history.length > 1 ? Number(history[1].score) : null;
  const scoreChange = latest && previousScore !== null
    ? Number(latest.score) - previousScore
    : null;
  const trendText = scoreChange === null
    ? "Trend begins after another analysis"
    : `${scoreChange > 0 ? "+" : ""}${scoreChange} pts vs. previous`;
  const quickActions = [
    { title: "Build Resume", text: "Create your next draft", icon: WandSparkles, path: "/builder", tone: "lavender" },
    { title: "Analyze Resume", text: "Get a real match score", icon: UploadCloud, path: "/analyzer", tone: "blue" },
    { title: "Spin Career Wheel", text: "Choose your next focus", icon: Target, path: "/wheel", tone: "peach" },
    { title: "Find Job Match", text: "Explore a target role", icon: BriefcaseBusiness, path: "/matcher", tone: "mint" },
    { title: "View Analytics", text: "See your progress", icon: Activity, path: "/analytics", tone: "pink" },
    { title: "Check History", text: "Revisit past analyses", icon: History, path: "/history", tone: "yellow" },
  ];
  const metrics = [
    { title: "Resume Score", value: latest ? `${latest.score}%` : "—", detail: latest ? "Backend keyword-match score" : "Analyze a resume to get a score", icon: Gauge, tone: "lavender", trend: trendText },
    { title: "ATS Compatibility", value: "Not available", detail: "Not returned by the current backend", icon: FileSearch, tone: "blue", trend: "No ATS endpoint connected" },
    { title: "Career Readiness", value: "Not available", detail: "No readiness score is provided", icon: Zap, tone: "mint", trend: "No readiness endpoint connected" },
    { title: "Job Match Score", value: latest ? `${latest.score}%` : "—", detail: latest ? "For the analyzed job description" : "Analyze against a job description", icon: BriefcaseBusiness, tone: "peach", trend: trendText },
  ];
  const skillSlices = (latest?.matched_keywords || []).map((name, index) => ({
    name,
    value: 1,
    color: ["#7956E8", "#8CCFFF", "#FFC9AD", "#F4A8C6", "#83CBA8", "#F1C95F"][index % 6],
  }));
  const activityIcon = (category) => {
    if (category === "profile") return UserRound;
    if (category === "resume") return WandSparkles;
    return FileSearch;
  };
  return (
    <>
      <section className="welcome-hero">
        <div className="hero-copy">
          <span className="hero-kicker"><Sparkles size={14} /> YOUR CAREER, IN FULL COLOUR</span>
          <h1>Dream. Prepare. <span>Achieve.</span></h1>
          <p>Every big career move starts with one small step. Let’s make yours count.</p>
          <button className="hero-button" onClick={() => navigate("/builder")}>Start building <ChevronRight size={17} /></button>
          <div className="hero-note"><Flower2 size={14} /> Your next chapter is looking bright</div>
        </div>
        <div className="hero-illustration" aria-hidden="true">
          <span className="hero-cloud cloud-one"><Cloud size={38} /></span>
          <span className="hero-cloud cloud-two"><Cloud size={25} /></span>
          <span className="hero-star star-one"><Star size={16} /></span>
          <span className="hero-star star-two"><Sparkles size={20} /></span>
          <span className="hero-star star-three"><Star size={11} /></span>
          <div className="hero-books"><i /><i /><i /><BookOpen size={22} /></div>
          <div className="hero-laptop">
            <div className="laptop-screen">
              <div className="screen-top"><span /><span /><span /></div>
              <div className="screen-content"><div className="screen-avatar"><UserRound size={16} /></div><div><i /><i /><i /></div></div>
              <div className="screen-chart"><span /><span /><span /><span /><span /></div>
            </div>
            <div className="laptop-base" />
          </div>
          <div className="hero-plant"><div className="plant-leaves"><Leaf size={21} /><Leaf size={19} /><Leaf size={17} /></div><div className="plant-pot" /></div>
          <span className="hero-blob blob-peach" />
          <span className="hero-blob blob-blue" />
        </div>
        <span className="hero-flight" aria-hidden="true"><Plane size={18} /></span>
      </section>
      {dataError && <div className="form-error session-error">{dataError}</div>}

      <div className="overview-section-heading">
        <div><p className="eyebrow">YOUR NEXT STEP</p><h2>Make a little progress today</h2></div>
        <span className="section-decoration"><Sparkles size={15} /> Small steps add up</span>
      </div>
      <div className="quick-grid">
        {quickActions.map(({ title, text, icon: Icon, path, tone }) => (
          <button className="quick-card" key={title} onClick={() => navigate(path)}>
            <span className={`quick-icon ${tone}`}><Icon size={20} /></span>
            <span><strong>{title}</strong><small>{text}</small></span>
            <ChevronRight size={18} />
          </button>
        ))}
      </div>
      <div className="metric-grid">
        {metrics.map(({ title, value, detail, icon: Icon, tone, trend }) => (
          <article className={`metric-card metric-${tone}`} key={title}>
            <div className="metric-topline"><span className="metric-icon"><Icon size={19} /></span><span className="metric-title">{title}</span><span className="metric-sparkle"><Sparkles size={15} /></span></div>
            <strong className={`metric-value ${value === "Not available" ? "unavailable" : ""}`}>{value}</strong>
            <p className="metric-detail">{detail}</p>
            <div className={`metric-trend ${scoreChange > 0 && (title === "Resume Score" || title === "Job Match Score") ? "trend-up" : ""}`}>
              {scoreChange !== null && (title === "Resume Score" || title === "Job Match Score")
                ? scoreChange < 0 ? <TrendingDown size={14} /> : <TrendingUp size={14} />
                : <span className="not-connected-dot" />}
              <span>{trend}</span>
            </div>
          </article>
        ))}
      </div>

      <div className="overview-analytics-grid">
        <section className="panel skill-panel">
          <div className="panel-heading"><div><p className="eyebrow">SKILLS OVERVIEW</p><h2>Your matched keywords</h2></div><button className="text-button" onClick={() => navigate("/analyzer")}>View analysis <ArrowUpRight size={14} /></button></div>
          {latest?.matched_keywords?.length ? (
            <div className="skill-overview-content">
              <div className="skills-donut">
                <PieChart width={116} height={116}>
                  <Pie data={skillSlices} dataKey="value" innerRadius="62%" outerRadius="88%" paddingAngle={3} stroke="none">
                    {skillSlices.map((slice) => <Cell key={slice.name} fill={slice.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
                <div className="skills-donut-label"><strong>{latest.matched_keywords.length}</strong><span>matched</span></div>
              </div>
              <div className="skill-legend">{latest.matched_keywords.slice(0, 8).map((skill, index) => <span key={skill}><i style={{ backgroundColor: skillSlices[index].color }} />{skill}</span>)}</div>
            </div>
          ) : <div className="empty-inline"><div className="empty-art"><BookOpen size={25} /><Sparkles size={13} /></div><p>Upload a resume to see keywords matched to your target role.</p><button className="text-button" onClick={() => navigate("/analyzer")}>Analyze a resume <ChevronRight size={14} /></button></div>}
        </section>
        <section className="panel growth-panel">
          <div className="panel-heading"><div><p className="eyebrow">CAREER GROWTH</p><h2>Match score journey</h2></div><span className="chart-period"><TrendingUp size={13} /> Real analyses</span></div>
          {historyForChart.length > 1 ? (
            <div className="growth-chart">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 158 }}>
                <AreaChart data={historyForChart.map((item, index) => ({ run: `#${index + 1}`, score: Number(item.score) }))} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs><linearGradient id="growthFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9b7bf0" stopOpacity={0.28} /><stop offset="100%" stopColor="#9b7bf0" stopOpacity={0.02} /></linearGradient></defs>
                  <CartesianGrid stroke="#eeeaf8" strokeDasharray="4 5" vertical={false} />
                  <XAxis dataKey="run" tickLine={false} axisLine={false} tick={{ fill: "#918ba4", fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fill: "#918ba4", fontSize: 10 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="score" stroke="#7956E8" strokeWidth={3} fill="url(#growthFill)" activeDot={{ r: 5, fill: "#7956E8", stroke: "white", strokeWidth: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="growth-empty"><div className="growth-empty-art"><TrendingUp size={23} /><Star size={12} /></div><strong>{historyForChart.length === 1 ? "Your first checkpoint is in!" : "Your progress story starts here"}</strong><p>{historyForChart.length === 1 ? "Run another analysis to see your score trend over time." : "Complete resume analyses to build a real career growth graph."}</p></div>
          )}
        </section>
      </div>
      <div className="activity-and-promo">
        <section className="panel activity-panel">
          <div className="panel-heading"><div><p className="eyebrow">LITTLE WINS</p><h2>Recent activity</h2></div><span className="activity-flower"><Flower2 size={18} /></span></div>
          {activities.length ? (
            <div className="activity-timeline">
              {activities.slice(0, 4).map((item, index) => {
                const Icon = activityIcon(item.category);
                return <div className={`timeline-item timeline-tone-${index % 4}`} key={`${item.createdAt}-${index}`}><span className="timeline-icon"><Icon size={15} /></span><div><strong>{item.label}</strong><small>{new Date(item.createdAt).toLocaleString()}</small></div><span className="timeline-check">✓</span></div>;
              })}
            </div>
          ) : latest ? (
            <div className="activity-timeline"><div className="timeline-item timeline-tone-0"><span className="timeline-icon"><FileSearch size={15} /></span><div><strong>Resume analyzed successfully</strong><small>{latest.createdAt ? new Date(latest.createdAt).toLocaleString() : "Latest saved backend analysis"}</small></div><span className="timeline-check">✓</span></div><p className="activity-hint">Your next wins will show up here as you build and update your profile.</p></div>
          ) : (
            <div className="empty-inline activity-empty"><div className="empty-art"><Flower2 size={24} /><Sparkles size={13} /></div><p>Your milestones will bloom here as you analyze a resume, save a draft, or update your profile.</p><button className="text-button" onClick={() => navigate("/builder")}>Take your first step <ChevronRight size={14} /></button></div>
          )}
        </section>
        <section className="career-note-card">
          <span className="note-spark note-spark-one"><Sparkles size={14} /></span>
          <span className="note-spark note-spark-two"><Star size={12} /></span>
          <div className="note-art"><BookOpen size={25} /><Leaf size={21} /></div>
          <p className="eyebrow">A GENTLE REMINDER</p>
          <h2>Big things grow from small steps.</h2>
          <p>Pick one skill, one project, or one resume improvement to focus on today.</p>
          <button onClick={() => navigate("/skills")}>Explore learning ideas <ArrowUpRight size={15} /></button>
        </section>
      </div>
    </>
  );
}

function ResumeAnalyzer() {
  const [resume, setResume] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadAnalysisHistory()
      .then(({ reports }) => {
        if (active && reports.length) setResult(reports[0]);
      })
      .catch((caught) => {
        if (active) setError(caught.message);
      });
    return () => { active = false; };
  }, []);

  const handleDrop = (event) => {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) setResume(file);
  };

  const handleAnalyze = async (event) => {
    event.preventDefault();
    setError("");
    if (!resume) return setError("Please upload a resume first.");
    if (!jobDescription.trim()) return setError("Please enter a job description.");
    setLoading(true);
    try {
      const data = await analyzeResume(resume, jobDescription);
      setResult(data);
    } catch (caught) {
      setError(caught.message || "Unable to reach the backend.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageHeading eyebrow="REAL-TIME BACKEND" title="Resume Analyzer" description="Upload a PDF or image and compare it with a job description using the connected FastAPI service." />
      <div className="analyzer-layout">
        <form className="panel analyzer-form" onSubmit={handleAnalyze}>
          <div className="section-label"><span>1</span><div><strong>Upload resume</strong><small>PDF or image, based on backend support</small></div></div>
          <label className={`dropzone ${resume ? "has-file" : ""}`} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
            <input type="file" accept=".pdf,image/*" onChange={(event) => setResume(event.target.files?.[0] || null)} />
            <span className="drop-icon"><UploadCloud size={24} /></span>
            <strong>{resume ? resume.name : "Drop your resume here"}</strong>
            <small>{resume ? `${Math.round(resume.size / 1024)} KB selected` : "or click to browse files"}</small>
          </label>
          <div className="section-label"><span>2</span><div><strong>Job description</strong><small>The backend calculates keyword overlap</small></div></div>
          <textarea rows="7" value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} placeholder="Paste the role requirements and job description..." />
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button full" disabled={loading}>{loading ? <><span className="spinner" />Analyzing...</> : <><Sparkles size={17} />Analyze resume</>}</button>
        </form>
        <section className="analysis-results">
          {result ? (
            <>
              <div className="result-hero panel">
                <ScoreRing value={Math.round(result.score)} label="match score" size={150} />
                <div><p className="eyebrow">BACKEND RESULT</p><h2>{result.filename || "Resume analysis"}</h2><p>{result.experience_years} years of experience pattern detected</p><small className="scoring-method">{result.scoring_method}</small></div>
              </div>
              <div className="result-grid">
                <div className="panel mini-result"><div className="mini-icon purple"><Gauge size={18} /></div><div><small>Overall score</small><strong>{result.score}%</strong></div></div>
                <div className="panel mini-result"><div className="mini-icon blue"><Activity size={18} /></div><div><small>Experience</small><strong>{result.experience_years} yrs</strong></div></div>
              </div>
              <div className="panel keyword-panel"><div className="panel-heading"><div><p className="eyebrow">KEYWORD ANALYSIS</p><h2>Matched keywords</h2></div></div><div className="chip-cloud">{result.matched_keywords?.length ? result.matched_keywords.map((item) => <span className="skill-chip" key={item}>{item}</span>) : <p className="muted">No matching keywords returned.</p>}</div><h3 className="subsection-title">Missing job-description keywords</h3><div className="chip-cloud">{result.missing_keywords?.length ? result.missing_keywords.map((item) => <span className="match-chip missing" key={item}>{item}</span>) : <p className="muted">No missing keyword data returned.</p>}</div></div>
              {result.resume_preview && <div className="panel preview-panel"><div className="panel-heading"><div><p className="eyebrow">EXTRACTED TEXT</p><h2>Resume preview</h2></div></div><pre>{result.resume_preview}</pre></div>}
            </>
          ) : (
            <div className="panel analysis-empty"><div className="empty-orb"><FileSearch size={34} /></div><h2>Ready for your first analysis</h2><p>The backend will return a match score, matched keywords, experience estimate, and text preview.</p></div>
          )}
        </section>
      </div>
    </>
  );
}

function ResumeBuilder({ user }) {
  const [step, setStep] = useState(0);
  const [role, setRole] = useState("");
  const [customRole, setCustomRole] = useState("");
  const [form, setForm] = useState({
    name: user.full_name, email: user.email, phone: user.phone, location: user.location, linkedin: "", github: "", portfolio: "",
    college: "", degree: "", branch: "", graduationYear: "", cgpa: "",
    programmingLanguages: "", technicalSkills: "", frameworks: "", tools: "", softSkills: "",
    experience: "", projects: "", certifications: "", achievements: "", objective: "",
  });
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [savedDraft, setSavedDraft] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const steps = ["Career focus", "Personal", "Education", "Skills", "Experience", "Projects", "More details"];
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const saveDraft = async () => {
    const selectedRole = role === "Other" ? customRole.trim() : role;
    if (!selectedRole) {
      setSaveError("Choose a career role before saving your resume.");
      setStep(0);
      return;
    }
    if (!form.name.trim() || !form.email.trim()) {
      setSaveError("Add your full name and email before saving the resume.");
      setStep(1);
      return;
    }
    setSaving(true);
    setSaveError("");
    setSaveMessage("");
    try {
      const saved = await saveResumeDraftRequest(selectedRole, form);
      setSavedDraft(saved);
      setSaveMessage("Resume draft saved to your account. PDF generation is not supported by the current backend.");
    } catch (error) {
      setSaveError(error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <PageHeading eyebrow="ROLE-FIRST WORKFLOW" title="AI Resume Builder" description="Build a polished first draft, then use the analyzer to test it against a real job description." />
      <div className="builder-layout">
        <aside className="builder-progress panel">
          {steps.map((item, index) => <button key={item} className={index === step ? "active" : index < step ? "done" : ""} onClick={() => setStep(index)}><span>{index < step ? "✓" : index + 1}</span><strong>{item}</strong></button>)}
        </aside>
        <section className="builder-form panel">
          {step === 0 && <><p className="eyebrow">STEP 1 OF 7</p><h2>What role are you preparing for?</h2><div className="role-grid">{roles.map((item) => <button className={role === item ? "selected" : ""} key={item} onClick={() => setRole(item)}>{item}</button>)}</div>{role === "Other" && <label className="role-custom-input">Your target role<input value={customRole} onChange={(event) => setCustomRole(event.target.value)} placeholder="Enter a job title" maxLength={120} /></label>}</>}
          {step === 1 && <><p className="eyebrow">STEP 2 OF 7</p><h2>Personal information</h2><div className="form-grid"><label>Full name<input value={form.name} onChange={(e) => update("name", e.target.value)} maxLength={120} /></label><label>Email<input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} /></label><label>Phone<input value={form.phone} onChange={(e) => update("phone", e.target.value)} /></label><label>Location<input value={form.location} onChange={(e) => update("location", e.target.value)} /></label><label>LinkedIn<input value={form.linkedin} onChange={(e) => update("linkedin", e.target.value)} /></label><label>GitHub<input value={form.github} onChange={(e) => update("github", e.target.value)} /></label><label>Portfolio website<input value={form.portfolio} onChange={(e) => update("portfolio", e.target.value)} /></label></div></>}
          {step === 2 && <><p className="eyebrow">STEP 3 OF 7</p><h2>Education</h2><div className="form-grid"><label>College / University<input value={form.college} onChange={(e) => update("college", e.target.value)} /></label><label>Degree<input value={form.degree} onChange={(e) => update("degree", e.target.value)} /></label><label>Branch<input value={form.branch} onChange={(e) => update("branch", e.target.value)} /></label><label>Graduation year<input type="number" min="1950" max="2100" value={form.graduationYear} onChange={(e) => update("graduationYear", e.target.value)} /></label><label>CGPA or percentage<input value={form.cgpa} onChange={(e) => update("cgpa", e.target.value)} /></label></div></>}
          {step === 3 && <><p className="eyebrow">STEP 4 OF 7</p><h2>Skills</h2><div className="form-grid"><label>Programming languages<textarea rows="3" value={form.programmingLanguages} onChange={(e) => update("programmingLanguages", e.target.value)} placeholder="Python, JavaScript..." /></label><label>Technical skills<textarea rows="3" value={form.technicalSkills} onChange={(e) => update("technicalSkills", e.target.value)} /></label><label>Frameworks<textarea rows="3" value={form.frameworks} onChange={(e) => update("frameworks", e.target.value)} /></label><label>Tools<textarea rows="3" value={form.tools} onChange={(e) => update("tools", e.target.value)} /></label><label>Soft skills<textarea rows="3" value={form.softSkills} onChange={(e) => update("softSkills", e.target.value)} /></label></div></>}
          {step === 4 && <><p className="eyebrow">STEP 5 OF 7</p><h2>Experience</h2><label>Internships, work experience, responsibilities, and achievements<textarea rows="9" value={form.experience} onChange={(e) => update("experience", e.target.value)} placeholder="Company, role, responsibilities, measurable outcomes..." /></label></>}
          {step === 5 && <><p className="eyebrow">STEP 6 OF 7</p><h2>Projects</h2><label>Project names, descriptions, technologies, and contributions<textarea rows="9" value={form.projects} onChange={(e) => update("projects", e.target.value)} placeholder="Project name, what you built, technologies, and impact..." /></label></>}
          {step === 6 && <><p className="eyebrow">STEP 7 OF 7</p><h2>More details</h2><label>Career objective<textarea rows="3" value={form.objective} onChange={(e) => update("objective", e.target.value)} /></label><div className="form-grid"><label>Certifications<textarea rows="3" value={form.certifications} onChange={(e) => update("certifications", e.target.value)} /></label><label>Achievements and activities<textarea rows="3" value={form.achievements} onChange={(e) => update("achievements", e.target.value)} /></label></div></>}
          {saveError && <div className="form-error">{saveError}</div>}
          {saveMessage && <div className="success-message">{saveMessage}</div>}
          <div className="form-actions"><button className="secondary-button" disabled={step === 0 || saving} onClick={() => setStep((value) => value - 1)}>Back</button>{step < 6 ? <button className="primary-button" onClick={() => setStep((value) => value + 1)}>Continue <ChevronRight size={16} /></button> : <button className="primary-button" onClick={saveDraft} disabled={saving}>{saving ? "Saving..." : <><Download size={16} />Save draft</>}</button>}</div>
        </section>
      </div>
      {savedDraft && <div className="builder-saved-card panel"><div><p className="eyebrow">SAVED TO YOUR ACCOUNT</p><strong>Draft ID {savedDraft.id}</strong></div><button className="secondary-button" onClick={() => setPreviewOpen((open) => !open)}>{previewOpen ? "Hide preview" : "Preview resume"}</button></div>}
      {previewOpen && savedDraft && <ResumePreview role={role === "Other" ? customRole : role} details={form} />}
    </>
  );
}

function ResumePreview({ role, details }) {
  const sections = [
    ["Objective", details.objective],
    ["Education", [details.degree, details.branch, details.college, details.graduationYear, details.cgpa].filter(Boolean).join(" · ")],
    ["Skills", [details.programmingLanguages, details.technicalSkills, details.frameworks, details.tools, details.softSkills].filter(Boolean).join(" · ")],
    ["Experience", details.experience],
    ["Projects", details.projects],
    ["Certifications & Achievements", [details.certifications, details.achievements].filter(Boolean).join("\n")],
  ].filter(([, content]) => content);
  return (
    <section className="resume-preview panel">
      <div className="resume-preview-toolbar"><div><p className="eyebrow">RESUME PREVIEW</p><p className="muted">Use your browser’s print dialog to save this draft as PDF.</p></div><button className="primary-button" onClick={() => window.print()}><Download size={15} />Print / Save PDF</button></div>
      <article className="resume-paper">
        <h1>{details.name || "Your Name"}</h1>
        <p className="resume-role">{role}</p>
        <p>{[details.email, details.phone, details.location, details.linkedin, details.github, details.portfolio].filter(Boolean).join(" · ")}</p>
        {sections.length ? sections.map(([title, content]) => <section key={title}><h2>{title}</h2><p>{content}</p></section>) : <p className="muted">Add resume information in the steps above to fill out this preview.</p>}
      </article>
    </section>
  );
}

const wheelCategories = ["Technical Skills", "Communication", "Projects", "Education", "Experience", "Certifications", "Resume Quality", "Job Readiness"];
function CareerWheel() {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [selected, setSelected] = useState(null);
  const [latest, setLatest] = useState(null);
  useEffect(() => {
    let active = true;
    loadAnalysisHistory()
      .then(({ reports }) => { if (active) setLatest(reports[0] || null); })
      .catch(() => { if (active) setLatest(null); });
    return () => { active = false; };
  }, []);
  const spin = () => {
    if (spinning) return;
    setSpinning(true);
    const index = Math.floor(Math.random() * wheelCategories.length);
    const next = rotation + 1440 + (360 - index * 45);
    setRotation(next);
    window.setTimeout(() => { setSelected(wheelCategories[index]); setSpinning(false); }, 1800);
  };
  return (
    <>
      <PageHeading eyebrow="GUIDED ASSESSMENT" title="Career Wheel" description="Spin for a focused review. Categories are guided prompts—not backend-generated scores." />
      <div className="wheel-layout">
        <div className="wheel-stage">
          <div className="wheel-pointer" />
          <div className="career-wheel" style={{ transform: `rotate(${rotation}deg)` }}>
            {wheelCategories.map((item, index) => <div className={`wheel-slice slice-${index}`} key={item}><span>{item}</span></div>)}
          </div>
          <button className="spin-button" onClick={spin} disabled={spinning}>{spinning ? "Spinning" : "SPIN"}</button>
        </div>
        <section className="panel wheel-result">
          <p className="eyebrow">CURRENT FOCUS</p>
          {selected ? <><h2>{selected}</h2><div className="guided-score"><span>{latest ? "General resume match (not category-specific)" : "No AI score available"}</span><strong>{latest ? `${latest.score}%` : "N/A"}</strong></div><p className="scoring-method">{latest?.scoring_method}</p><h3>How to improve</h3><ul><li>Review this category against the target job description.</li><li>Add measurable evidence and role-specific keywords.</li><li>Re-run the Resume Analyzer after making changes.</li></ul></> : <><div className="empty-orb"><Target size={30} /></div><h2>Spin to choose a focus</h2><p>This guided experience helps you decide what to improve. It does not invent an AI category score.</p></>}
        </section>
      </div>
    </>
  );
}

function JobMatcher() {
  const [role, setRole] = useState("Frontend Developer");
  const [match, setMatch] = useState(null);
  const [matchError, setMatchError] = useState("");
  useEffect(() => {
    let active = true;
    setMatchError("");
    matchJobRole(role)
      .then((result) => { if (active) setMatch(result); })
      .catch((error) => { if (active) setMatchError(error.message); });
    return () => { active = false; };
  }, [role]);
  const required = match?.required_skills || [];
  const matched = match?.matching_skills || [];
  const missing = match?.missing_skills || [];
  return (
    <>
      <PageHeading eyebrow="GUIDED MATCHING" title="Job Role Matcher" description="Compare role keywords with matched resume keywords. Results are derived from frontend inputs and available backend output." />
      <div className="matcher-layout">
        <section className="panel matcher-controls"><label>Preferred role<select value={role} onChange={(e) => setRole(e.target.value)}><option>Software Developer</option><option>Frontend Developer</option><option>Backend Developer</option><option>Full Stack Developer</option><option>Python Developer</option><option>Data Analyst</option><option>AI/ML Engineer</option></select></label><div className="compatibility"><ScoreRing value={match?.compatibility_score ?? null} label="compatibility" size={140} /></div><p className="muted">Rule-based skill overlap from your latest saved analysis.</p></section>
        <section className="panel match-list"><div className="panel-heading"><div><p className="eyebrow">SKILL COMPARISON</p><h2>{role}</h2></div></div>{matchError && <div className="form-error">{matchError}</div>}<div className="match-columns"><div><h3>Matching skills</h3>{matched.length ? matched.map((item) => <span className="match-chip good" key={item}>{item}</span>) : <p className="muted">{match?.compatibility_score === null ? "Analyze a resume to compare your skills." : "No direct matches found."}</p>}</div><div><h3>Missing skills</h3>{required.length ? missing.map((item) => <span className="match-chip missing" key={item}>{item}</span>) : <p className="muted">Role skill requirements are loading.</p>}</div></div><p className="scoring-method">{match?.scoring_method}</p></section>
      </div>
    </>
  );
}

function SkillsPage() {
  const [latest, setLatest] = useState(null);
  useEffect(() => {
    let active = true;
    loadAnalysisHistory()
      .then(({ reports }) => { if (active) setLatest(reports[0] || null); })
      .catch(() => { if (active) setLatest(null); });
    return () => { active = false; };
  }, []);
  const skills = latest?.matched_keywords?.slice(0, 10) || [];
  return (
    <>
      <PageHeading eyebrow="DEVELOPMENT PLAN" title="Skills & Learning" description="Prioritize your development using current backend matches and the role skills you select." />
      <div className="skills-layout">
        <section className="panel"><div className="panel-heading"><div><p className="eyebrow">CURRENT PROFILE</p><h2>Current technical skills</h2></div></div>{skills.length ? <div className="chip-cloud">{skills.map((item) => <span className="skill-chip" key={item}>{item}</span>)}</div> : <div className="empty-inline"><GraduationCap size={22} /><p>Run Resume Analyzer to detect current skill keywords.</p></div>}</section>
        <section className="panel"><div className="panel-heading"><div><p className="eyebrow">NEXT STEPS</p><h2>Learning priorities</h2></div></div><div className="priority-list"><div><span>1</span><div><strong>Strengthen role-specific evidence</strong><p>Build one measurable project for each priority skill.</p></div></div><div><span>2</span><div><strong>Close resume section gaps</strong><p>Add clear education, experience, projects, and skills sections.</p></div></div><div><span>3</span><div><strong>Re-analyze your updated resume</strong><p>Use the existing FastAPI endpoint to compare your next draft.</p></div></div></div></section>
      </div>
    </>
  );
}

function AnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [latest, setLatest] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([getAnalytics(), loadAnalysisHistory()])
      .then(([analyticsResult, historyResult]) => {
        if (!active) return;
        setAnalytics(analyticsResult);
        setLatest(historyResult.reports[0] || null);
      })
      .catch((caught) => { if (active) setError(caught.message); });
    return () => { active = false; };
  }, []);
  const chartData = (analytics?.history || []).map((item, index) => ({
    name: `Run ${index + 1}`,
    score: item.score,
  }));
  const keywordData = (latest?.matched_keywords || []).slice(0, 6).map((item) => ({
    name: item,
    value: 1,
  }));
  return (
    <>
      <PageHeading eyebrow="PERFORMANCE" title="Career Analytics" description="Analytics are based on saved backend reports for your account." />
      {error && <div className="form-error">{error}</div>}
      <div className="analytics-metrics"><div className="panel"><small>Latest resume score</small><strong>{latest ? `${latest.score}%` : "—"}</strong></div><div className="panel"><small>Latest experience</small><strong>{latest ? `${latest.experience_years} yrs` : "—"}</strong></div><div className="panel"><small>Saved analyses</small><strong>{analytics?.analysis_count ?? "—"}</strong></div></div>
      <div className="analytics-grid">
        <section className="panel">
          <div className="panel-heading">
            <div><p className="eyebrow">PROGRESS OVER TIME</p><h2>Resume match history</h2></div>
          </div>
          {chartData.length ? (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 250 }}>
                <AreaChart data={chartData}>
                  <defs><linearGradient id="areaColor" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#9a7bd4" stopOpacity={0.35}/><stop offset="95%" stopColor="#9a7bd4" stopOpacity={0}/></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Area type="monotone" dataKey="score" stroke="#8b6bc3" fill="url(#areaColor)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-inline"><Activity size={22} /><p>No historical scores are available yet.</p></div>
          )}
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div><p className="eyebrow">LATEST MATCHED KEYWORDS</p><h2>Keyword entries</h2></div>
          </div>
          {keywordData.length ? (
            <>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 250 }}>
                  <BarChart data={keywordData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" />
                    <YAxis hide allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#a78bfa" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="scoring-method">Each matched keyword is shown as one entry; the backend does not provide frequency weights.</p>
            </>
          ) : (
            <div className="empty-inline"><Search size={22} /><p>Analyze a resume to see matched keyword entries.</p></div>
          )}
        </section>
      </div>
    </>
  );
}

function HistoryPage() {
  const [history, setHistory] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([loadAnalysisHistory(), getResumes()])
      .then(([historyResult, resumeResult]) => {
        if (!active) return;
        setHistory(historyResult.reports);
        setResumes(resumeResult.resumes);
      })
      .catch((caught) => { if (active) setError(caught.message); });
    return () => { active = false; };
  }, []);
  return (
    <>
      <PageHeading eyebrow="ACCOUNT HISTORY" title="Resume History" description="Uploaded resumes, saved drafts, and analysis reports from your account." />
      {error && <div className="form-error">{error}</div>}
      {history.length ? <div className="history-table panel"><div className="history-row history-head"><span>Resume</span><span>Date</span><span>Score</span><span>Experience</span><span>Matches</span></div>{history.map((item) => <div className="history-row" key={item.id}><span><div className="file-avatar"><FileSearch size={16} /></div><strong>{item.filename || "Resume"}</strong></span><span>{new Date(item.created_at).toLocaleDateString()}</span><span><b className="score-badge">{item.score}%</b></span><span>{item.experience_years} yrs</span><span>{item.matched_keywords?.length || 0} keywords</span></div>)}</div> : <div className="panel history-empty"><History size={32} /><h2>No analysis history yet</h2><p>Reports from your resume analyses will appear here.</p></div>}
      <section className="resume-library panel"><div className="panel-heading"><div><p className="eyebrow">YOUR FILES</p><h2>Saved resumes and drafts</h2></div></div>{resumes.length ? resumes.map((resume) => <div className="library-row" key={resume.id}><span className="file-avatar">{resume.source === "upload" ? <FileSearch size={16} /> : <WandSparkles size={16} />}</span><div><strong>{resume.original_filename}</strong><small>{resume.source === "upload" ? "Uploaded resume" : "Resume builder draft"} · {new Date(resume.created_at).toLocaleDateString()}</small></div>{resume.source === "upload" ? <a className="text-button" href={getResumeDownloadUrl(resume.id)}><Download size={15} /> Download</a> : <span className="muted">Draft saved</span>}</div>) : <div className="empty-inline"><BookOpen size={22} /><p>Resumes you upload or save from the builder will appear here.</p></div>}</section>
    </>
  );
}

function ProfilePage({ user, onUpdated }) {
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [profile, setProfile] = useState(user);
  const [photoVersion, setPhotoVersion] = useState(user.updated_at);
  useEffect(() => {
    let active = true;
    getProfile()
      .then((result) => { if (active) setProfile(result); })
      .catch((error) => { if (active) setPhotoError(error.message); });
    return () => { active = false; };
  }, []);
  const updateProfile = (key, value) => setProfile((current) => ({ ...current, [key]: value }));
  const saveProfile = async () => {
    setSaving(true);
    setPhotoError("");
    try {
      const updated = await updateProfileRequest({
        full_name: profile.full_name,
        phone: profile.phone,
        location: profile.location,
        preferred_field: profile.preferred_field,
      });
      setProfile(updated);
      onUpdated(updated);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    } catch (error) {
      setPhotoError(error.message);
    } finally {
      setSaving(false);
    }
  };
  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoError("");
    if (file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError("Choose a JPEG, PNG, or WebP image no larger than 5 MB.");
      event.target.value = "";
      return;
    }
    try {
      await uploadProfilePhoto(file);
      const updated = await getProfile();
      setProfile(updated);
      setPhotoVersion(Date.now());
      onUpdated(updated);
    } catch (error) {
      setPhotoError(error.message);
    } finally {
      event.target.value = "";
    }
  };
  return (
    <>
      <PageHeading eyebrow="ACCOUNT" title="My Profile" description="Your personal and career information is saved to your account." />
      <div className="profile-layout"><section className="panel profile-card">{profile.has_profile_photo ? <img className="profile-photo-large" src={getProfilePhotoUrl(photoVersion)} alt={`${profile.full_name} profile`} /> : <div className="large-avatar">{profile.full_name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</div>}<h2>{profile.full_name}</h2><p>{profile.email}</p><label className="secondary-button full photo-upload-button">Change photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} /></label></section><section className="panel profile-form"><p className="eyebrow">PERSONAL INFORMATION</p><h2>Profile details</h2><div className="form-grid"><label>Full name<input value={profile.full_name} onChange={(event) => updateProfile("full_name", event.target.value)} maxLength={120} /></label><label>Email<input type="email" value={profile.email} disabled /></label><label>Preferred career field<input value={profile.preferred_field} onChange={(event) => updateProfile("preferred_field", event.target.value)} maxLength={120} /></label><label>Phone<input value={profile.phone} onChange={(event) => updateProfile("phone", event.target.value)} maxLength={40} /></label><label>Location<input value={profile.location} onChange={(event) => updateProfile("location", event.target.value)} maxLength={160} /></label></div>{photoError && <div className="form-error">{photoError}</div>}<button className="primary-button" onClick={saveProfile} disabled={saving}>{saved ? "Saved" : saving ? "Saving..." : "Save profile"}</button></section></div>
    </>
  );
}

function SettingsPage() {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
  const [savingKey, setSavingKey] = useState("");
  useEffect(() => {
    let active = true;
    getSettings()
      .then(({ settings: savedSettings }) => { if (active) setSettings(savedSettings); })
      .catch((caught) => { if (active) setError(caught.message); });
    return () => { active = false; };
  }, []);
  const saveSetting = async (key, value) => {
    setSavingKey(key);
    setError("");
    try {
      const result = await updateSettings({ ...settings, [key]: value });
      setSettings(result.settings);
    } catch (caught) {
      setError(caught.message);
    } finally {
      setSavingKey("");
    }
  };
  return (
    <>
      <PageHeading eyebrow="PREFERENCES" title="Settings" description="Your preferences are saved to your account." />
      {error && <div className="form-error">{error}</div>}
      <div className="settings-layout">
        <section className="panel setting-list">
          <div className="setting-row">
            <div><strong>Email notifications</strong><p>Saved to your account</p></div>
            <label className="toggle">
              <input aria-label="Email notifications" type="checkbox" checked={Boolean(settings?.email_notifications)} disabled={!settings || savingKey === "email_notifications"} onChange={(event) => saveSetting("email_notifications", event.target.checked)} />
              <span />
            </label>
          </div>
          <div className="setting-row">
            <div><strong>Analysis reminders</strong><p>Saved to your account</p></div>
            <label className="toggle">
              <input aria-label="Analysis reminders" type="checkbox" checked={Boolean(settings?.analysis_reminders)} disabled={!settings || savingKey === "analysis_reminders"} onChange={(event) => saveSetting("analysis_reminders", event.target.checked)} />
              <span />
            </label>
          </div>
        </section>
        <section className="panel">
          <p className="eyebrow">INTEGRATION STATUS</p>
          <h2>Backend connection</h2>
          <div className="integration-status"><span /><div><strong>FastAPI service</strong><p>Resume screening, account, profile, and history APIs</p></div></div>
        </section>
      </div>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppShell />
    </BrowserRouter>
  );
}
