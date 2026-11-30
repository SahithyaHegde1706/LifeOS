import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AppIcon from "./AppIcon";

const weeklyActivity = [
  { day: "Mon", hours: 5.2 },
  { day: "Tue", hours: 6.8 },
  { day: "Wed", hours: 4.7 },
  { day: "Thu", hours: 7.1 },
  { day: "Fri", hours: 6.2 },
  { day: "Sat", hours: 3.8 },
  { day: "Sun", hours: 5.6 },
];

const schedule = [
  { time: "09:00", title: "Morning pages", detail: "Personal · 20 min", color: "lavender", status: "Done" },
  { time: "10:30", title: "Focus session", detail: "Portfolio · 90 min", color: "blue", status: "Done" },
  { time: "13:00", title: "Weekly planning", detail: "Personal · 45 min", color: "pink", status: "Up next" },
  { time: "15:30", title: "Read a chapter", detail: "Learning · 30 min", color: "green", status: "Later" },
];

const recentActivity = [
  { icon: "check" as const, title: "Morning pages completed", subtitle: "Today at 9:18 AM", color: "activity-lavender" },
  { icon: "clock" as const, title: "Focus session logged", subtitle: "Today at 11:42 AM · 1h 30m", color: "activity-blue" },
  { icon: "goals" as const, title: "Portfolio milestone updated", subtitle: "Yesterday at 4:06 PM", color: "activity-pink" },
];

function DashboardPage() {
  return (
    <div className="dashboard-page">
      <div className="sample-banner"><span className="sample-indicator" /><strong>Sample dashboard</strong><span>This is illustrative data, not a connected account.</span></div>
      <section className="dashboard-welcome" aria-labelledby="welcome-title">
        <div>
          <span className="app-kicker">SAMPLE DAY · OCTOBER 21</span>
          <h2 id="welcome-title">Good morning, Jamie <span aria-hidden="true">✦</span></h2>
          <p>One step at a time. Here’s how your day is taking shape.</p>
        </div>
        <button type="button" className="date-filter">This week <span aria-hidden="true">⌄</span></button>
      </section>

      <section className="metric-grid" aria-label="Sample daily metrics">
        <article className="metric-card">
          <div className="metric-card-header"><span>Productivity score</span><span className="metric-icon metric-violet"><AppIcon name="analytics" size={17} /></span></div>
          <div className="metric-value-row"><strong>84</strong><span className="metric-unit">/ 100</span><span className="metric-trend">↗ 12%</span></div>
          <div className="metric-progress"><span style={{ width: "84%" }} /></div>
          <span className="metric-footnote">Compared to last week</span>
        </article>
        <article className="metric-card">
          <div className="metric-card-header"><span>Tracked today</span><span className="metric-icon metric-blue"><AppIcon name="clock" size={17} /></span></div>
          <div className="metric-value-row"><strong>6h 24m</strong><span className="metric-trend">↗ 48m</span></div>
          <span className="metric-footnote">Across 4 activities</span>
          <div className="metric-segments" aria-label="Focus 3 hours, personal 2 hours, learning 1 hour"><i /><i /><i /><i /></div>
        </article>
        <article className="metric-card">
          <div className="metric-card-header"><span>Habits completed</span><span className="metric-icon metric-green"><AppIcon name="habits" size={17} /></span></div>
          <div className="metric-value-row"><strong>4 <small>/ 5</small></strong><span className="metric-trend metric-neutral">80% today</span></div>
          <div className="habit-dots" aria-label="Four of five habits complete"><i /><i /><i /><i /><i /></div>
          <span className="metric-footnote">You’re building a rhythm</span>
        </article>
        <article className="metric-card">
          <div className="metric-card-header"><span>Active goals</span><span className="metric-icon metric-pink"><AppIcon name="goals" size={17} /></span></div>
          <div className="metric-value-row"><strong>3</strong><span className="metric-trend metric-neutral">On track</span></div>
          <div className="goal-avatars" aria-label="Three active goals"><span>PF</span><span>RD</span><span>WL</span><span>+2</span></div>
          <span className="metric-footnote">2 milestones this week</span>
        </article>
      </section>

      <section className="dashboard-main-grid" aria-label="Activity and daily overview">
        <article className="app-panel weekly-panel">
          <div className="panel-heading">
            <div><h3>Weekly activity</h3><p>Your tracked hours at a glance</p></div>
            <span className="panel-sample-tag">SAMPLE</span>
          </div>
          <div className="weekly-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyActivity} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#9b83ff" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#9b83ff" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,.07)" strokeDasharray="3 5" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#85818f", fontSize: 11 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#777381", fontSize: 10 }} tickFormatter={(value: number) => `${value}h`} domain={[0, 8]} />
                <Tooltip
                  contentStyle={{ background: "#1b1923", border: "1px solid rgba(255,255,255,.12)", borderRadius: 8, color: "#f3f1fa", fontSize: 12 }}
                  labelStyle={{ color: "#aaa5b7" }}
                  formatter={(value) => [`${value} hours`, "Tracked"]}
                />
                <Area type="monotone" dataKey="hours" stroke="#a18bff" strokeWidth={2.5} fill="url(#activityFill)" activeDot={{ r: 5, fill: "#c5b8ff", stroke: "#17151e", strokeWidth: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-summary"><span><i /> Focus time</span><strong>38h 42m <small>this week</small></strong></div>
        </article>

        <article className="app-panel schedule-panel">
          <div className="panel-heading"><div><h3>Today’s schedule</h3><p>A gentle plan for your day</p></div><button className="panel-text-action" type="button">View calendar <AppIcon name="arrow" size={13} /></button></div>
          <div className="schedule-list">
            {schedule.map((item) => (
              <div className="schedule-item" key={item.time}>
                <span className="schedule-time">{item.time}</span>
                <span className={`schedule-marker marker-${item.color}`} />
                <div className="schedule-detail"><strong>{item.title}</strong><span>{item.detail}</span></div>
                <span className={`schedule-status${item.status === "Up next" ? " status-next" : ""}`}>{item.status}</span>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="app-panel recent-panel" aria-labelledby="recent-title">
        <div className="panel-heading"><div><h3 id="recent-title">Recent activity</h3><p>A few things you’ve been up to</p></div><button className="panel-text-action" type="button">See all <AppIcon name="arrow" size={13} /></button></div>
        <div className="recent-list">
          {recentActivity.map((item) => (
            <div className="recent-item" key={item.title}>
              <span className={`recent-icon ${item.color}`}><AppIcon name={item.icon} size={16} /></span>
              <div><strong>{item.title}</strong><span>{item.subtitle}</span></div>
              <span className="recent-sample">Sample</span>
            </div>
          ))}
        </div>
      </section>
      <p className="dashboard-disclaimer">All metrics, activities, and goals shown here are sample data for preview purposes.</p>
    </div>
  );
}

export default DashboardPage;
