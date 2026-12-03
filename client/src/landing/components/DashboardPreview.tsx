import Brand from "./Brand";
import Icon from "./Icon";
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

export default DashboardPreview;
