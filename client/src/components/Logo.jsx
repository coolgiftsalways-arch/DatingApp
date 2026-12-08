import { Link } from 'react-router';

export default function Logo({ to = '/', size = 32 }) {
  return (
    <Link to={to} className="logo" aria-label="SparkMatch home">
      <img src="/icons/icon.svg" width={size} height={size} alt="" />
      <span>SparkMatch</span>
    </Link>
  );
}
