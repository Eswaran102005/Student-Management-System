import { useEffect } from 'react';

interface AttendanceShortcutHandlers {
  onMarkPresent?: () => void;
  onMarkAbsent?: () => void;
  onMarkAllPresent?: () => void;
  onSave?: () => void;
  isEnabled?: boolean;
}

export function useAttendanceShortcuts({
  onMarkPresent,
  onMarkAbsent,
  onMarkAllPresent,
  onSave,
  isEnabled = true,
}: AttendanceShortcutHandlers) {
  useEffect(() => {
    if (!isEnabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input or textarea
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        return;
      }

      // Ctrl+S / Cmd+S: Save attendance
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        onSave?.();
        return;
      }

      // Single Key Shortcuts
      if (e.key === 'p' || e.key === 'P') {
        onMarkPresent?.();
      } else if (e.key === 'a' || e.key === 'A') {
        onMarkAbsent?.();
      } else if (e.key === 'm' || e.key === 'M') {
        onMarkAllPresent?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEnabled, onMarkPresent, onMarkAbsent, onMarkAllPresent, onSave]);
}

export default useAttendanceShortcuts;
