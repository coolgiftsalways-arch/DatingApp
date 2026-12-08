import { useEffect, useState } from 'react';
import Icon from '../../components/Icon.jsx';

// Square photo picker with preview.
export default function PhotoPick({ file, onPick, letter }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) return setUrl('');
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <label className="photo-pick">
      {url ? <img src={url} alt="" /> : <span className="photo-letter">{(letter || '?').toUpperCase()}</span>}
      <span className="photo-pick-text"><Icon name="camera" size={16} /> {file ? 'Change photo' : 'Add a photo (optional)'}<small>JPG, PNG or WEBP, under 5 MB</small></span>
      <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => onPick(e.target.files[0] || null)} />
    </label>
  );
}
