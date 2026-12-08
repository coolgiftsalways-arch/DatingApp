import { gradientFor } from '../colors.js';

// Profile photo, or a coloured circle with the first letter of the name.
export default function Avatar({ user, size = 48, className = '' }) {
  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (user?.photo) return <img className={'avatar ' + className} style={style} src={user.photo} alt={user.name} />;
  return (
    <div className={'avatar avatar-initial ' + className} style={{ ...style, background: gradientFor(user?.id || user?.name) }}>
      {(user?.name || '?')[0].toUpperCase()}
    </div>
  );
}
