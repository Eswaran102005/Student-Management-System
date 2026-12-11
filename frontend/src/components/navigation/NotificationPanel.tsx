import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, Check, Clock, AlertTriangle, FileText, CheckCircle2, X, MessageSquare, ArrowRight } from 'lucide-react';
import { dropdownVariants } from '../../design-system/animations';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useRealtimeMessages } from '../../hooks/useRealtimeMessages';

interface InAppNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export const NotificationPanel: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { unreadCount: messagesUnreadCount } = useRealtimeMessages();

  const totalUnread = unreadCount + messagesUnreadCount;

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications/inbox');
      if (res.data?.success) {
        const list: InAppNotification[] = Array.isArray(res.data.data)
          ? res.data.data
          : res.data.data?.notifications || [];
        setNotifications(list);
        setUnreadCount(
          typeof res.data.data?.unreadCount === 'number'
            ? res.data.data.unreadCount
            : list.filter((n) => !n.isRead).length
        );
      }
    } catch {
      // Keep existing state silently on transient network errors
    }
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
    }
  }, [user]);

  const markAsRead = async (id: string) => {
    try {
      await api.patch(`/notifications/inbox/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore transient error
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.post('/notifications/inbox/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore transient error
    }
  };

  return (
    <div className="relative">
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-xl text-[#81747A] hover:text-[#292126] dark:text-[#a89aa1] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        {totalUnread > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[#800021] text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white dark:ring-[#160f13]">
            {totalUnread > 9 ? '9+' : totalUnread}
          </span>
        )}
      </button>

      {/* Popover Dropdown Panel */}
      <AnimatePresence>
        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              variants={dropdownVariants}
              initial="closed"
              animate="open"
              exit="closed"
              className="absolute right-0 top-full mt-2 z-50 w-80 sm:w-96 bg-white dark:bg-[#1e151b] rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] shadow-2xl overflow-hidden text-left"
            >
              {/* Header */}
              <div className="p-4 border-b border-[#EADDE0] dark:border-[#38232c] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm text-[#292126] dark:text-white">
                    Notifications
                  </h3>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fbe6e9] text-[#800021] dark:bg-[#400010] dark:text-[#f0abb9]">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="text-[11px] font-bold text-[#800021] dark:text-[#f0abb9] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {/* Messaging Center Quick Access Banner */}
              <div
                onClick={() => {
                  setIsOpen(false);
                  navigate('/messages');
                }}
                className="p-3 bg-gradient-to-r from-[#800021]/10 via-[#243A66]/10 to-transparent dark:from-[#800021]/30 dark:via-[#243A66]/30 border-b border-[#EADDE0] dark:border-[#38232c] flex items-center justify-between cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#800021] text-white flex items-center justify-center shadow-xs">
                    <MessageSquare className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="font-bold text-xs text-[#292126] dark:text-white">Role-Based Messaging</p>
                      {messagesUnreadCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[9px] font-black bg-[#800021] text-white">
                          {messagesUnreadCount} unread
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-[#81747A] dark:text-[#a89aa1]">Official College Communications</p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#800021] dark:text-[#f0abb9]" />
              </div>

              {/* Notification List */}
              <div className="max-h-72 overflow-y-auto divide-y divide-[#f4eaec] dark:divide-[#2d1e26]">
                {notifications.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#81747A] dark:text-[#a89aa1]">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-60" />
                    <p className="font-semibold">All caught up!</p>
                    <p className="text-[11px] mt-0.5">No unread system notifications.</p>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => !n.isRead && markAsRead(n.id)}
                      className={`p-3.5 flex items-start gap-3 hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] transition-colors cursor-pointer ${
                        !n.isRead ? 'bg-[#fdf2f4]/60 dark:bg-[#400010]/20' : ''
                      }`}
                    >
                      <div className="w-8 h-8 rounded-xl bg-[#fbe6e9] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] flex items-center justify-center shrink-0 mt-0.5">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <p className="font-bold text-xs text-[#292126] dark:text-white truncate">
                            {n.title}
                          </p>
                          {!n.isRead && (
                            <span className="w-2 h-2 rounded-full bg-[#800021] dark:bg-[#f0abb9] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-[#81747A] dark:text-[#c2b5bc] mt-0.5 leading-relaxed">
                          {n.message}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Panel Footer */}
              <div className="p-2.5 bg-[#FFF8F6] dark:bg-[#160f13] border-t border-[#EADDE0] dark:border-[#38232c] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    navigate('/messages');
                  }}
                  className="w-full py-1.5 px-3 rounded-xl bg-[#800021] hover:bg-[#66001a] text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Open Messaging & Circulars Hub</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationPanel;

