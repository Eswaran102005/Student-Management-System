import { useEffect, useState, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export interface RealtimeMessageEvent {
  type: 'connected' | 'new_message' | 'unread_count' | 'message_read' | 'announcement';
  payload?: any;
  timestamp: string;
}

export function useRealtimeMessages() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [lastEvent, setLastEvent] = useState<RealtimeMessageEvent | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Fetch unread count directly via REST API
  const refreshUnreadCount = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/messages/unread-count');
      if (res.data?.success) {
        setUnreadCount(res.data.data.unreadCount ?? 0);
      }
    } catch {
      // Ignore network failures gracefully
    }
  }, [user]);

  // Handle SSE Realtime Streaming
  useEffect(() => {
    if (!user) {
      setIsConnected(false);
      return;
    }

    const token = localStorage.getItem('eduattend_access_token');
    if (!token) return;

    // Fetch initial count
    refreshUnreadCount();

    const streamUrl = `/api/v1/messages/stream?token=${encodeURIComponent(token)}`;
    const eventSource = new EventSource(streamUrl);
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      setIsConnected(true);
    };

    // Generic message listener
    eventSource.onmessage = (event) => {
      try {
        const data: RealtimeMessageEvent = JSON.parse(event.data);
        setLastEvent(data);

        switch (data.type) {
          case 'connected':
            setIsConnected(true);
            break;

          case 'new_message':
          case 'announcement':
            // Invalidate React Query caches for immediate UI sync
            queryClient.invalidateQueries({ queryKey: ['messages-inbox'] });
            queryClient.invalidateQueries({ queryKey: ['messages-unread-count'] });
            refreshUnreadCount();
            break;

          case 'unread_count': {
            const nextUnread = data.payload?.unreadCount ?? (data as any).data?.count;
            if (typeof nextUnread === 'number') {
              setUnreadCount(nextUnread);
            }
            break;
          }

          case 'message_read':
            queryClient.invalidateQueries({ queryKey: ['messages-inbox'] });
            queryClient.invalidateQueries({ queryKey: ['messages-sent'] });
            refreshUnreadCount();
            break;

          default:
            break;
        }
      } catch (err) {
        console.warn('[SSE] Failed to parse message event payload:', err);
      }
    };

    eventSource.onerror = () => {
      setIsConnected(false);
      // EventSource auto-reconnects natively
    };

    // 30-Second Polling fallback for resilient sync
    const interval = setInterval(() => {
      refreshUnreadCount();
    }, 30000);

    return () => {
      clearInterval(interval);
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      setIsConnected(false);
    };
  }, [user, queryClient, refreshUnreadCount]);

  return {
    unreadCount,
    isConnected,
    lastEvent,
    refreshUnreadCount,
  };
}

export default useRealtimeMessages;

