import { Link } from "react-router-dom";
import { Button } from "../components/ui";
import { StatusBadge } from "../components/StatusBadge";

const FEATURES = [
  { icon: "🎙", tag: "VOICE FIRST", title: "Speak your complaint", body: "Describe the issue in Hindi or English. Voice input helps you report without typing long details.", tone: "orange" },
  { icon: "✦", tag: "AI ASSIST", title: "Smarter categorization", body: "AI helps suggest a relevant category from your description, with the final details visible for review.", tone: "blue" },
  { icon: "⌖", tag: "LOCATION AWARE", title: "Pin the exact place", body: "Add an address or use your current location with your permission to help identify the issue area.", tone: "green" },
  { icon: "▤", tag: "TRANSPARENT", title: "Track every update", body: "Follow the complaint status and view its timeline instead of wondering what happened next.", tone: "yellow" },
  { icon: "◎", tag: "COMMUNITY", title: "Spot nearby issues", body: "See possible similar reports and help reduce duplicate reporting while keeping control of your own submission.", tone: "purple" },
  { icon: "▥", tag: "INSIGHTS", title: "Useful civic insights", body: "Explore issue trends and summaries through dashboards designed for citizens and administrators.", tone: "blue" },
];

function CityArtwork() {
  return (
    <div className="city-art" aria-hidden="true">
      <div className="city-art-glow" />
      <div className="city-orbit orbit-one" /><div className="city-orbit orbit-two" />
      <div className="india-network">
        <svg viewBox="0 0 220 230" role="presentation">
          <path d="M86 8 113 20 128 43 151 52 145 76 166 91 151 113 143 143 122 161 112 190 93 213 75 193 69 167 49 150 57 124 40 102 52 79 44 55 64 37 68 16Z" />
          <g className="network-lines"><path d="M58 85 119 51 151 100 85 143 112 190M68 37 151 100 75 193M40 102 143 143 93 213M86 8 85 143 166 91" /></g>
          <g className="network-nodes"><circle cx="58" cy="85" r="3"/><circle cx="119" cy="51" r="4"/><circle cx="151" cy="100" r="4"/><circle cx="85" cy="143" r="4"/><circle cx="112" cy="190" r="3"/><circle cx="68" cy="37" r="3"/><circle cx="143" cy="143" r="3"/></g>
        </svg>
        <span>CONNECTED COMMUNITIES</span>
      </div>
      <div className="city-skyline">
        {Array.from({ length: 23 }, (_, i) => <i key={i} style={{ width: `${[3,4,5,3,6][i % 5]}%`, height: `${[36,58,45,72,52,84,41][i % 7]}%` }} />)}
      </div>
      <div className="india-gate"><span /><i /><b /></div>
      <div className="city-road"><span /><span /><span /></div>
      <div className="city-caption"><span className="live-dot" /> A SMARTER, MORE CONNECTED INDIA</div>
    </div>
  );
}

export function Landing() {
  return (
    <div className="landing-page">
      <section className="landing-hero">
        <div className="hero-copy">
          <div className="hero-kicker"><span className="live-dot" /> INDIA'S SMART CIVIC PLATFORM <b>🇮🇳</b></div>
          <h1>JanSamadhan <em>AI</em></h1>
          <h2>Your Voice. <span>Our Priority.</span></h2>
          <p className="hero-description">Report civic issues, share the location and follow every update — all in one simple place. Let's work together for cleaner, safer and smarter communities.</p>
          <div className="hero-actions">
            <Link to="/register"><Button variant="primary">Report an issue <span aria-hidden="true">→</span></Button></Link>
            <Link to="/login" className="hero-secondary">I already have an account <span>↗</span></Link>
          </div>
          <div className="hero-trust-row"><span>● Voice-friendly</span><span>● Location-aware</span><span>● Transparent tracking</span></div>
          <p className="hero-disclaimer">Independent demonstration platform — not an official government service.</p>
        </div>
        <div className="hero-visual">
          <CityArtwork />
          <div className="quick-report-card">
            <div className="quick-report-top"><span>✦ QUICK REPORT</span><b>● READY</b></div>
            <div className="quick-report-tabs"><span className="selected">🎙 Voice</span><span>▣ Photo</span><span>⌖ Map</span></div>
            <div className="voice-orb"><span>🎙</span><i /><i /><i /><i /><i /></div>
            <strong>Tap. Speak. Report.</strong>
            <small>Hindi or English · Your choice</small>
          </div>
          <div className="hero-float-chip chip-location"><span>⌖</span><div><b>Location ready</b><small>With your permission</small></div></div>
          <div className="hero-float-chip chip-ai"><span>✦</span><div><b>AI-assisted</b><small>Category suggestions</small></div></div>
        </div>
      </section>

      <section className="landing-proof-strip" aria-label="Platform capabilities">
        <div><span className="proof-icon orange">◉</span><p><b>Easy reporting</b><small>Less typing, fewer steps</small></p></div>
        <div><span className="proof-icon green">✓</span><p><b>Clear status</b><small>Updates in one place</small></p></div>
        <div><span className="proof-icon blue">⌖</span><p><b>Useful location</b><small>Pinpoint the issue area</small></p></div>
        <div><span className="proof-icon yellow">✦</span><p><b>AI assistance</b><small>Helpful, reviewable suggestions</small></p></div>
      </section>

      <section className="landing-features">
        <div className="section-heading">
          <div><span className="section-kicker">BUILT AROUND CITIZENS</span><h2>Small actions. <span>Real community impact.</span></h2></div>
          <p>Tools that make reporting simpler and civic information easier to follow.</p>
        </div>
        <div className="feature-grid">
          {FEATURES.map((feature, index) => (
            <article className={`feature-card feature-${feature.tone}`} key={feature.title}>
              <div className="feature-card-top"><span className="feature-icon">{feature.icon}</span><span className="feature-index">0{index + 1}</span></div>
              <span className="feature-tag">{feature.tag}</span>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
              <span className="feature-line" />
            </article>
          ))}
        </div>
      </section>

      <section className="landing-how">
        <div className="how-heading"><span className="section-kicker">THREE SIMPLE STEPS</span><h2>From concern to <span>clear updates.</span></h2></div>
        <div className="how-steps">
          <div><b>01</b><span>＋</span><h3>Report</h3><p>Tell us what happened, add a photo or voice note and choose the location.</p></div>
          <div><b>02</b><span>✦</span><h3>Review</h3><p>Check the details and AI-assisted category before submitting your report.</p></div>
          <div><b>03</b><span>↗</span><h3>Track</h3><p>Return to your dashboard to follow the status and available updates.</p></div>
        </div>
      </section>

      <section className="landing-demo-ticket">
        <div className="demo-ticket-copy"><span className="section-kicker">A TRANSPARENT EXPERIENCE</span><h2>Every report deserves <span>a clear next step.</span></h2><p>See how a complaint timeline can keep its progress understandable — from submission to the latest recorded status.</p><Link to="/login">Explore your dashboard <span>→</span></Link></div>
        <div className="demo-ticket">
          <div className="demo-ticket-head"><span>ILLUSTRATIVE COMPLAINT</span><StatusBadge status="in_progress" /></div>
          <h3>Streetlight not working near Ward 7</h3>
          <p>Sample timeline preview · Not a real public complaint</p>
          <ol><li className="done"><i /> <div><b>Report received</b><small>Details submitted by citizen</small></div><span>01</span></li><li className="done"><i /><div><b>Category reviewed</b><small>Electrical / streetlight</small></div><span>02</span></li><li className="active"><i /><div><b>In progress</b><small>Latest sample status</small></div><span>03</span></li></ol>
        </div>
      </section>

      <section className="landing-cta">
        <span className="section-kicker">YOUR COMMUNITY. YOUR VOICE.</span>
        <h2>Let's build smarter cities <span>together.</span></h2>
        <p>Start with one issue. Make your neighbourhood easier to care for.</p>
        <Link to="/register"><Button variant="primary">Get started — it's simple <span>→</span></Button></Link>
      </section>
    </div>
  );
}
