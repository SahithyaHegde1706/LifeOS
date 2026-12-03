import Brand from "./Brand";
import { Link } from "react-router-dom";

export default function LandingFooter() {
  return (<footer className="site-footer">
        <div className="footer-inner section-wrap mx-auto max-w-[1240px] px-6">
          <div className="footer-brand"><Brand /><p>A little more clarity for the life you’re building.</p></div>
          <nav className="footer-nav" aria-label="Footer navigation">
            <a href="#features">Features</a><a href="#how-it-works">How it works</a><Link to="/simulator">Simulator</Link><a href="#about">About</a>
          </nav>
          <div className="footer-bottom"><span>© {new Date().getFullYear()} LifeOS. Made for your next chapter.</span><span>Built by Sahithya Hegde</span></div>
        </div>
      </footer>  );
}
