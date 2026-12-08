import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useApp } from '../../AppContext.jsx';
import Icon from '../../components/Icon.jsx';
import PhotoPick from './PhotoPick.jsx';

const GENDERS = [['woman', 'Women'], ['man', 'Men'], ['mix', 'Both']];
const INTERESTS = [['', 'Opposite gender'], ['men', 'Men'], ['women', 'Women'], ['everyone', 'Everyone']];

// Make sample profiles: lots at once (random names, cities and bios) or one by hand with a photo.
export default function AddProfiles({ go }) {
  const { toast } = useApp();
  const [status, setStatus] = useState(null);
  const [g, setG] = useState({ count: 10, gender: 'woman', minAge: 20, maxAge: 25, city: '', interestedIn: '' });
  const [one, setOne] = useState({ name: '', age: 23, gender: 'woman', interestedIn: '', city: '', bio: '' });
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState('');
  const [last, setLast] = useState(null);
  useEffect(() => { api('/admin/samples').then(setStatus).catch(() => setStatus({})); }, []);

  if (!status) return <div className="conv-empty"><div className="spinner" /></div>;
  if (!status.testTools) {
    return (
      <div className="card setting-list">
        <div className="setting"><div><b><Icon name="lock" size={15} /> Adding sample profiles is off</b><small>{status.testToolsOff} Sample profiles are test data: they can only be added on your own computer while payments are in test mode.</small></div></div>
      </div>
    );
  }

  async function generate(e) {
    e.preventDefault();
    setBusy('gen');
    try {
      const r = await api('/admin/samples/generate', { method: 'POST', body: g });
      setLast(`Added ${r.made}: ${r.names.join(', ')}`);
      toast(`✓ ${r.made} sample profiles added`);
    } catch (err) { toast(err.message); } finally { setBusy(''); }
  }
  async function addOne(e) {
    e.preventDefault();
    setBusy('one');
    const f = new FormData();
    Object.entries(one).forEach(([k, v]) => f.append(k, v));
    if (photo) f.append('photo', photo);
    try {
      const r = await api('/admin/samples/one', { method: 'POST', body: f });
      setLast(`Added ${r.user.name}, ${r.user.age}`);
      toast(`✓ ${r.user.name} added`);
      setOne({ ...one, name: '', bio: '' });
      setPhoto(null);
    } catch (err) { toast(err.message); } finally { setBusy(''); }
  }

  return (
    <div className="samples">
      <div className="add-grid">
        <form className="card form test-tools" onSubmit={generate}>
          <h3 className="card-title"><Icon name="users" size={18} /> Add many at once</h3>
          <p className="muted">Random Indian names, cities and bios. No photos (they show their first letter).</p>
          <div>
            <span className="field-label">Who</span>
            <div className="chips">{GENDERS.map(([k, l]) => <button type="button" key={k} className={'chip' + (g.gender === k ? ' active' : '')} onClick={() => setG({ ...g, gender: k })}>{l}</button>)}</div>
          </div>
          <div className="row">
            <label>Age from<input type="number" min="18" max="60" value={g.minAge} onChange={(e) => setG({ ...g, minAge: e.target.value })} /></label>
            <label>to<input type="number" min="18" max="60" value={g.maxAge} onChange={(e) => setG({ ...g, maxAge: e.target.value })} /></label>
          </div>
          <div className="row">
            <label>How many<input type="number" min="1" max="50" value={g.count} onChange={(e) => setG({ ...g, count: e.target.value })} /></label>
            <label>City<input value={g.city} onChange={(e) => setG({ ...g, city: e.target.value })} placeholder="Random" /></label>
          </div>
          <label>Interested in
            <select value={g.interestedIn} onChange={(e) => setG({ ...g, interestedIn: e.target.value })}>{INTERESTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
          <button className="btn primary block" disabled={busy === 'gen'}>{busy === 'gen' ? 'Adding…' : `Add ${g.count || ''} profiles`}</button>
        </form>

        <form className="card form test-tools" onSubmit={addOne}>
          <h3 className="card-title"><Icon name="camera" size={18} /> Add one by hand</h3>
          <PhotoPick file={photo} onPick={setPhoto} letter={one.name[0]} />
          <div className="row">
            <label>Name<input required maxLength={40} value={one.name} onChange={(e) => setOne({ ...one, name: e.target.value })} placeholder="Ananya" /></label>
            <label>Age<input type="number" min="18" max="100" required value={one.age} onChange={(e) => setOne({ ...one, age: e.target.value })} /></label>
          </div>
          <div className="row">
            <label>Gender
              <select value={one.gender} onChange={(e) => setOne({ ...one, gender: e.target.value })}><option value="woman">Woman</option><option value="man">Man</option><option value="other">Other</option></select>
            </label>
            <label>Interested in
              <select value={one.interestedIn} onChange={(e) => setOne({ ...one, interestedIn: e.target.value })}>{INTERESTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </label>
          </div>
          <label>City<input maxLength={60} value={one.city} onChange={(e) => setOne({ ...one, city: e.target.value })} placeholder="Mumbai" /></label>
          <label>Bio<textarea rows={2} maxLength={500} value={one.bio} onChange={(e) => setOne({ ...one, bio: e.target.value })} placeholder="Chai over coffee. Trekking on weekends." /></label>
          <button className="btn primary block" disabled={busy === 'one'}>{busy === 'one' ? 'Adding…' : 'Add profile'}</button>
        </form>
      </div>
      {last && <p className="note-line ok-line"><Icon name="check" size={14} /> {last}</p>}
      <div className="card setting-list">
        <div className="setting">
          <div><b>See or delete sample profiles</b><small>Members → “Sample profiles” filter. Click one to ban or delete it.</small></div>
          <button className="btn ghost small" onClick={() => go('users', 'demo')}>Open list <Icon name="arrowRight" size={14} /></button>
        </div>
        <div className="setting">
          <div><b>Automatic cards by age</b><small>Turned on in Sample profiles. When a member runs low on cards near their age (±3 years), 10 new sample profiles in their age range are made for them.</small></div>
          <button className="btn ghost small" onClick={() => go('samples')}>Settings <Icon name="arrowRight" size={14} /></button>
        </div>
      </div>
    </div>
  );
}
