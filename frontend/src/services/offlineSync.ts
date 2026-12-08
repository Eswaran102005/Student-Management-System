import api from './api';

export interface QueuedAttendanceItem {
  id: string;
  timestamp: number;
  payload: {
    programmeId: string;
    batchId: string;
    sectionId: string;
    date: string;
    hour: number;
    attendance: Array<{ studentId: string; status: 'PRESENT' | 'ABSENT' }>;
  };
}

class OfflineSyncService {
  private queueKey = 'eduattend_offline_queue';

  getQueue(): QueuedAttendanceItem[] {
    try {
      const data = localStorage.getItem(this.queueKey);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  enqueue(item: Omit<QueuedAttendanceItem, 'id' | 'timestamp'>): void {
    const queue = this.getQueue();
    const entry: QueuedAttendanceItem = {
      ...item,
      id: `queue_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: Date.now(),
    };
    queue.push(entry);
    localStorage.setItem(this.queueKey, JSON.stringify(queue));
  }

  clearQueue(): void {
    localStorage.removeItem(this.queueKey);
  }

  async syncAll(): Promise<{ syncedCount: number; errors: any[] }> {
    const queue = this.getQueue();
    if (queue.length === 0) return { syncedCount: 0, errors: [] };

    let syncedCount = 0;
    const errors: any[] = [];
    const remaining: QueuedAttendanceItem[] = [];

    for (const item of queue) {
      try {
        await api.post('/attendance/save', item.payload);
        syncedCount++;
      } catch (err: any) {
        errors.push({ itemId: item.id, error: err.message });
        remaining.push(item);
      }
    }

    localStorage.setItem(this.queueKey, JSON.stringify(remaining));
    return { syncedCount, errors };
  }
}

export const offlineSyncService = new OfflineSyncService();
export default offlineSyncService;
