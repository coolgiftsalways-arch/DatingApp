// Remembers things for visitors who haven't signed up yet.

// "Show me" choice while browsing; also pre-fills the signup form.
export const getShowPref = () => localStorage.getItem('showPref') || 'women';
export const setShowPref = (v) => localStorage.setItem('showPref', v);

// Profiles already seen this visit, so browsing doesn't repeat people.
export const getSeen = () => JSON.parse(sessionStorage.getItem('seen') || '[]');
export const addSeen = (id) => sessionStorage.setItem('seen', JSON.stringify([...getSeen(), id].slice(-200)));
export const clearSeen = () => sessionStorage.removeItem('seen');

// A like made before signing up; applied right after signup/login.
export const savePendingLike = (profile) => sessionStorage.setItem('pendingLike', JSON.stringify({ id: profile.id, name: profile.name }));
export const peekPendingLike = () => JSON.parse(sessionStorage.getItem('pendingLike') || 'null');
export function takePendingLike() {
  const p = peekPendingLike();
  sessionStorage.removeItem('pendingLike');
  return p;
}
