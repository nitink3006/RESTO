import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BarChart3, Bell, Check, ChevronDown, Clock3, CreditCard,
  Menu, ScanLine, ShieldCheck, Sparkles, Star, Utensils, X, Zap,
} from 'lucide-react';

const features = [
  { icon: BarChart3, title: 'See the whole room', text: 'Live sales, table status, and team performance in one calm command center.', tone: 'orange' },
  { icon: ScanLine, title: 'Menus that move', text: 'Publish QR menus and update prices in seconds, not service interruptions.', tone: 'blue' },
  { icon: Bell, title: 'Keep service flowing', text: 'Route orders straight to the kitchen and stay ahead of every ticket.', tone: 'green' },
];

function DashboardPreview() {
  return (
    <div className="landing-preview" aria-label="Resto dashboard preview">
      <div className="preview-chrome"><span /><span /><span /><div className="preview-url">app.restoos.com/dashboard</div><div className="preview-avatar">AR</div></div>
      <div className="preview-body">
        <aside className="preview-sidebar"><div className="preview-mark">R</div><div className="preview-nav active"><BarChart3 size={14} /> Overview</div><div className="preview-nav"><Utensils size={14} /> Menu</div><div className="preview-nav"><Clock3 size={14} /> Orders</div><div className="preview-nav"><CreditCard size={14} /> Finance</div><div className="preview-sidebar-bottom"><ShieldCheck size={14} /></div></aside>
        <div className="preview-content"><div className="preview-heading"><div><p className="preview-eyebrow">Tuesday, October 24</p><h3>Good morning, Alex</h3></div><button className="preview-date">Today <ChevronDown size={13} /></button></div><div className="preview-stats"><div><span>Today&apos;s revenue</span><strong>$4,286</strong><small className="up">+18.4%</small></div><div><span>Orders</span><strong>184</strong><small className="up">+12.2%</small></div><div><span>Avg. ticket</span><strong>$23.29</strong><small className="neutral">Steady</small></div></div><div className="preview-grid"><div className="preview-chart"><div className="preview-card-head"><b>Revenue overview</b><span>Last 7 days <ChevronDown size={11} /></span></div><div className="bars"><i style={{ height: '36%' }} /><i style={{ height: '53%' }} /><i style={{ height: '43%' }} /><i style={{ height: '68%' }} /><i style={{ height: '57%' }} /><i style={{ height: '82%' }} /><i className="bar-today" style={{ height: '92%' }} /></div><div className="chart-labels"><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span><span>Mon</span><span>Tue</span></div></div><div className="preview-orders"><div className="preview-card-head"><b>Live orders</b><span className="live-dot">Live</span></div><div className="order-row"><span className="order-no">#1048</span><span>2 items · Table 06</span><b>$48.00</b></div><div className="order-row"><span className="order-no">#1047</span><span>4 items · Table 12</span><b>$92.50</b></div><div className="order-row"><span className="order-no">#1046</span><span>1 item · Takeaway</span><b>$18.00</b></div></div></div></div>
      </div>
    </div>
  );
}

export default function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  return (
    <main className="landing-page">
      <nav className="landing-nav container"><Link className="landing-logo" to="/" onClick={closeMenu}><span>R</span> resto<span className="logo-dot">.</span></Link><button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X size={22} /> : <Menu size={22} />}</button><div className={`landing-links ${menuOpen ? 'open' : ''}`}><a href="#product" onClick={closeMenu}>Product</a><a href="#how-it-works" onClick={closeMenu}>How it works</a><a href="#stories" onClick={closeMenu}>Stories</a><Link to="/login" className="nav-login" onClick={closeMenu}>Log in</Link><Link to="/register" className="nav-cta" onClick={closeMenu}>Start free <ArrowRight size={15} /></Link></div></nav>
      <section className="landing-hero container"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot" /> Built for better service</div><h1>Run your restaurant <em>beautifully.</em></h1><p className="hero-subtitle">The thoughtful operating system for restaurants that care about every detail, from first order to last table.</p><div className="hero-actions"><Link to="/register" className="hero-primary">Start free for 14 days <ArrowRight size={17} /></Link><a href="#product" className="hero-secondary"><span className="play-icon">▶</span> See how it works</a></div><div className="hero-proof"><div className="avatar-stack"><span>JS</span><span>MK</span><span>AL</span><span>+</span></div><div><div className="stars">★★★★★ <b>4.9/5</b></div><small>Loved by 2,000+ restaurant teams</small></div></div></div><div className="hero-art"><div className="hero-orb orb-one" /><div className="hero-orb orb-two" /><DashboardPreview /><div className="float-note note-revenue"><span className="note-icon green"><Zap size={14} /></span><div><small>Revenue today</small><strong>+$1,248.00</strong></div></div><div className="float-note note-table"><span className="note-icon orange"><Check size={14} /></span><div><small>Table 08</small><strong>Ready to serve</strong></div></div></div></section>
      <section className="trusted container"><span>Trusted by teams at</span><strong>north &amp; pine</strong><strong>FORK &amp; FIELD</strong><strong>café sunday</strong><strong>COMMON TABLE</strong><strong>the pantry</strong></section>
      <section id="product" className="feature-section container"><div className="section-intro"><div className="eyebrow"><span className="eyebrow-dot" /> One clear view</div><h2>Less admin.<br /><em>More hospitality.</em></h2><p>Resto gives your team the clarity to spend less time piecing systems together and more time making guests feel at home.</p></div><div className="feature-grid">{features.map(({ icon: Icon, title, text, tone }) => <article className="feature-card" key={title}><div className={`feature-icon ${tone}`}><Icon size={20} /></div><h3>{title}</h3><p>{text}</p><Link to="/register">Explore feature <ArrowRight size={14} /></Link></article>)}</div></section>
      <section id="how-it-works" className="metrics-section"><div className="container metrics-inner"><div><span className="metric-number">32%</span><p>less time spent<br />on admin</p></div><div><span className="metric-number">2.4×</span><p>faster order<br />turnaround</p></div><div><span className="metric-number">4.9/5</span><p>average team<br />rating</p></div><div className="metric-quote"><Star size={17} fill="currentColor" /><p>“Resto feels like it was made by someone who has actually worked a Saturday night.”</p><small>— Jamie, North &amp; Pine</small></div></div></section>
      <section id="stories" className="landing-cta container"><div><div className="eyebrow"><span className="eyebrow-dot" /> Your next service starts here</div><h2>Make room for<br /><em>what matters.</em></h2></div><Link to="/register" className="hero-primary">Get started free <ArrowRight size={17} /></Link></section>
      <footer className="landing-footer container"><Link className="landing-logo" to="/"><span>R</span> resto<span className="logo-dot">.</span></Link><p>Restaurant operations, made human.</p><div><Link to="/login">Log in</Link><Link to="/register">Create account</Link></div><small>© 2026 RestoOS. Built for independent hospitality.</small></footer>
    </main>
  );
}
