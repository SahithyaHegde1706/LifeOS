import Icon from "./Icon";

export default function SimulatorPreview() {
  return (<section className="simulator-section section-wrap mx-auto max-w-[1240px] px-6" id="simulator" aria-labelledby="simulator-title">
          <div className="sim-copy">
            <h2 id="simulator-title">Small shifts.<br /><span>Different futures.</span></h2>
            <a className="text-link" href="#how-it-works">See how it works <span aria-hidden="true">→</span></a>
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
        </section>  );
}