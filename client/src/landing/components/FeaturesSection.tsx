import { features } from "../data/landingData";
import Icon from "./Icon";

export default function FeaturesSection() {
  return (<section className="feature-section section-wrap mx-auto max-w-[1240px] px-6" id="features" aria-labelledby="features-title">
          <div className="section-heading">
            <h2 id="features-title">Everything connects.<br /><span>So do the insights.</span></h2>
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
        </section>  );
}