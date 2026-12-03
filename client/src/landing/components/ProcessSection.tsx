import { steps } from "../data/landingData";

export default function ProcessSection() {
  return (<section className="process-section" id="how-it-works" aria-labelledby="process-title">
          <div className="section-wrap mx-auto max-w-[1240px] px-6">
            <div className="section-heading process-heading">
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
        </section>  );
}