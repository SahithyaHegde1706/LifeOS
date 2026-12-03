import Icon from "./Icon";

export default function CoachPreview() {
  return (<section className="coach-section section-wrap mx-auto max-w-[1240px] px-6" id="about" aria-labelledby="coach-title">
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
            <h2 id="coach-title">A coach that knows<br /><span>your context.</span></h2>
            <p>LifeOS connects the dots between what you do and what you want. Its AI coach offers grounded suggestions shaped by your goals and patterns—not generic advice.</p>
            <div className="coach-points"><span><i>✓</i> Recommendations rooted in your own patterns</span><span><i>✓</i> Designed to support, never to judge</span></div>
          </div>
        </section>  );
}