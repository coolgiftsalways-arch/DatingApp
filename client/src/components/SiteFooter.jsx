import Logo from './Logo.jsx';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <Logo size={28} />
          <p className="muted">Swipe. Match. Chat. Made in India 🇮🇳</p>
        </div>
        {/* TODO: create these pages before going live (Razorpay requires them). */}
        <nav className="footer-links">
          <a href="#">Terms</a>
          <a href="#">Privacy</a>
          <a href="#">Refund policy</a>
          <a href="#">Contact</a>
        </nav>
      </div>
      <div className="container footer-bottom muted">© {new Date().getFullYear()} SparkMatch. 18+ only.</div>
    </footer>
  );
}
