import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Inbox,
  Send,
  SendHorizontal,
  Mail,
  Archive,
  Megaphone,
  CheckCircle2,
  AlertTriangle,
  Clock,
  User,
  Paperclip,
  Search,
  Filter,
  RefreshCw,
  Eye,
  Reply,
  FileText,
  CheckCheck,
  X,
  AlertCircle,
  Download,
  Building,
  Sparkles,
  ChevronDown,
  Layers,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useRealtimeMessages } from '../../hooks/useRealtimeMessages';
import { EnvelopeSealAnimation } from '../../components/feedback/EnvelopeSealAnimation';

// Enterprise Message Categories
const MESSAGE_CATEGORIES = [
  'General Message',
  'Academic Information',
  'Attendance Alert',
  'Leave / OD Request',
  'Examination Announcement',
  'Fee Reminder',
  'Emergency Alert',
  'Complaint / Grievance',
  'Meeting Notice',
  'Administrative Notice',
  'Security Alert',
] as const;

type MessageCategory = typeof MESSAGE_CATEGORIES[number];

// Message Priority
type MessagePriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

interface AuthorizedRecipient {
  id: string;
  fullName: string;
  email: string;
  department: string | null;
  role: {
    name: string;
  };
}

interface Attachment {
  id: string;
  fileName?: string;
  originalName?: string;
  fileSize: number;
  mimeType: string;
  createdAt?: string;
}

interface MessageDetail {
  id: string;
  senderId: string;
  senderRole: string;
  subject: string;
  content: string;
  category: string;
  priority: MessagePriority;
  isAnnouncement: boolean;
  targetScope: string;
  targetDepartment: string | null;
  allowReply: boolean;
  deliveryStatus: string;
  createdAt: string;
  sender: {
    id: string;
    fullName: string;
    email: string;
    department: string | null;
    role: { name: string };
  };
  attachments: Attachment[];
  recipients?: Array<{
    id: string;
    recipientRole: string;
    deliveryStatus: string;
    isRead: boolean;
    readAt: string | null;
    recipient: {
      id: string;
      fullName: string;
      email: string;
      department: string | null;
    };
  }>;
  replies?: MessageDetail[];
}

interface InboxItem {
  id: string;
  isRead: boolean;
  readAt: string | null;
  isArchived: boolean;
  message: MessageDetail;
}

export const MessagingCenterPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const { unreadCount, isConnected, refreshUnreadCount } = useRealtimeMessages();

  const [activeTab, setActiveTab] = useState<'INBOX' | 'COMPOSE' | 'SENT' | 'ANNOUNCEMENTS'>('INBOX');
  const [inboxFilter, setInboxFilter] = useState<'ALL' | 'UNREAD' | 'ANNOUNCEMENTS' | 'ARCHIVED'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Inbox & Sent State
  const [inboxMessages, setInboxMessages] = useState<InboxItem[]>([]);
  const [sentMessages, setSentMessages] = useState<MessageDetail[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<MessageDetail | null>(null);
  const [selectedInboxId, setSelectedInboxId] = useState<string | null>(null);

  // Compose State
  const [recipientsList, setRecipientsList] = useState<AuthorizedRecipient[]>([]);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MessageCategory>('General Message');
  const [priority, setPriority] = useState<MessagePriority>('NORMAL');
  const [attachedFile, setAttachedFile] = useState<{
    fileName: string;
    fileSize: number;
    mimeType: string;
    base64: string;
  } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  // Announcement State (for Admin, Principal, HOD, Faculty)
  const [announcementScope, setAnnouncementScope] = useState<'ALL' | 'DEPARTMENT' | 'CLASS'>('DEPARTMENT');
  const [announcementDept, setAnnouncementDept] = useState('');
  const [departmentsList, setDepartmentsList] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Envelope Seal Animation State
  const [showSealAnimation, setShowSealAnimation] = useState(false);
  const [sealAnimationRecipient, setSealAnimationRecipient] = useState<string>('Authorized Recipient');

  // Reply State inside Modal
  const [replyContent, setReplyContent] = useState('');
  const [isReplying, setIsReplying] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Permission Checks
  const userRole = user?.role || '';
  const canBroadcast = ['Super Admin', 'Admin', 'Principal', 'HOD', 'Faculty'].includes(userRole);

  // Fetch Authorized Recipients for Compose
  const fetchRecipients = async (search = '') => {
    try {
      const res = await api.get('/messages/recipients', {
        params: { search },
      });
      if (res.data?.success) {
        const payload = res.data.data;
        const rawList = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.recipients)
          ? payload.recipients
          : [];
        const normalized: AuthorizedRecipient[] = rawList.map((rec: any) => ({
          id: rec.id,
          fullName: rec.fullName,
          email: rec.email,
          department: rec.department ?? null,
          role: rec.role || { name: rec.roleName || 'User' },
        }));
        setRecipientsList(normalized);
      }
    } catch (err) {
      console.warn('Failed to fetch authorized recipients:', err);
    }
  };

  // Fetch Inbox Messages
  const fetchInbox = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/messages/inbox', {
        params: {
          filter: inboxFilter,
          category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
          search: searchQuery || undefined,
          limit: 30,
        },
      });
      if (res.data?.success) {
        setInboxMessages(res.data.data.messages);
      }
    } catch (err) {
      console.warn('Failed to fetch inbox messages:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch Sent Messages
  const fetchSent = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/messages/sent', {
        params: {
          category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
          search: searchQuery || undefined,
          limit: 30,
        },
      });
      if (res.data?.success) {
        setSentMessages(res.data.data.messages);
      }
    } catch (err) {
      console.warn('Failed to fetch sent messages:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch Departments for Announcement Hub dropdown
  const fetchDepartments = async () => {
    try {
      const res = await api.get('/masters/departments');
      if (res.data?.success && Array.isArray(res.data.data)) {
        const list = new Set<string>(res.data.data);
        if (user?.department?.trim()) {
          list.add(user.department.trim());
        }
        setDepartmentsList(Array.from(list).sort());
      }
    } catch (err) {
      console.warn('Failed to fetch departments:', err);
    }
  };

  useEffect(() => {
    if (activeTab === 'INBOX') {
      fetchInbox();
    } else if (activeTab === 'SENT') {
      fetchSent();
    } else if (activeTab === 'COMPOSE') {
      fetchRecipients(recipientSearch);
    } else if (activeTab === 'ANNOUNCEMENTS' && departmentsList.length === 0) {
      fetchDepartments();
    }
  }, [activeTab, inboxFilter, categoryFilter]);

  // Handle Attachment Upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setFileError(null);
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setFileError('File size exceeds 10MB institutional limit');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64String = reader.result as string;
      setAttachedFile({
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        base64: base64String,
      });
    };
    reader.onerror = () => {
      setFileError('Failed to read file content');
    };
    reader.readAsDataURL(file);
  };

  // Open Message Detail & fetch full conversation thread / auto-mark read
  const handleOpenMessage = async (inboxItem: InboxItem) => {
    setSelectedInboxId(inboxItem.id);
    setSelectedMessage(inboxItem.message);

    try {
      const detailRes = await api.get(`/messages/${inboxItem.message.id}`);
      if (detailRes.data?.success && detailRes.data.data) {
        setSelectedMessage(detailRes.data.data);
      }
      if (!inboxItem.isRead) {
        setInboxMessages((prev) =>
          prev.map((item) => (item.id === inboxItem.id ? { ...item, isRead: true } : item))
        );
        refreshUnreadCount();
      }
    } catch {
      if (!inboxItem.isRead) {
        try {
          await api.patch(`/messages/${inboxItem.id}/read`);
          setInboxMessages((prev) =>
            prev.map((item) => (item.id === inboxItem.id ? { ...item, isRead: true } : item))
          );
          refreshUnreadCount();
        } catch {
          // Continue displaying basic preview
        }
      }
    }
  };

  const handleOpenSentMessage = async (sentItem: any) => {
    const msgId = sentItem.messageId || sentItem.id;
    setSelectedInboxId(null);
    setSelectedMessage({
      ...sentItem,
      id: msgId,
      content: sentItem.content || sentItem.contentPreview || '',
      attachments: sentItem.attachments || [],
    });
    try {
      const detailRes = await api.get(`/messages/${msgId}`);
      if (detailRes.data?.success && detailRes.data.data) {
        setSelectedMessage(detailRes.data.data);
      }
    } catch {
      // Keep summary data if fetch fails
    }
  };

  const handleDownloadAttachment = async (att: Attachment) => {
    try {
      const res = await api.get(`/messages/attachments/${att.id}/download`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: att.mimeType || 'application/octet-stream' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', att.originalName || att.fileName || 'attachment');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Download Failed', 'Unable to download attachment.');
    }
  };

  // Handle Toggle Read / Unread
  const handleToggleRead = async (inboxId: string, currentRead: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (currentRead) {
        await api.patch(`/messages/${inboxId}/unread`);
      } else {
        await api.patch(`/messages/${inboxId}/read`);
      }
      setInboxMessages((prev) =>
        prev.map((item) => (item.id === inboxId ? { ...item, isRead: !currentRead } : item))
      );
      refreshUnreadCount();
    } catch (err) {
      console.warn('Failed to update read status:', err);
    }
  };

  // Handle Archive Message
  const handleArchive = async (inboxId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.patch(`/messages/${inboxId}/archive`);
      setInboxMessages((prev) => prev.filter((item) => item.id !== inboxId));
      if (selectedInboxId === inboxId) {
        setSelectedMessage(null);
        setSelectedInboxId(null);
      }
      refreshUnreadCount();
    } catch (err) {
      console.warn('Failed to archive message:', err);
    }
  };

  // Send Direct Message with Envelope Animation
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecipientId || !subject.trim() || !content.trim()) return;

    setIsSubmitting(true);
    const chosenRecipient = recipientsList.find((r) => r.id === selectedRecipientId);
    setSealAnimationRecipient(chosenRecipient ? `${chosenRecipient.fullName} (${chosenRecipient.role.name})` : 'Recipient');

    try {
      await api.post('/messages/send', {
        recipientId: selectedRecipientId,
        subject: subject.trim(),
        content: content.trim(),
        category,
        priority,
        attachment: attachedFile || undefined,
      });

      // Launch the envelope sealing & flying animation!
      setShowSealAnimation(true);
    } catch (err: any) {
      setIsSubmitting(false);
      toast.error('Send Failed', err.response?.data?.message || 'Failed to dispatch message');
    }
  };

  // Dispatch Institutional Announcement
  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !content.trim()) return;

    const effectiveDept = announcementDept || user?.department || '';
    if (announcementScope === 'DEPARTMENT' && !effectiveDept) {
      toast.warning('Department Required', 'Please select a target department for this broadcast.');
      return;
    }

    setIsSubmitting(true);
    setSealAnimationRecipient(
      announcementScope === 'ALL'
        ? 'Campus-Wide Broadcast'
        : announcementScope === 'DEPARTMENT'
        ? `Department Broadcast (${effectiveDept})`
        : 'Class Broadcast'
    );

    try {
      await api.post('/messages/announcements', {
        subject: subject.trim(),
        content: content.trim(),
        category,
        priority,
        targetScope: announcementScope,
        targetDepartment: announcementScope === 'DEPARTMENT' ? effectiveDept : undefined,
        attachment: attachedFile || undefined,
      });

      setShowSealAnimation(true);
    } catch (err: any) {
      setIsSubmitting(false);
      toast.error('Broadcast Failed', err.response?.data?.message || 'Failed to dispatch announcement');
    }
  };

  // Handle Animation Complete
  const handleAnimationComplete = () => {
    setShowSealAnimation(false);
    setIsSubmitting(false);

    // Reset Form Fields
    setSubject('');
    setContent('');
    setSelectedRecipientId('');
    setAttachedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';

    // Switch to Sent tab and refresh
    setActiveTab('SENT');
    fetchSent();
    refreshUnreadCount();
  };

  // Send In-line Reply
  const handleSendReply = async () => {
    if (!selectedMessage || !replyContent.trim()) return;
    setIsReplying(true);

    try {
      const res = await api.post(`/messages/${selectedMessage.id}/reply`, {
        content: replyContent.trim(),
      });
      if (res.data?.success) {
        setSelectedMessage((prev) =>
          prev
            ? {
                ...prev,
                replies: [...(prev.replies || []), res.data.data],
              }
            : null
        );
        setReplyContent('');
      }
    } catch (err: any) {
      toast.error('Reply Failed', err.response?.data?.message || 'Failed to post reply');
    } finally {
      setIsReplying(false);
    }
  };

  // Priority badge styling
  const renderPriorityBadge = (p: MessagePriority) => {
    switch (p) {
      case 'URGENT':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-800 flex items-center gap-1">
            <AlertTriangle className="w-2.5 h-2.5" /> Urgent
          </span>
        );
      case 'HIGH':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            High
          </span>
        );
      case 'LOW':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Low
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-[#fbe6e9] text-[#800021] dark:bg-[#400010] dark:text-[#f0abb9]">
            Normal
          </span>
        );
    }
  };

  // Delivery badge styling
  const renderDeliveryBadge = (status: string) => {
    switch (status) {
      case 'READ':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 flex items-center gap-1">
            <CheckCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Read
          </span>
        );
      case 'DELIVERED':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-blue-600 dark:text-blue-400" /> Delivered
          </span>
        );
      case 'FAILED':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300">
            Failed
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 flex items-center gap-1">
            <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" /> Sent
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* SEAL ANIMATION POPUP */}
      <EnvelopeSealAnimation
        isOpen={showSealAnimation}
        onComplete={handleAnimationComplete}
        title="Institutional Message Dispatched"
        recipientLabel={sealAnimationRecipient}
      />

      {/* TOP HEADER & LIVE CONNECTION STATUS */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 bg-gradient-to-r from-[#800021] via-[#6d0722] to-[#243A66] rounded-3xl text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-white/5 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-white/20 text-[#FFE4D8] border border-white/10 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-[#FF69B4]" />
              Role-Based Messaging Center
            </span>
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-black/30 border border-white/10">
              <span
                className={`w-2 h-2 rounded-full ${
                  isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span className="text-white/80">
                {isConnected ? 'Real-Time Sync Active' : 'Polling Fallback Active'}
              </span>
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Institutional Communications & Circulars
          </h1>
          <p className="text-sm text-white/80 mt-1 max-w-2xl leading-relaxed">
            Authorized role-to-role messaging, department broadcasts, academic notifications, and delivery auditing.
          </p>
        </div>

        {/* Unread Statistics Pill */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 flex items-center gap-3 shadow-inner">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white font-black">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-black leading-none">{unreadCount}</p>
              <p className="text-[11px] text-[#FFE4D8] uppercase tracking-wider font-semibold mt-1">
                Unread Messages
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* NAVIGATION TABS */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EADDE0] dark:border-[#38232c] pb-3">
        <div className="flex items-center gap-2 bg-[#f4eaec] dark:bg-[#20151c] p-1.5 rounded-2xl">
          <button
            type="button"
            onClick={() => setActiveTab('INBOX')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'INBOX'
                ? 'bg-[#800021] text-white shadow-md'
                : 'text-[#81747A] dark:text-[#a89aa1] hover:text-[#292126] dark:hover:text-white'
            }`}
          >
            <Inbox className="w-4 h-4" />
            <span>Inbox</span>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-white text-[#800021]">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('COMPOSE')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'COMPOSE'
                ? 'bg-[#800021] text-white shadow-md'
                : 'text-[#81747A] dark:text-[#a89aa1] hover:text-[#292126] dark:hover:text-white'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Compose Message</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('SENT')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'SENT'
                ? 'bg-[#800021] text-white shadow-md'
                : 'text-[#81747A] dark:text-[#a89aa1] hover:text-[#292126] dark:hover:text-white'
            }`}
          >
            <SendHorizontal className="w-4 h-4" />
            <span>Sent Messages</span>
          </button>

          {canBroadcast && (
            <button
              type="button"
              onClick={() => setActiveTab('ANNOUNCEMENTS')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'ANNOUNCEMENTS'
                  ? 'bg-[#800021] text-white shadow-md'
                  : 'text-[#81747A] dark:text-[#a89aa1] hover:text-[#292126] dark:hover:text-white'
              }`}
            >
              <Megaphone className="w-4 h-4" />
              <span>Announcements Hub</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (activeTab === 'INBOX') fetchInbox();
            if (activeTab === 'SENT') fetchSent();
            refreshUnreadCount();
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#81747A] dark:text-[#a89aa1] hover:text-[#292126] dark:hover:text-white bg-white dark:bg-[#1e151b] border border-[#EADDE0] dark:border-[#38232c] shadow-xs cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: INBOX */}
      {/* ========================================================================= */}
      {activeTab === 'INBOX' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#38232c] shadow-xs">
            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', 'UNREAD', 'ANNOUNCEMENTS', 'ARCHIVED'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setInboxFilter(filter)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    inboxFilter === filter
                      ? 'bg-[#800021] text-white'
                      : 'bg-[#f4eaec] dark:bg-[#2a1b23] text-[#81747A] dark:text-[#a89aa1] hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  {filter === 'ALL' && 'All Messages'}
                  {filter === 'UNREAD' && 'Unread Only'}
                  {filter === 'ANNOUNCEMENTS' && 'Circulars / Announcements'}
                  {filter === 'ARCHIVED' && 'Archived'}
                </button>
              ))}
            </div>

            {/* Category Dropdown & Search */}
            <div className="flex items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]"
              >
                <option value="ALL">All Categories</option>
                {MESSAGE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#81747A] dark:text-[#a89aa1] absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search subject or sender..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchInbox()}
                  className="pl-8 pr-3 py-1.5 rounded-xl text-xs bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white placeholder:text-[#81747A] focus:outline-none focus:ring-2 focus:ring-[#800021] w-48 sm:w-60"
                />
              </div>
            </div>
          </div>

          {/* Inbox Messages List */}
          {isLoading ? (
            <div className="p-12 text-center bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#38232c]">
              <RefreshCw className="w-8 h-8 text-[#800021] dark:text-[#f0abb9] animate-spin mx-auto mb-3" />
              <p className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">
                Loading institutional communications...
              </p>
            </div>
          ) : inboxMessages.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#38232c]">
              <Inbox className="w-12 h-12 text-[#800021]/30 dark:text-[#f0abb9]/30 mx-auto mb-3" />
              <h3 className="text-sm font-black text-[#292126] dark:text-white">
                No Messages in this view
              </h3>
              <p className="text-xs text-[#81747A] dark:text-[#a89aa1] mt-1 max-w-sm mx-auto">
                All messages and departmental announcements will appear here when dispatched.
              </p>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#38232c] overflow-hidden divide-y divide-[#EADDE0] dark:divide-[#2e1d27] shadow-xs">
              {inboxMessages.map((item) => {
                const msg = item.message;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleOpenMessage(item)}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FFF8F6] dark:hover:bg-[#261821] transition-colors cursor-pointer ${
                      !item.isRead ? 'bg-[#fdf2f4]/50 dark:bg-[#400010]/20 font-semibold' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3.5 flex-1 min-w-0">
                      {/* Sender Avatar */}
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                          msg.isAnnouncement
                            ? 'bg-[#243A66] text-white shadow-xs'
                            : 'bg-[#800021] text-white shadow-xs'
                        }`}
                      >
                        {msg.isAnnouncement ? (
                          <Megaphone className="w-5 h-5" />
                        ) : (
                          msg.sender?.fullName?.charAt(0) || 'U'
                        )}
                      </div>

                      {/* Content details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="text-xs font-black text-[#292126] dark:text-white truncate">
                            {msg.sender?.fullName || 'Institutional Authority'}
                          </span>
                          <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-[#f4eaec] dark:bg-[#34202b] text-[#800021] dark:text-[#f0abb9]">
                            {msg.senderRole}
                          </span>
                          {msg.isAnnouncement && (
                            <span className="px-2 py-0.2 rounded-full text-[10px] font-black bg-[#243A66] text-white uppercase tracking-wider">
                              Broadcast
                            </span>
                          )}
                          {renderPriorityBadge(msg.priority)}
                        </div>

                        <p className="text-sm font-bold text-[#292126] dark:text-white truncate">
                          {msg.subject}
                        </p>
                        <p className="text-xs text-[#81747A] dark:text-[#c2b5bc] line-clamp-1 mt-0.5">
                          {msg.content}
                        </p>

                        <div className="flex items-center gap-3 mt-2 text-[11px] text-[#81747A] dark:text-[#a89aa1]">
                          <span className="font-medium text-[#800021] dark:text-[#f0abb9]">
                            {msg.category}
                          </span>
                          <span>•</span>
                          <span>{new Date(msg.createdAt).toLocaleString()}</span>
                          {msg.attachments && msg.attachments.length > 0 && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-1 font-bold text-[#243A66] dark:text-sky-300">
                                <Paperclip className="w-3 h-3" />
                                {msg.attachments.length} file(s)
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={(e) => handleToggleRead(item.id, item.isRead, e)}
                        title={item.isRead ? 'Mark Unread' : 'Mark Read'}
                        className="p-1.5 rounded-lg text-[#81747A] hover:text-[#800021] hover:bg-[#f4eaec] dark:hover:bg-[#34202b] transition-colors cursor-pointer"
                      >
                        {item.isRead ? (
                          <Mail className="w-4 h-4" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-[#800021] dark:text-[#f0abb9]" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleArchive(item.id, e)}
                        title="Archive Message"
                        className="p-1.5 rounded-lg text-[#81747A] hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                      >
                        <Archive className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenMessage(item)}
                        className="px-3 py-1.5 rounded-xl bg-[#800021] text-white text-xs font-bold hover:bg-[#66001a] transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: COMPOSE MESSAGE */}
      {/* ========================================================================= */}
      {activeTab === 'COMPOSE' && (
        <form
          onSubmit={handleSendMessage}
          className="bg-white dark:bg-[#1e151b] p-6 rounded-3xl border border-[#EADDE0] dark:border-[#38232c] shadow-md space-y-6 max-w-4xl mx-auto"
        >
          <div className="border-b border-[#EADDE0] dark:border-[#38232c] pb-4">
            <h2 className="text-lg font-black text-[#292126] dark:text-white flex items-center gap-2">
              <Send className="w-5 h-5 text-[#800021]" />
              Compose Role-Authorized Message
            </h2>
            <p className="text-xs text-[#81747A] dark:text-[#a89aa1] mt-0.5">
              Strict RBAC limits recipient selection to authorized institutional contacts.
            </p>
          </div>

          {/* Recipient Selection (Server Filtered) */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
              Authorized Recipient *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Type to filter authorized contacts..."
                value={recipientSearch}
                onChange={(e) => {
                  setRecipientSearch(e.target.value);
                  fetchRecipients(e.target.value);
                }}
                className="px-3.5 py-2.5 rounded-xl text-xs bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white placeholder:text-[#81747A] focus:outline-none focus:ring-2 focus:ring-[#800021]"
              />

              <select
                required
                value={selectedRecipientId}
                onChange={(e) => setSelectedRecipientId(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]"
              >
                <option value="">-- Choose Recipient ({recipientsList.length} Available) --</option>
                {recipientsList.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.fullName} ({rec.role?.name || 'Staff'}{rec.department ? ` • ${rec.department}` : ''})
                  </option>
                ))}
              </select>
            </div>
            {recipientsList.length === 0 && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                Note: No eligible recipients found matching your assigned department or institutional scope.
              </p>
            )}
          </div>

          {/* Category & Priority Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
                Message Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MessageCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]"
              >
                {MESSAGE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
                Institutional Priority
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`py-2 rounded-xl text-[11px] font-black transition-all cursor-pointer ${
                      priority === p
                        ? p === 'URGENT'
                          ? 'bg-red-600 text-white shadow-xs'
                          : p === 'HIGH'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-[#800021] text-white shadow-xs'
                        : 'bg-[#f4eaec] dark:bg-[#271922] text-[#81747A] dark:text-[#a89aa1] hover:bg-black/5'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Subject Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
              Subject *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Request for OD Approval / Regarding Mid-Term Schedule"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl text-xs bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white placeholder:text-[#81747A] focus:outline-none focus:ring-2 focus:ring-[#800021] font-semibold"
            />
          </div>

          {/* Content Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
              Message Content *
            </label>
            <textarea
              required
              rows={6}
              placeholder="Type your message with full academic or administrative details..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full p-4 rounded-2xl text-xs bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white placeholder:text-[#81747A] focus:outline-none focus:ring-2 focus:ring-[#800021] leading-relaxed resize-y font-sans"
            />
          </div>

          {/* Attachment Box */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5" />
                Institutional Attachment (Max 10MB)
              </span>
              <span className="text-[10px] text-[#81747A]">PDF, DOCX, XLSX, PNG, JPG</span>
            </label>

            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                className="text-xs file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#f4eaec] file:text-[#800021] hover:file:bg-[#eadde0] dark:file:bg-[#34202b] dark:file:text-[#f0abb9] cursor-pointer"
              />
              {attachedFile && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span className="font-bold truncate max-w-xs">{attachedFile.fileName}</span>
                  <span className="text-[10px]">
                    ({(attachedFile.fileSize / 1024).toFixed(1)} KB)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="p-1 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
            {fileError && <p className="text-xs font-bold text-red-600">{fileError}</p>}
          </div>

          {/* Submit Action */}
          <div className="pt-4 border-t border-[#EADDE0] dark:border-[#38232c] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setSubject('');
                setContent('');
                setSelectedRecipientId('');
                setAttachedFile(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-[#81747A] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              Reset
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !selectedRecipientId}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#800021] to-[#66001a] text-white text-xs font-black shadow-lg hover:shadow-xl transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Sealing & Dispatching...' : 'Dispatch Message (With Seal)'}</span>
            </button>
          </div>
        </form>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: SENT MESSAGES */}
      {/* ========================================================================= */}
      {activeTab === 'SENT' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#38232c] shadow-xs">
            <h2 className="text-sm font-black text-[#292126] dark:text-white flex items-center gap-2">
              <SendHorizontal className="w-4 h-4 text-[#800021]" />
              Dispatched Outbox & Delivery Tracking
            </h2>
            <div className="text-xs text-[#81747A] dark:text-[#a89aa1]">
              Total Dispatched: <span className="font-bold">{sentMessages.length}</span>
            </div>
          </div>

          {isLoading ? (
            <div className="p-12 text-center bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#38232c]">
              <RefreshCw className="w-8 h-8 text-[#800021] animate-spin mx-auto mb-3" />
              <p className="text-xs font-bold text-[#81747A]">Loading dispatched messages...</p>
            </div>
          ) : sentMessages.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#38232c]">
              <SendHorizontal className="w-12 h-12 text-[#800021]/30 mx-auto mb-3" />
              <h3 className="text-sm font-black text-[#292126] dark:text-white">
                No Dispatched Messages
              </h3>
              <p className="text-xs text-[#81747A] dark:text-[#a89aa1] mt-1">
                Messages you compose and send will be archived here with delivery receipts.
              </p>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#38232c] overflow-hidden divide-y divide-[#EADDE0] dark:divide-[#2e1d27] shadow-xs">
              {sentMessages.map((msg: any) => {
                const sentId = msg.messageId || msg.id;
                const totalRecipients = msg.recipientCount ?? msg.recipients?.length ?? 0;
                const readCount = msg.readCount ?? msg.recipients?.filter((r: any) => r.isRead).length ?? 0;

                return (
                  <div
                    key={sentId}
                    onClick={() => handleOpenSentMessage(msg)}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FFF8F6] dark:hover:bg-[#261821] transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#800021]/10 dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] flex items-center justify-center font-black shrink-0">
                        {msg.isAnnouncement ? (
                          <Megaphone className="w-5 h-5 text-[#243A66]" />
                        ) : (
                          <Mail className="w-5 h-5" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="text-xs font-black text-[#292126] dark:text-white truncate">
                            {msg.isAnnouncement
                              ? `Broadcast Scope: ${msg.targetScope || 'INSTITUTIONAL'}`
                              : msg.primaryRecipient
                              ? `To: ${msg.primaryRecipient}`
                              : totalRecipients === 1
                              ? `To: ${msg.recipients?.[0]?.recipient?.fullName || 'Recipient'}`
                              : `To: ${totalRecipients} Recipients`}
                          </span>
                          {renderDeliveryBadge(msg.deliveryStatus)}
                          {renderPriorityBadge(msg.priority)}
                        </div>

                        <p className="text-sm font-bold text-[#292126] dark:text-white truncate">
                          {msg.subject}
                        </p>
                        <p className="text-xs text-[#81747A] dark:text-[#c2b5bc] line-clamp-1 mt-0.5">
                          {msg.content || msg.contentPreview}
                        </p>

                        <div className="flex items-center gap-3 mt-2 text-[11px] text-[#81747A] dark:text-[#a89aa1]">
                          <span className="font-semibold text-[#800021] dark:text-[#f0abb9]">
                            {msg.category}
                          </span>
                          <span>•</span>
                          <span>{new Date(msg.createdAt).toLocaleString()}</span>
                          <span>•</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            Receipt: {readCount} / {totalRecipients} Read
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenSentMessage(msg);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#800021] text-white text-xs font-bold hover:bg-[#66001a] transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect Receipts</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: ANNOUNCEMENTS (AUTHORIZED ROLES ONLY) */}
      {/* ========================================================================= */}
      {activeTab === 'ANNOUNCEMENTS' && canBroadcast && (
        <form
          onSubmit={handleSendAnnouncement}
          className="bg-white dark:bg-[#1e151b] p-6 rounded-3xl border border-[#EADDE0] dark:border-[#38232c] shadow-md space-y-6 max-w-4xl mx-auto"
        >
          <div className="border-b border-[#EADDE0] dark:border-[#38232c] pb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#243A66] text-white flex items-center justify-center">
                <Megaphone className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-lg font-black text-[#292126] dark:text-white">
                  Institutional Announcement & Circular Broadcast
                </h2>
                <p className="text-xs text-[#81747A] dark:text-[#a89aa1]">
                  Dispatches verified official circulars to students and faculty matching the target scope.
                </p>
              </div>
            </div>
          </div>

          {/* Scope Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
              Broadcast Targeting Scope *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {['Super Admin', 'Admin', 'Principal'].includes(userRole) && (
                <button
                  type="button"
                  onClick={() => setAnnouncementScope('ALL')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    announcementScope === 'ALL'
                      ? 'border-[#800021] bg-[#fbe6e9] dark:bg-[#400010]/30 text-[#800021] dark:text-[#f0abb9]'
                      : 'border-[#EADDE0] dark:border-[#38232c] hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <Building className="w-5 h-5 mb-1.5" />
                  <p className="font-black text-xs">Campus-Wide</p>
                  <p className="text-[11px] opacity-80 mt-0.5">All College Students & Staff</p>
                </button>
              )}

              <button
                type="button"
                onClick={() => setAnnouncementScope('DEPARTMENT')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  announcementScope === 'DEPARTMENT'
                    ? 'border-[#800021] bg-[#fbe6e9] dark:bg-[#400010]/30 text-[#800021] dark:text-[#f0abb9]'
                    : 'border-[#EADDE0] dark:border-[#38232c] hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <Layers className="w-5 h-5 mb-1.5" />
                <p className="font-black text-xs">Department Specific</p>
                <p className="text-[11px] opacity-80 mt-0.5">Target Department Students</p>
              </button>

              <button
                type="button"
                onClick={() => setAnnouncementScope('CLASS')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  announcementScope === 'CLASS'
                    ? 'border-[#800021] bg-[#fbe6e9] dark:bg-[#400010]/30 text-[#800021] dark:text-[#f0abb9]'
                    : 'border-[#EADDE0] dark:border-[#38232c] hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <User className="w-5 h-5 mb-1.5" />
                <p className="font-black text-xs">Class / Section</p>
                <p className="text-[11px] opacity-80 mt-0.5">Assigned Class Batches</p>
              </button>
            </div>
          </div>

          {/* Department Specification if needed */}
          {announcementScope === 'DEPARTMENT' && (
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
                Target Department Name
              </label>
              <select
                value={announcementDept}
                onChange={(e) => setAnnouncementDept(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-xs bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#800021]"
              >
                <option value="">
                  {user?.department
                    ? `-- Default: ${user.department} --`
                    : '-- Select Target Department --'}
                </option>
                {departmentsList.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#81747A] dark:text-[#a89aa1]">
                Select a department from the dropdown or keep default to target your assigned department ({user?.department || 'Default'}).
              </p>
            </div>
          )}

          {/* Subject Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
              Circular / Announcement Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Circular: End Semester Examination Schedule & Hall Ticket Issuance"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl text-xs bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#800021]"
            />
          </div>

          {/* Category & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
                Announcement Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MessageCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]"
              >
                <option value="Examination Announcement">Examination Announcement</option>
                <option value="Academic Information">Academic Information</option>
                <option value="Administrative Notice">Administrative Notice</option>
                <option value="Meeting Notice">Meeting Notice</option>
                <option value="Emergency Alert">Emergency Alert</option>
                <option value="Fee Reminder">Fee Reminder</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
                Urgency Level
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`py-2 rounded-xl text-[11px] font-black transition-all cursor-pointer ${
                      priority === p
                        ? p === 'URGENT'
                          ? 'bg-red-600 text-white shadow-xs'
                          : p === 'HIGH'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-[#800021] text-white shadow-xs'
                        : 'bg-[#f4eaec] dark:bg-[#271922] text-[#81747A] dark:text-[#a89aa1]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Content Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
              Circular Body *
            </label>
            <textarea
              required
              rows={8}
              placeholder="Paste the full text of the circular, guidelines, dates, and instructions..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full p-4 rounded-2xl text-xs bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white placeholder:text-[#81747A] focus:outline-none focus:ring-2 focus:ring-[#800021] leading-relaxed resize-y font-sans"
            />
          </div>

          {/* Attachment Box */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5" />
                Upload Official PDF / Notice Copy
              </span>
              <span className="text-[10px] text-[#81747A]">Max 10MB</span>
            </label>

            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                className="text-xs file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#f4eaec] file:text-[#800021] hover:file:bg-[#eadde0] dark:file:bg-[#34202b] dark:file:text-[#f0abb9] cursor-pointer"
              />
              {attachedFile && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-800 dark:text-emerald-300 text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span className="font-bold truncate max-w-xs">{attachedFile.fileName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="p-1 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
            {fileError && <p className="text-xs font-bold text-red-600">{fileError}</p>}
          </div>

          {/* Dispatch Button */}
          <div className="pt-4 border-t border-[#EADDE0] dark:border-[#38232c] flex items-center justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#243A66] via-[#1b2b4d] to-[#800021] text-white text-xs font-black shadow-lg hover:shadow-xl transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Megaphone className="w-4 h-4" />
              <span>{isSubmitting ? 'Dispatching Broadcast...' : 'Broadcast Announcement (With Seal)'}</span>
            </button>
          </div>
        </form>
      )}

      {/* ========================================================================= */}
      {/* MESSAGE DETAILS MODAL & IN-LINE REPLY DRAWER */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {selectedMessage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-3xl bg-white dark:bg-[#1e151b] rounded-3xl border border-[#EADDE0] dark:border-[#38232c] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
            >
              {/* Header */}
              <div className="p-5 border-b border-[#EADDE0] dark:border-[#38232c] bg-gradient-to-r from-[#FFF8F6] to-white dark:from-[#20151c] dark:to-[#1e151b] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#800021] text-white flex items-center justify-center font-black">
                    {selectedMessage.isAnnouncement ? (
                      <Megaphone className="w-5 h-5 text-white" />
                    ) : (
                      selectedMessage.sender?.fullName?.charAt(0) || 'U'
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-black text-[#292126] dark:text-white">
                        {selectedMessage.subject}
                      </h3>
                      {renderPriorityBadge(selectedMessage.priority)}
                    </div>
                    <p className="text-xs text-[#81747A] dark:text-[#a89aa1]">
                      From: <span className="font-bold text-[#800021] dark:text-[#f0abb9]">{selectedMessage.sender?.fullName}</span> ({selectedMessage.senderRole}) • {new Date(selectedMessage.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedMessage(null)}
                  className="p-2 rounded-xl text-[#81747A] hover:text-[#292126] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 overflow-y-auto space-y-6 flex-1 text-left">
                {/* Meta Tags */}
                <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-[#EADDE0] dark:border-[#38232c] text-xs">
                  <span className="px-2.5 py-1 rounded-xl bg-[#f4eaec] dark:bg-[#34202b] text-[#800021] dark:text-[#f0abb9] font-bold">
                    Category: {selectedMessage.category}
                  </span>
                  {selectedMessage.isAnnouncement && (
                    <span className="px-2.5 py-1 rounded-xl bg-[#243A66] text-white font-bold">
                      Target Scope: {selectedMessage.targetScope}
                    </span>
                  )}
                  {selectedMessage.deliveryStatus && (
                    <span>Status: {renderDeliveryBadge(selectedMessage.deliveryStatus)}</span>
                  )}
                </div>

                {/* Message Content */}
                <div className="text-xs text-[#292126] dark:text-[#e4dbe0] leading-relaxed whitespace-pre-wrap font-sans bg-[#FFF8F6] dark:bg-[#160f13] p-4 rounded-2xl border border-[#EADDE0] dark:border-[#38232c]">
                  {selectedMessage.content}
                </div>

                {/* Attachments */}
                {selectedMessage.attachments && selectedMessage.attachments.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-black uppercase tracking-wider text-[#292126] dark:text-white flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-[#800021]" />
                      Attached Documents ({selectedMessage.attachments.length})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {selectedMessage.attachments.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => handleDownloadAttachment(att)}
                          className="flex items-center justify-between p-3 rounded-xl bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] hover:border-[#800021] transition-all group text-left cursor-pointer w-full"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="w-4 h-4 text-[#800021] dark:text-[#f0abb9] shrink-0" />
                            <div className="truncate">
                              <p className="text-xs font-bold text-[#292126] dark:text-white truncate">
                                {att.originalName || att.fileName}
                              </p>
                              <p className="text-[10px] text-[#81747A]">
                                {(att.fileSize / 1024).toFixed(1)} KB
                              </p>
                            </div>
                          </div>
                          <Download className="w-4 h-4 text-[#81747A] group-hover:text-[#800021] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recipients Audit (Sent Messages View) */}
                {selectedMessage.recipients && selectedMessage.recipients.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-black uppercase tracking-wider text-[#292126] dark:text-white flex items-center gap-1.5">
                      <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                      Recipient Delivery & Read Audit ({selectedMessage.recipients.length})
                    </p>
                    <div className="max-h-36 overflow-y-auto divide-y divide-[#EADDE0] dark:divide-[#2e1d27] border border-[#EADDE0] dark:border-[#38232c] rounded-xl">
                      {selectedMessage.recipients.map((rec) => (
                        <div
                          key={rec.id}
                          className="p-2.5 flex items-center justify-between text-xs hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          <div className="flex items-center gap-2">
                            <User className="w-3.5 h-3.5 text-[#81747A]" />
                            <span className="font-bold text-[#292126] dark:text-white">
                              {rec.recipient?.fullName}
                            </span>
                            <span className="text-[10px] text-[#81747A]">({rec.recipientRole})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {rec.isRead ? (
                              <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                                <CheckCheck className="w-3 h-3" /> Read at {new Date(rec.readAt!).toLocaleTimeString()}
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-amber-600 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Delivered (Unread)
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Past Thread Replies */}
                {selectedMessage.replies && selectedMessage.replies.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-[#EADDE0] dark:border-[#38232c]">
                    <p className="text-xs font-black uppercase tracking-wider text-[#292126] dark:text-white">
                      Conversation Thread ({selectedMessage.replies.length} Replies)
                    </p>
                    {selectedMessage.replies.map((rep) => (
                      <div
                        key={rep.id}
                        className="p-3.5 rounded-xl bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-black text-[#800021] dark:text-[#f0abb9]">
                            {rep.sender?.fullName} ({rep.senderRole})
                          </span>
                          <span className="text-[10px] text-[#81747A]">
                            {new Date(rep.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-[#292126] dark:text-[#e4dbe0] leading-relaxed whitespace-pre-wrap">
                          {rep.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* In-line Reply Field (If Allow Reply is True) */}
                {selectedMessage.allowReply && !selectedMessage.isAnnouncement && (
                  <div className="pt-2 border-t border-[#EADDE0] dark:border-[#38232c] space-y-2">
                    <label className="text-xs font-black uppercase tracking-wider text-[#292126] dark:text-white flex items-center gap-1.5">
                      <Reply className="w-3.5 h-3.5 text-[#800021]" />
                      Post Direct Response
                    </label>
                    <div className="flex gap-2">
                      <textarea
                        rows={2}
                        placeholder="Write your official response to this conversation..."
                        value={replyContent}
                        onChange={(e) => setReplyContent(e.target.value)}
                        className="flex-1 p-3 rounded-xl text-xs bg-[#FFF8F6] dark:bg-[#160f13] border border-[#EADDE0] dark:border-[#38232c] text-[#292126] dark:text-white placeholder:text-[#81747A] focus:outline-none focus:ring-2 focus:ring-[#800021] resize-none"
                      />
                      <button
                        type="button"
                        disabled={isReplying || !replyContent.trim()}
                        onClick={handleSendReply}
                        className="px-4 rounded-xl bg-[#800021] text-white text-xs font-bold hover:bg-[#66001a] transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{isReplying ? 'Posting...' : 'Reply'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MessagingCenterPage;

