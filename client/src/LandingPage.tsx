import { useEffect, useState, type ReactNode } from "react";

type IconName = "activity" | "habit" | "target" | "chart" | "orbit" | "spark";

const icons: Record<IconName, ReactNode> = {
  activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
  habit: <><path d="M20 7 10 17l-5-5" /><path d="M21 12a9 9 0 1 1-5.3-8.2" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  chart: <><path d="M3 3v18h18" /><path d="m7 14 4-4 4 3 6-7" /></>,
  orbit: <><circle cx="12" cy="12" r="2" /><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-35 12 12)" /><path d="m19 5 1 2-2 1" /></>,
  spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z" /></>,
};

const features: { icon: IconName; title: string; description: string }[] = [
  { icon: "activity", title: "Smart activity tracking", description: "Bring your days into focus with a clear picture of where your time and energy go." },
  { icon: "habit", title: "Intelligent habit tracking", description: "Build consistency with a gentle view of the routines that move you forward." },
  { icon: "target", title: "Goals that make sense", description: "Turn ambitious plans into milestones you can see, shape, and actually reach." },
  { icon: "chart", title: "Productivity analytics", description: "Spot your best rhythms and understand the patterns behind your progress." },
  { icon: "orbit", title: "What-if life simulator", description: "Explore how small changes today could add up to meaningful outcomes tomorrow." },
  { icon: "spark", title: "Your AI life coach", description: "Get thoughtful, personal suggestions grounded in the life you’re building." },
];

const steps = [
  { number: "01", title: "Track your activities", description: "Capture the moments, habits, and goals that make up your everyday." },
  { number: "02", title: "Understand your patterns", description: "See what gives you momentum—and where your attention tends to go." },
  { number: "03", title: "Simulate your future", description: "Try a different routine and get a glimpse of where it could lead." },
  { number: "04", title: "Improve your decisions", description: "Make your next move with more context, confidence, and intention." },
];

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {icons[name]}
    </svg>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <a className="brand" href="#home" aria-label="LifeOS home">
      <span className="brand-mark" aria-hidden="true"><span /></span>
      {!compact && <span>life<span className="brand-light">os</span></span>}
    </a>
  );
}

function DashboardPreview() {
  return (
    <div className="dashboard-wrap" aria-label="Illustrative LifeOS dashboard preview">
      <div className="dashboard-glow" />
      <div className="dashboard">
        <div className="dash-topbar">
          <div className="dash-brand"><Brand compact /><span>Overview</span></div>
          <span className="preview-label"><span /> Sample data · Preview</span>
          <div className="dash-avatar">JD</div>
        </div>
        <div className="dash-content">
          <div className="dash-heading">
            <div><span className="eyebrow">MONDAY, OCTOBER 21</span><h3>Your week, in focus.</h3></div>
            <span className="week-select">This week <span>⌄</span></span>
          </div>
          <div className="dash-grid">
            <article className="dash-card score-card">
              <div className="card-title">Productivity score <span className="help-dot">?</span></div>
              <div className="score-row"><strong>84</strong><span className="score-unit">/ 100</span><span className="trend">↗ 12%</span></div>
              <div className="score-track"><span /></div>
              <span className="card-caption">You’re finding your rhythm</span>
            </article>
            <article className="dash-card activity-card">
              <div className="card-title">Daily activity <span className="card-meta">Today</span></div>
              <div className="activity-stats"><strong>6h 24m</strong><span>focused time</span></div>
              <div className="activity-bars" aria-hidden="true">
                {[38, 57, 43, 76, 52, 88, 59, 71, 48, 96, 65, 81, 53, 74, 44, 68, 91, 56, 73, 48, 63, 39, 78, 55].map((height, i) => <i key={i} style={{ height: `${height}%` }} />)}
              </div>
              <div className="chart-labels"><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>Now</span></div>
            </article>
            <article className="dash-card goal-card">
              <div className="card-title">Goal progress <span className="card-meta">2 active</span></div>
              <div className="goal-item"><span className="goal-icon violet"><Icon name="target" size={16} /></span><div><strong>Launch portfolio</strong><span>8 of 10 milestones</span><div className="mini-track"><i style={{ width: "80%" }} /></div></div><b>80%</b></div>
              <div className="goal-item"><span className="goal-icon blue"><Icon name="spark" size={16} /></span><div><strong>Read 24 books</strong><span>16 books this year</span><div className="mini-track"><i style={{ width: "67%" }} /></div></div><b>67%</b></div>
            </article>
            <article className="dash-card week-card">
              <div className="card-title">Weekly productivity <span className="card-meta">+8.4% this week</span></div>
              <svg className="week-chart" viewBox="0 0 360 112" role="img" aria-label="Illustrative chart showing productivity rising through the week">
                <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#8b78ff" stopOpacity=".25" /><stop offset="100%" stopColor="#8b78ff" stopOpacity="0" /></linearGradient></defs>
                <path d="M12 82 C38 76 41 54 67 62 S100 76 122 52 S157 66 178 42 S214 55 236 33 S267 47 290 27 S326 35 348 13 V104 H12Z" fill="url(#chartFill)" />
                <path d="M12 82 C38 76 41 54 67 62 S100 76 122 52 S157 66 178 42 S214 55 236 33 S267 47 290 27 S326 35 348 13" fill="none" stroke="#9b88ff" strokeWidth="2.5" />
                {[12, 67, 122, 178, 236, 290, 348].map((x, i) => <circle key={x} cx={x} cy={[82, 62, 52, 42, 33, 27, 13][i]} r="3" fill="#c6bcff" stroke="#191824" strokeWidth="2" />)}
              </svg>
              <div className="chart-labels"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div>
            </article>
            <article className="dash-card habit-card">
              <div className="card-title">Daily habits <span className="card-meta">4 of 5 done</span></div>
              <div className="habit-row"><span className="habit-check">✓</span><span>Morning pages</span><span className="habit-time">8:12 AM</span></div>
              <div className="habit-row"><span className="habit-check">✓</span><span>Move your body</span><span className="habit-time">9:30 AM</span></div>
              <div className="habit-row"><span className="habit-check">✓</span><span>Deep work session</span><span className="habit-time">11:00 AM</span></div>
              <div className="habit-row"><span className="habit-check">✓</span><span>Read for 20 min</span><span className="habit-time">2:45 PM</span></div>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
}

function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  useEffect(() => {
    if (!loginOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLoginOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [loginOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="site-shell" id="home">
      <header className="site-header">
        <nav className="nav-container mx-auto max-w-[1240px] px-6" aria-label="Main navigation">
          <Brand />
          <button className="menu-toggle" type="button" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} aria-controls="primary-nav" onClick={() => setMenuOpen(!menuOpen)}>
            <span /><span />
          </button>
          <div className={`nav-links${menuOpen ? " is-open" : ""}`} id="primary-nav">
            <a href="#features" onClick={closeMenu}>Features</a>
            <a href="#how-it-works" onClick={closeMenu}>How it works</a>
            <a href="#about" onClick={closeMenu}>About</a>
            <div className="nav-actions">
              <button className="login-button" type="button" onClick={() => { setLoginOpen(true); closeMenu(); }}>Log in</button>
              <a className="button button-small button-primary" href="#get-started" onClick={closeMenu}>Get started <span aria-hidden="true">↗</span></a>
            </div>
          </div>
        </nav>
      </header>

      <main>
        <section className="hero-section section-wrap mx-auto max-w-[1240px] px-6" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="announcement"><span className="announcement-dot" /> A clearer view of your life <span aria-hidden="true">↗</span></div>
            <h1 id="hero-title">Your Life.<br /><span>Visualized.</span> Optimized.<br />Simulated.</h1>
            <p className="hero-description">LifeOS transforms your daily activities, habits and goals into actionable insights, helping you understand your present and simulate your future.</p>
            <div className="hero-actions">
              <a className="button button-primary" href="#simulator">Explore LifeOS <span aria-hidden="true">↗</span></a>
              <a className="button button-quiet" href="#features"><span className="play-icon" aria-hidden="true">▶</span> Discover features</a>
            </div>
            <div className="hero-proof"><div className="proof-avatars" aria-hidden="true"><span>J</span><span>M</span><span>A</span><span>+</span></div><span>Designed for your next chapter</span></div>
          </div>
          <DashboardPreview />
          <div className="hero-orb hero-orb-one" aria-hidden="true" />
          <div className="hero-orb hero-orb-two" aria-hidden="true" />
        </section>

        <section className="feature-section section-wrap mx-auto max-w-[1240px] px-6" id="features" aria-labelledby="features-title">
          <div className="section-heading">
            <span className="eyebrow">A LIFE, IN FULL VIEW</span>
            <h2 id="features-title">Everything connects.<br /><span>So do the insights.</span></h2>
            <p>Your habits, time, goals, and choices—brought together in one thoughtful space.</p>
          </div>
          <div className="feature-grid">
            {features.map((feature, i) => (
              <article className="feature-card" key={feature.title}>
                <span className={`feature-icon feature-icon-${i}`}><Icon name={feature.icon} /></span>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <span className="feature-arrow" aria-hidden="true">↗</span>
              </article>
            ))}
          </div>
        </section>

        <section className="process-section" id="how-it-works" aria-labelledby="process-title">
          <div className="section-wrap mx-auto max-w-[1240px] px-6">
            <div className="section-heading process-heading">
              <span className="eyebrow">A LITTLE MORE CLARITY, EVERY DAY</span>
              <h2 id="process-title">From everyday moments<br />to <span>intentional living.</span></h2>
            </div>
            <div className="steps-grid">
              {steps.map((step, i) => (
                <article className="step-card" key={step.number}>
                  <div className="step-top"><span>{step.number}</span>{i < steps.length - 1 && <i aria-hidden="true" />}</div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="simulator-section section-wrap mx-auto max-w-[1240px] px-6" id="simulator" aria-labelledby="simulator-title">
          <div className="sim-copy">
            <span className="eyebrow">MAKE ROOM FOR “WHAT IF?”</span>
            <h2 id="simulator-title">Small shifts.<br /><span>Different futures.</span></h2>
            <p>LifeOS lets you explore possible outcomes before you make a change. See how a little consistency could reshape the bigger picture.</p>
            <a className="text-link" href="#get-started">See how it works <span aria-hidden="true">→</span></a>
          </div>
          <div className="sim-card">
            <div className="sim-card-top"><span className="sim-badge"><Icon name="orbit" size={15} /> LIFE SIMULATOR</span><span className="sim-sample">Illustrative scenario</span></div>
            <h3>What if you studied <span>3 hours</span><br />every day for 90 days?</h3>
            <div className="sim-summary"><div><span>Projected study time</span><strong>270 <small>hours</small></strong></div><div className="sim-change"><span>That’s like</span><strong>11.25 <small>full days</small></strong></div></div>
            <div className="sim-chart-wrap">
              <div className="sim-chart-title"><span>YOUR MOMENTUM, OVER TIME</span><span>90 days <b>⌄</b></span></div>
              <svg className="sim-chart" viewBox="0 0 500 152" role="img" aria-label="Illustrative projected study progress rising over 90 days">
                <defs><linearGradient id="simFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#a28cff" stopOpacity=".32" /><stop offset="100%" stopColor="#a28cff" stopOpacity="0" /></linearGradient></defs>
                {[24, 58, 92, 126].map(y => <line key={y} x1="0" y1={y} x2="500" y2={y} stroke="rgba(255,255,255,.07)" strokeDasharray="3 5" />)}
                <path d="M0 126 C35 120 48 110 75 113 S112 99 140 102 S179 85 208 90 S249 72 278 77 S320 57 350 62 S388 42 418 47 S460 27 500 18 V145 H0Z" fill="url(#simFill)" />
                <path d="M0 126 C35 120 48 110 75 113 S112 99 140 102 S179 85 208 90 S249 72 278 77 S320 57 350 62 S388 42 418 47 S460 27 500 18" fill="none" stroke="#ab97ff" strokeWidth="2.5" />
                <circle cx="500" cy="18" r="5" fill="#c8bcff" stroke="#241d3b" strokeWidth="3" />
              </svg>
              <div className="sim-axis"><span>DAY 1</span><span>DAY 30</span><span>DAY 60</span><span>DAY 90</span></div>
            </div>
            <div className="sim-foot"><span><i /> Consistency compounds</span><span>Example projection, not a prediction</span></div>
          </div>
        </section>

        <section className="coach-section section-wrap mx-auto max-w-[1240px] px-6" id="about" aria-labelledby="coach-title">
          <div className="coach-visual" aria-label="Example LifeOS coaching insight">
            <div className="coach-glow" />
            <div className="coach-card">
              <div className="coach-card-header"><span className="coach-spark"><Icon name="spark" size={17} /></span><div><strong>A note from your LifeOS</strong><span>PERSONAL INSIGHT · SAMPLE</span></div><span className="coach-menu">···</span></div>
              <div className="coach-message">
                <p>You’ve logged <strong>4 focused mornings</strong> this week. Your activity shows you tend to finish deep-work sessions before noon.</p>
                <p>What if you protected that first hour tomorrow for your portfolio?</p>
              </div>
              <div className="coach-context"><span className="context-icon"><Icon name="chart" size={15} /></span><span>Based on fictional sample activity</span><span className="context-dot" /><span>Just a suggestion</span></div>
              <div className="coach-reply"><span>That feels right</span><span>↗</span></div>
            </div>
            <span className="float-note float-note-top"><span>✦</span> Patterns, not pressure</span>
            <span className="float-note float-note-bottom"><span>↗</span> A little more intentional</span>
          </div>
          <div className="coach-copy">
            <span className="eyebrow">A THOUGHTFUL NUDGE, WHEN IT MATTERS</span>
            <h2 id="coach-title">A coach that knows<br /><span>your context.</span></h2>
            <p>LifeOS connects the dots between what you do and what you want. Its AI coach offers grounded suggestions shaped by your goals and patterns—not generic advice.</p>
            <div className="coach-points"><span><i>✓</i> Recommendations rooted in your own patterns</span><span><i>✓</i> Designed to support, never to judge</span></div>
          </div>
        </section>

        <section className="final-cta section-wrap mx-auto max-w-[1240px] px-6" id="get-started" aria-labelledby="cta-title">
          <div className="cta-panel">
            <div className="cta-decoration cta-decoration-one" aria-hidden="true" />
            <div className="cta-decoration cta-decoration-two" aria-hidden="true" />
            <span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span>
            <h2 id="cta-title">Your future is shaped by<br />what you do <span>today.</span></h2>
            <p>Get a clearer view of where you are—and where you could go.</p>
            <a className="button button-primary" href="#how-it-works">Get started <span aria-hidden="true">↗</span></a>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner section-wrap mx-auto max-w-[1240px] px-6">
          <div className="footer-brand"><Brand /><p>A little more clarity for the life you’re building.</p></div>
          <nav className="footer-nav" aria-label="Footer navigation">
            <a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#simulator">Simulator</a><a href="#about">About</a>
          </nav>
          <div className="footer-bottom"><span>© {new Date().getFullYear()} LifeOS. Made for your next chapter.</span><a href="#home">Back to top ↑</a></div>
        </div>
      </footer>

      {loginOpen && (
        <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setLoginOpen(false); }}>
          <section className="login-dialog" role="dialog" aria-modal="true" aria-labelledby="login-title" tabIndex={-1}>
            <button type="button" className="dialog-close" onClick={() => setLoginOpen(false)} aria-label="Close dialog">×</button>
            <Brand />
            <span className="eyebrow">COMING INTO FOCUS</span>
            <h2 id="login-title">Your LifeOS is<br /><span>on the horizon.</span></h2>
            <p>Sign-in will be available when LifeOS opens for early access. Until then, take a look at how it works.</p>
            <a className="button button-primary" href="#how-it-works" onClick={() => setLoginOpen(false)}>Explore how it works <span aria-hidden="true">↗</span></a>
          </section>
        </div>
      )}
    </div>
  );
}

export default LandingPage;
