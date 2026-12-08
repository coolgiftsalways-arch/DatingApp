import Icon from '../../components/Icon.jsx';

const ITEMS = [
  ['users', 'Someone paid but chat is still locked', 'Go to Members, search their name or email, click them and press “Unlock chat for free”.', 'users'],
  ['shield', 'Someone is rude or a fake profile', 'Go to Members, find them and press “Ban”. They are logged out and nobody can see them any more. You can un-ban them later.', 'users'],
  ['tag', 'Run a sale or give a friend a discount', 'Go to Discount codes, type a code like FRIENDS20, pick how much off, and press “Create code”. Share the code — people type it when paying.', 'coupons'],
  ['crown', 'Give someone Premium as a gift', 'Go to Members, click the person and press “Give 30 days of Premium”.', 'users'],
  ['card', 'Check if a payment went through', 'Go to Payments. “Paid” means the money arrived. “Didn’t finish” means they opened the payment window but closed it.', 'payments'],
  ['user', 'Add another admin', 'Add their email to ADMIN_EMAILS in server/.env (separate emails with commas) and restart the site. Or open them in Members and press “Make admin”.', null],
  ['sparkles', 'Why does a new account already have likes and messages?', 'Those come from sample profiles (made-up people added by npm run seed). See and switch them off in Sample profiles.', 'samples'],
  ['lock', 'Change the admin password', 'Change ADMIN_PASSWORD in server/.env and restart the site. Everyone logged in to this panel is logged out.', null],
];

export default function Help({ go }) {
  return (
    <div className="help-grid">
      {ITEMS.map(([icon, q, a, to]) => (
        <div key={q} className="card help-item">
          <span className="stat-icon"><Icon name={icon} size={18} /></span>
          <h3>{q}</h3>
          <p>{a}</p>
          {to && <button className="link small-link" onClick={() => go(to)}>Take me there <Icon name="arrowRight" size={14} /></button>}
        </div>
      ))}
    </div>
  );
}
