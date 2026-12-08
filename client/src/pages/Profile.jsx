import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { useApp } from '../AppContext.jsx';
import Avatar from '../components/Avatar.jsx';
import IosInstallModal from '../components/IosInstallModal.jsx';
import Icon from '../components/Icon.jsx';
import { useInstall, notifState, enablePush, disablePush, currentPushEndpoint } from '../pwa.js';

const NOTIF_TEXT = {
  on: ['✅ On for this device', 'Turn off'],
  off: ['Get alerts for new matches and messages', 'Turn on'],
  blocked: ['Blocked: allow notifications for this site in your browser settings', null],
  'ios-install': ['On iPhone, install the app first, then turn these on', 'How?'],
  unsupported: ['This browser does not support notifications', null],
};

export default function Profile() {
  const { me, setMe, price, openPaywall, toast } = useApp();
  const { canInstall, install } = useInstall();
  const [notif, setNotif] = useState(notifState);
  const [iosHelp, setIosHelp] = useState(false);
  const [saving, setSaving] = useState(false);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      setMe((await api('/me', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) })).user);
      toast('Profile saved');
    } catch (err) {
      toast(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function uploadPhoto(e) {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('photo', file);
    try {
      const { photo } = await api('/me/photo', { method: 'POST', body: fd });
      setMe({ ...me, photo });
      toast('Photo updated');
    } catch (err) {
      toast(err.message);
    }
  }

  async function toggleNotif() {
    if (notif === 'ios-install') return setIosHelp(true);
    try {
      if (notif === 'on') await disablePush();
      else if (await enablePush()) toast('🔔 Notifications on');
    } catch {
      toast('Could not change notifications');
    }
    setNotif(notifState());
  }

  async function logout() {
    const endpoint = await currentPushEndpoint().catch(() => null);
    await api('/logout', { method: 'POST', body: { endpoint } });
    localStorage.removeItem('pushOn');
    setMe(null);
  }

  const [notifText, notifBtn] = NOTIF_TEXT[notif];

  return (
    <div className="profile-page">
      <h1 className="page-title">My profile</h1>
      <div className="profile-grid">
        <div className="card profile-card-main">
          <div className="photo-row">
            <div className="photo-wrap">
              <Avatar user={me} size={120} />
              <label className="photo-edit" title="Change photo">
                <Icon name="camera" size={18} />
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={uploadPhoto} />
              </label>
            </div>
            <div>
              <h2>{me.name}, {me.age}</h2>
              {me.city && <p className="muted"><Icon name="pin" size={14} /> {me.city}</p>}
              <p className="muted small">{me.email}</p>
            </div>
          </div>
          <form className="form" onSubmit={save} key={me.id}>
            <div className="row">
              <label>Name<input name="name" maxLength={50} defaultValue={me.name} /></label>
              <label>City<input name="city" maxLength={60} defaultValue={me.city} /></label>
            </div>
            <div className="row">
              <label>I am
                <select name="gender" defaultValue={me.gender}>
                  <option value="man">a man</option><option value="woman">a woman</option><option value="other">other</option>
                </select>
              </label>
              <label>Show me
                <select name="interestedIn" defaultValue={me.interestedIn}>
                  <option value="women">women</option><option value="men">men</option><option value="everyone">everyone</option>
                </select>
              </label>
            </div>
            <label>About you<textarea name="bio" maxLength={500} defaultValue={me.bio} placeholder="Say something about yourself" /></label>
            <button className="btn primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </form>
        </div>

        <div className="profile-side">
          <div className={'card plan-card' + (me.isPaid ? ' paid' : '')}>
            <div className="plan-icon"><Icon name={me.isPaid ? 'unlock' : 'lock'} size={22} /></div>
            <div>
              <b>{me.isPaid ? 'Chat unlocked' : 'Chat is locked'}</b>
              <small>{me.isPaid ? 'You can message all your matches.' : `Unlock messaging with all matches for ₹${price}, one time.`}</small>
            </div>
            {!me.isPaid && <button className="btn primary small" onClick={openPaywall}>Unlock</button>}
          </div>

          <Link to="/premium" className={'card plan-card premium-card' + (me.isPremium ? ' paid' : '')}>
            <div className="plan-icon"><Icon name="crown" size={22} /></div>
            <div>
              <b>{me.isPremium ? 'Premium active' : 'SparkMatch Premium'}</b>
              <small>
                {me.isPremium ? `Until ${new Date(me.premiumUntil).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}. ` : 'See who likes you, Super Likes & Boosts. '}
                ⭐ {me.superLikesLeft} Super Likes · ⚡ {me.boosts} Boosts
              </small>
            </div>
            <Icon name="arrowRight" size={18} />
          </Link>

          {me.isAdmin && (
            <Link to="/admin" className="card plan-card admin-card-link">
              <div className="plan-icon"><Icon name="shield" size={22} /></div>
              <div><b>Admin panel</b><small>Users, payments, coupons and stats</small></div>
              <Icon name="arrowRight" size={18} />
            </Link>
          )}

          <div className="card settings-card">
            <div className="setting">
              <Icon name="bell" />
              <div><b>Notifications</b><small>{notifText}</small></div>
              {notifBtn && <button className="btn ghost small" onClick={toggleNotif}>{notifBtn}</button>}
            </div>
            {canInstall && (
              <div className="setting">
                <Icon name="download" />
                <div><b>Install app</b><small>Add SparkMatch to your home screen</small></div>
                <button className="btn ghost small" onClick={async () => (await install()) === 'ios' && setIosHelp(true)}>Install</button>
              </div>
            )}
            <div className="setting">
              <Icon name="logout" />
              <div><b>Log out</b><small>Sign out on this device</small></div>
              <button className="btn ghost small" onClick={logout}>Log out</button>
            </div>
          </div>
        </div>
      </div>
      <IosInstallModal open={iosHelp} onClose={() => setIosHelp(false)} />
    </div>
  );
}
