import DashboardPreview from "./DashboardPreview";
import { Link } from "react-router-dom";

export default function HeroSection() {
  return (<section className="hero-section section-wrap mx-auto max-w-[1240px] px-6" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">Your Life.<br /><span>Visualized.</span> Optimized.<br />Simulated.</h1>
            <p className="hero-description">LifeOS transforms your daily activities, habits and goals into actionable insights, helping you understand your present and simulate your future.</p>
            <div className="hero-actions">
              <Link className="button button-primary" to="/simulator">Explore LifeOS <span aria-hidden="true">↗</span></Link>
              <a className="button button-quiet" href="#features"><span className="play-icon" aria-hidden="true">▶</span> Discover features</a>
            </div>
          </div>
          <DashboardPreview />
          <div className="hero-orb hero-orb-one" aria-hidden="true" />
          <div className="hero-orb hero-orb-two" aria-hidden="true" />
        </section>  );
}
