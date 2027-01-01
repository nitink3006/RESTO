export function getTourPrefKey(user) {
  return `restoos_tour_pref_${user?._id || user?.email || 'guest'}`;
}

export function readTourPref(user) {
  try {
    return localStorage.getItem(getTourPrefKey(user));
  } catch {
    return null;
  }
}

export function saveTourPref(user, value) {
  try {
    localStorage.setItem(getTourPrefKey(user), value);
  } catch {
    // ignore storage errors
  }
}

