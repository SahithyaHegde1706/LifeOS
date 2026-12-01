import AppIcon from "./AppIcon";

const dailySummary = [
  { label: "Tasks completed", value: "4 of 6", icon: "check" as const, color: "violet" },
  { label: "Habits complete", value: "3 of 5", icon: "habits" as const, color: "green" },
  { label: "Productive time", value: "5h 20m", icon: "clock" as const, color: "blue" },
  { label: "Goal progress", value: "68%", icon: "goals" as const, color: "pink" },
];

const recommendations = [
  {
    category: "Productivity",
    icon: "activities" as const,
    title: "Protect a little uninterrupted time",
    explanation: "Your sample schedule has a clear opening before lunch. A focused block there could help you move your portfolio forward.",
    action: "Try a 45-minute focus session",
    color: "violet",
  },
  {
    category: "Habits",
    icon: "habits" as const,
    title: "Make the habit easier to return to",
    explanation: "The sample reading habit has been less consistent lately. Connecting it to a routine you already keep can reduce the friction.",
    action: "Pair reading with your evening wind-down",
    color: "green",
  },
  {
    category: "Learning",
    icon: "analytics" as const,
    title: "Turn learning into a small daily practice",
    explanation: "Short, regular sessions tend to fit more easily into a busy week than one long catch-up session.",
    action: "Set aside 20 minutes for course notes",
    color: "blue",
  },
  {
    category: "Goals",
    icon: "goals" as const,
    title: "Give your next milestone a clear first step",
    explanation: "Your portfolio goal is progressing. Breaking the next milestone into one concrete action can make it easier to begin.",
    action: "Write a first draft of one project story",
    color: "pink",
  },
];

const goalSuggestions = [
  { title: "Build my portfolio", progress: 68, suggestion: "Choose one project story to outline next." },
  { title: "Finish a UX course", progress: 52, suggestion: "Schedule two short study blocks this week." },
  { title: "Run my first 10K", progress: 82, suggestion: "Keep the next training step gradual and repeatable." },
];

const habitInsights = [
  { name: "Morning movement", consistency: 86, note: "A strong routine to build around" },
  { name: "Daily planning", consistency: 78, note: "Most consistent on weekdays" },
  { name: "Read 20 pages", consistency: 54, note: "Could use a more reliable cue" },
];

const prompts = [
  "How can I make today feel more focused?",
  "What is one small step for my portfolio?",
  "How can I get back into my reading habit?",
];

function CoachPage() {
  return (
    <div className="coach-page">
      <div className="coach-preview-notice">
        <span className="sample-indicator" />
        <strong>Illustrative coach preview</strong>
        <span>Examples use fictional sample data; nothing here reads your actual records.</span>
      </div>

      <header className="coach-page-heading">
        <div>
          <span className="app-kicker">THOUGHTFUL GUIDANCE, GROUNDED IN YOUR GOALS</span>
          <h2>AI Life Coach</h2>
          <p>Reflect on your routines, find a next step, and keep moving at your own pace.</p>
        </div>
        <span className="coach-preview-badge"><AppIcon name="spark" size={14} /> Preview</span>
      </header>

      <section className="coach-daily-section" aria-labelledby="coach-daily-title">
        <div className="coach-section-heading">
          <div><span className="app-kicker">A SAMPLE SNAPSHOT</span><h3 id="coach-daily-title">Your day, in perspective</h3></div>
          <span className="coach-sample-tag">ILLUSTRATIVE</span>
        </div>
        <div className="coach-summary-grid">
          {dailySummary.map((item) => (
            <article className="coach-summary-card" key={item.label}>
              <span className={`coach-summary-icon coach-color-${item.color}`}><AppIcon name={item.icon} size={16} /></span>
              <div><span>{item.label}</span><strong>{item.value}</strong></div>
            </article>
          ))}
        </div>
      </section>

      <section className="coach-recommendations-section" aria-labelledby="coach-recommendations-title">
        <div className="coach-section-heading">
          <div><span className="app-kicker">SMALL, PRACTICAL IDEAS</span><h3 id="coach-recommendations-title">Recommendations</h3></div>
          <span className="coach-sample-tag">SAMPLE SUGGESTIONS</span>
        </div>
        <div className="coach-recommendation-grid">
          {recommendations.map((recommendation) => (
            <article className={`coach-recommendation-card coach-recommendation-${recommendation.color}`} key={recommendation.title}>
              <div className="coach-recommendation-top">
                <span className={`coach-recommendation-icon coach-color-${recommendation.color}`}><AppIcon name={recommendation.icon} size={16} /></span>
                <span className="coach-category-label">{recommendation.category}</span>
              </div>
              <h4>{recommendation.title}</h4>
              <p>{recommendation.explanation}</p>
              <div className="coach-suggested-action"><span>TRY THIS</span><strong>{recommendation.action}</strong></div>
            </article>
          ))}
        </div>
      </section>

      <section className="coach-insights-grid" aria-label="Goal and habit coaching insights">
        <article className="coach-panel" aria-labelledby="coach-goal-title">
          <div className="coach-section-heading">
            <div><span className="app-kicker">TURN AMBITION INTO ACTION</span><h3 id="coach-goal-title">Goal improvement ideas</h3></div>
            <span className="coach-panel-icon"><AppIcon name="goals" size={16} /></span>
          </div>
          <p className="coach-panel-intro">Illustrative next steps for sample goals—choose what feels right for you.</p>
          <div className="coach-goal-list">
            {goalSuggestions.map((goal) => (
              <div className="coach-goal-row" key={goal.title}>
                <div className="coach-goal-row-heading"><strong>{goal.title}</strong><span>{goal.progress}%</span></div>
                <div className="coach-progress-track"><i style={{ width: `${goal.progress}%` }} /></div>
                <p>{goal.suggestion}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="coach-panel" aria-labelledby="coach-habit-title">
          <div className="coach-section-heading">
            <div><span className="app-kicker">NOTICE YOUR RHYTHM</span><h3 id="coach-habit-title">Habit consistency</h3></div>
            <span className="coach-panel-icon coach-panel-icon-green"><AppIcon name="habits" size={16} /></span>
          </div>
          <p className="coach-panel-intro">Sample patterns can point to routines worth reinforcing.</p>
          <div className="coach-habit-list">
            {habitInsights.map((habit) => (
              <div className="coach-habit-row" key={habit.name}>
                <div className="coach-habit-heading"><strong>{habit.name}</strong><span>{habit.consistency}%</span></div>
                <div className="coach-habit-track"><i style={{ width: `${habit.consistency}%` }} /></div>
                <span className="coach-habit-note">{habit.note}</span>
              </div>
            ))}
          </div>
          <div className="coach-habit-tip"><AppIcon name="spark" size={14} /><span>Try attaching a less consistent habit to an existing daily cue.</span></div>
        </article>
      </section>

      <section className="coach-chat-section" aria-labelledby="coach-chat-title">
        <div className="coach-chat-heading">
          <div>
            <span className="app-kicker">A CONVERSATION, STILL TAKING SHAPE</span>
            <h3 id="coach-chat-title">Coach conversation</h3>
            <p>This is a UI preview with sample messages—not a live AI conversation.</p>
          </div>
          <span className="coach-preview-badge"><AppIcon name="spark" size={13} /> UI preview</span>
        </div>
        <div className="coach-chat-window">
          <div className="coach-chat-messages" aria-label="Sample conversation">
            <article className="coach-message coach-message-assistant">
              <span className="coach-message-avatar"><AppIcon name="spark" size={15} /></span>
              <div className="coach-message-body"><div className="coach-message-meta"><strong>LifeOS Coach</strong><time>9:14 AM</time><span>Sample</span></div><p>You’ve made steady progress on your portfolio this week. A small, focused next step may help you keep that momentum.</p></div>
            </article>
            <article className="coach-message coach-message-user">
              <div className="coach-message-body"><div className="coach-message-meta"><strong>You</strong><time>9:16 AM</time><span>Sample</span></div><p>What could I do in 30 minutes?</p></div>
              <span className="coach-message-user-avatar">JD</span>
            </article>
            <article className="coach-message coach-message-assistant">
              <span className="coach-message-avatar"><AppIcon name="spark" size={15} /></span>
              <div className="coach-message-body"><div className="coach-message-meta"><strong>LifeOS Coach</strong><time>9:16 AM</time><span>Sample</span></div><p>You could outline one project story: the challenge, the decisions you made, and what changed as a result. It doesn’t need to be polished yet.</p></div>
            </article>
          </div>

          <div className="coach-prompt-section">
            <span>Try a sample prompt</span>
            <div className="coach-prompt-list">
              {prompts.map((prompt) => <button type="button" key={prompt} disabled title="Available when AI coaching is connected">{prompt}</button>)}
            </div>
          </div>

          <form className="coach-chat-form" onSubmit={(event) => event.preventDefault()}>
            <label className="coach-chat-input-wrap">
              <span className="sr-only">Message the LifeOS Coach</span>
              <input type="text" placeholder="AI conversation will be available later" disabled />
            </label>
            <button type="submit" disabled aria-label="Send message (coming later)"><AppIcon name="arrow" size={16} /></button>
          </form>
          <p className="coach-integration-note"><AppIcon name="clock" size={13} /> AI integration is coming later. Messages and suggested prompts are disabled in this preview.</p>
        </div>
      </section>

      <p className="coach-disclaimer">Recommendations and conversation examples are illustrative only. No AI model is connected, and no actual LifeOS activity, habit, or goal data is being read.</p>
    </div>
  );
}

export default CoachPage;
