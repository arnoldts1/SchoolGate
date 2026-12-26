import { useEffect, useRef } from 'react';
import { useAuth } from '@/lib/AuthContext';

// Signs a staff member out after a period of inactivity. The timeout is an
// administrative setting; sensitive portals therefore don't stay unlocked on an
// unattended terminal.
export default function useIdleLogout(minutes, enabled = true) {
  const { logout, user } = useAuth();
  const timer = useRef(null);

  useEffect(() => {
    if (!enabled || !user || !minutes || minutes <= 0) return undefined;

    const reset = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => logout(), minutes * 60 * 1000);
    };

    const events = ['pointerdown', 'keydown', 'focus', 'visibilitychange'];
    events.forEach((event) => window.addEventListener(event, reset));
    reset();

    return () => {
      if (timer.current) clearTimeout(timer.current);
      events.forEach((event) => window.removeEventListener(event, reset));
    };
  }, [minutes, enabled, user, logout]);
}