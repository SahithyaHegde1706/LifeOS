import { useState } from "react";
import { Link } from "react-router-dom";
import Brand from "./components/Brand";
import CoachPreview from "./components/CoachPreview";
import FeaturesSection from "./components/FeaturesSection";
import HeroSection from "./components/HeroSection";
import LandingFooter from "./components/LandingFooter";
import ProcessSection from "./components/ProcessSection";
import SimulatorPreview from "./components/SimulatorPreview";

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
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
              <Link className="login-button" to="/login" onClick={closeMenu}>Log in</Link>
              <Link className="button button-small button-primary" to="/register" onClick={closeMenu}>Get started <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
        </nav>
      </header>

      <main>
        <HeroSection />
        <FeaturesSection />
        <ProcessSection />
        <SimulatorPreview />
        <CoachPreview />
      </main>

      <LandingFooter />
    </div>
  );
}