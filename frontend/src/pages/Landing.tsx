import { Link } from "react-router-dom";
import { Button } from "../components/ui";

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
    <div className="landing-page landing-page-compact">
      <section className="landing-hero">
        <div className="hero-copy">
          <div className="hero-kicker"><span className="live-dot" /> INDIA'S SMART CIVIC PLATFORM <b>🇮🇳</b></div>
          <h1>JanSamadhan</h1>
          <h2>Your Voice. <span>Our Priority.</span></h2>
          <p className="hero-description">Report a local civic issue, share its location and keep track of updates — all in one simple place.</p>
          <div className="hero-actions">
            <Link to="/register"><Button variant="primary">Report an issue <span aria-hidden="true">→</span></Button></Link>
            <Link to="/login" className="hero-secondary">Track my complaint <span>↗</span></Link>
          </div>
          <div className="hero-trust-row"><span>● Voice-friendly</span><span>● Location-aware</span><span>● Clear updates</span></div>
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
          <div className="hero-float-chip chip-ai"><span>✦</span><div><b>Smart guidance</b><small>Helpful category suggestions</small></div></div>
        </div>
      </section>

      <section className="landing-proof-strip" aria-label="Platform capabilities">
        <div><span className="proof-icon orange">◉</span><p><b>Easy reporting</b><small>Simple guided form</small></p></div>
        <div><span className="proof-icon green">✓</span><p><b>Track updates</b><small>See status in one place</small></p></div>
        <div><span className="proof-icon blue">⌖</span><p><b>Pin location</b><small>Share only with consent</small></p></div>
        <div><span className="proof-icon yellow">✦</span><p><b>Guided reporting</b><small>Helpful suggestions</small></p></div>
      </section>

      <section className="landing-shortcuts" aria-label="Quick actions">
        <div className="section-heading">
          <div><span className="section-kicker">GET THINGS DONE</span><h2>What would you like to <span>do today?</span></h2></div>
          <p>Choose a starting point. More tools are available in the side menu.</p>
        </div>
        <div className="landing-shortcut-grid">
          <Link to="/register" className="landing-shortcut shortcut-report"><span>＋</span><div><b>Report an issue</b><small>Submit a civic concern with details and location.</small></div><i>→</i></Link>
          <Link to="/login" className="landing-shortcut shortcut-track"><span>◷</span><div><b>Track a complaint</b><small>Sign in to view status and recorded updates.</small></div><i>→</i></Link>
          <Link to="/login" className="landing-shortcut shortcut-dashboard"><span>▦</span><div><b>My dashboard</b><small>Manage your reports from one place.</small></div><i>→</i></Link>
          <Link to="/privacy" className="landing-shortcut shortcut-privacy"><span>◇</span><div><b>Privacy &amp; safety</b><small>Understand how your information is handled.</small></div><i>→</i></Link>
        </div>
      </section>
      <section className="landing-social-highlight">
        <div className="social-highlight-copy"><span className="section-kicker">A COMMUNITY THAT CONNECTS</span><h2>More than complaints.<br/><span>A place to connect.</span></h2><p>Share updates, follow citizens, send private messages and get notified when someone interacts with you.</p><div className="social-highlight-tags"><span>♡ Follow requests</span><span>✉ Private chat</span><span>♧ Live notifications</span><span>◎ Community feed</span></div><Link to="/register" className="social-highlight-cta">Join the community <b>→</b></Link></div>
        <div className="social-highlight-preview"><div className="preview-top"><span className="live-dot"/> COMMUNITY ACTIVITY <b>LIVE</b></div><div className="preview-notice"><span className="preview-icon orange">♡</span><div><b>New follow request</b><small>A citizen wants to connect with you</small></div><i>NEW</i></div><div className="preview-notice"><span className="preview-icon blue">✉</span><div><b>New message</b><small>You have received a private message</small></div><i>NEW</i></div><div className="preview-notice"><span className="preview-icon green">♥</span><div><b>Post interaction</b><small>Someone liked or commented on your post</small></div><i>NEW</i></div><div className="preview-footer">Notifications refresh automatically while you are signed in.</div></div>
      </section>

      <section className="landing-gov-calendar">
        <div className="gov-home-copy">
          <span className="section-kicker">🇮🇳 PLAN YOUR YEAR</span>
          <h2>India's <span>Government Calendar</span></h2>
          <p>Keep important public holidays and national days in one place. Browse the month-wise calendar and plan ahead.</p>
          <div className="gov-home-points"><span>✦ National holidays</span><span>✦ Gazetted holidays</span><span>✦ Month-wise dates</span></div>
          <Link to="/calendar" className="gov-home-button">Explore 2027 calendar <b>→</b></Link>
          <small>Independent reference calendar. Confirm dates with your state or department's official circular.</small>
        </div>
        <div className="gov-home-preview">
          <div className="gov-home-preview-head"><div><small>HOLIDAY PLANNER</small><b>2027 · INDIA</b></div><span>🇮🇳</span></div>
          <div className="gov-home-months"><div><b>JAN</b><strong>26</strong><small>Republic Day</small></div><div><b>AUG</b><strong>15</strong><small>Independence Day</small></div><div><b>OCT</b><strong>02</strong><small>Gandhi Jayanti</small></div></div>
          <div className="gov-home-preview-foot"><span className="live-dot"/> 12 months · Month-wise holiday list</div>
        </div>
      </section>
      <div className="landing-bottom-note"><span className="live-dot" /> A simple, transparent way to raise and follow civic concerns.</div>
    </div>
  );
}
