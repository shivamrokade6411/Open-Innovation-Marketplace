'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, MessageSquare, Plus, Search, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { api } from '../../../services/api';
import { useSocket } from '../../../hooks/useSocket';
import { selectCurrentUser, selectIsAuthenticated } from '../../../store/authSlice';
import { Avatar } from '../../../components/ui/Avatar';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';

interface Participant {
  _id: string;
  name: string;
  avatar?: string;
  role?: string;
}

interface ConversationRecord {
  _id: string;
  participants: Participant[];
  lastMessage?: string;
  lastActivity: string;
  unreadCount?: number;
}

interface MessageRecord {
  _id: string;
  conversationId: string;
  senderId: Participant | string;
  content: string;
  createdAt: string;
}

export default function MessagesPage(): JSX.Element {
  const user = useSelector(selectCurrentUser);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const myId = user?.id ?? user?._id ?? '';
  const socket = useSocket('/chat', isAuthenticated);

  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [loadingConvos, setLoadingConvos] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);

  const [showNewModal, setShowNewModal] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Participant[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadConversations = async () => {
    try {
      const res = await api.get('/api/messages/conversations');
      const list = (res.data?.data ?? []) as ConversationRecord[];
      setConversations(list);
      if (!selectedId && list.length > 0) {
        setSelectedId(list[0]._id);
      }
    } catch {
      toast.error('Failed to load conversations.');
    } finally {
      setLoadingConvos(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      void loadConversations();
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    setLoadingMsgs(true);
    api
      .get(`/api/messages/conversations/${selectedId}/messages`)
      .then((res) => {
        if (active) {
          setMessages(res.data?.data ?? []);
          setConversations((prev) =>
            prev.map((c) => (c._id === selectedId ? { ...c, unreadCount: 0 } : c))
          );
        }
      })
      .catch(() => {
        if (active) toast.error('Failed to load messages.');
      })
      .finally(() => {
        if (active) setLoadingMsgs(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  useEffect(() => {
    if (!socket || !selectedId) return;
    socket.emit('join_conversation', selectedId);
    const handleIncoming = (msg: MessageRecord) => {
      if (msg.conversationId === selectedId) {
        setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      }
      setConversations((prev) =>
        prev.map((c) =>
          c._id === msg.conversationId
            ? { ...c, lastMessage: msg.content, lastActivity: msg.createdAt }
            : c
        )
      );
    };
    socket.on('message_received', handleIncoming);
    return () => {
      socket.emit('leave_conversation', selectedId);
      socket.off('message_received', handleIncoming);
    };
  }, [socket, selectedId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!showNewModal) return;
    const timer = setTimeout(() => {
      api
        .get(`/api/messages/users?q=${encodeURIComponent(userSearch)}`)
        .then((res) => setSearchResults(res.data?.data ?? []))
        .catch(() => undefined);
    }, 200);
    return () => clearTimeout(timer);
  }, [showNewModal, userSearch]);

  const handleStartConversation = async (recipientId: string) => {
    try {
      const res = await api.post('/api/messages/conversations', { recipientId });
      const convo = res.data?.data as ConversationRecord;
      if (convo?._id) {
        setConversations((prev) => (prev.some((c) => c._id === convo._id) ? prev : [convo, ...prev]));
        setSelectedId(convo._id);
      }
      setShowNewModal(false);
      setUserSearch('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Could not start conversation.');
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedId || !draft.trim()) return;
    const content = draft.trim();
    setSending(true);
    try {
      const res = await api.post(`/api/messages/conversations/${selectedId}/messages`, { content });
      const created = res.data?.data as MessageRecord;
      if (created) {
        setMessages((prev) => (prev.some((m) => m._id === created._id) ? prev : [...prev, created]));
        setConversations((prev) =>
          prev.map((c) =>
            c._id === selectedId ? { ...c, lastMessage: content, lastActivity: created.createdAt } : c
          )
        );
      }
      setDraft('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const getOtherParticipant = (c: ConversationRecord): Participant | undefined =>
    c.participants.find((p) => String(p._id) !== myId) ?? c.participants[0];

  const activeConversation = conversations.find((c) => c._id === selectedId);
  const otherUser = activeConversation ? getOtherParticipant(activeConversation) : undefined;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Messages</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Real-time conversations persisted securely in MongoDB.
          </p>
        </div>
        <Button size="sm" onClick={() => setShowNewModal(true)}>
          <Plus className="h-4 w-4" /> New Message
        </Button>
      </div>

      <div className="grid min-h-[540px] gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="flex flex-col border border-slate-200 dark:border-white/10 p-3">
          {loadingConvos ? (
            <div className="flex flex-1 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-sm text-slate-500">
              <MessageSquare className="h-8 w-8 text-slate-400" />
              <p className="mt-2">No conversations yet.</p>
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="mt-2 font-medium text-indigo-500 hover:underline"
              >
                Start a chat
              </button>
            </div>
          ) : (
            <div className="space-y-1.5 overflow-y-auto">
              {conversations.map((convo) => {
                const other = getOtherParticipant(convo);
                const isSelected = convo._id === selectedId;
                return (
                  <button
                    key={convo._id}
                    type="button"
                    onClick={() => setSelectedId(convo._id)}
                    className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
                      isSelected
                        ? 'bg-indigo-500/15 text-slate-900 dark:text-white'
                        : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Avatar src={other?.avatar} name={other?.name ?? 'User'} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">{other?.name ?? 'User'}</span>
                        {Number(convo.unreadCount ?? 0) > 0 && (
                          <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {convo.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {convo.lastMessage || 'No messages yet'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="flex flex-col border border-slate-200 dark:border-white/10 p-4">
          {!activeConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-slate-500">
              <MessageSquare className="h-10 w-10 text-slate-400" />
              <p className="mt-3 text-sm">Select a conversation or start a new message.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
                <Avatar src={otherUser?.avatar} name={otherUser?.name ?? 'User'} size="sm" />
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{otherUser?.name ?? 'User'}</div>
                  <div className="text-xs capitalize text-slate-500 dark:text-slate-400">{otherUser?.role ?? 'member'}</div>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto py-4 max-h-[400px]">
                {loadingMsgs ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
                  </div>
                ) : messages.length === 0 ? (
                  <p className="text-center text-sm text-slate-500">Say hello to start the conversation!</p>
                ) : (
                  messages.map((msg) => {
                    const senderId = typeof msg.senderId === 'object' ? String(msg.senderId._id) : String(msg.senderId);
                    const isMine = senderId === myId;
                    return (
                      <div key={msg._id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                            isMine
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                          <p className={`mt-1 text-[10px] ${isMine ? 'text-indigo-200' : 'text-slate-400'}`}>
                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={(e) => void handleSend(e)} className="mt-2 flex gap-2 border-t border-slate-200 dark:border-white/10 pt-3">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                />
                <Button type="submit" disabled={!draft.trim() || sending} loading={sending}>
                  <Send className="h-4 w-4" /> Send
                </Button>
              </form>
            </>
          )}
        </Card>
      </div>

      {showNewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setShowNewModal(false)}
        >
          <Card className="w-full max-w-md border border-slate-200 dark:border-white/10 p-5" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Start New Conversation</h2>
            <div className="relative mt-4">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                autoFocus
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name..."
                className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 py-2.5 pl-9 pr-4 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
              />
            </div>
            <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
              {searchResults.length === 0 ? (
                <p className="py-4 text-center text-sm text-slate-500">No users found.</p>
              ) : (
                searchResults.map((u) => (
                  <button
                    key={u._id}
                    type="button"
                    onClick={() => void handleStartConversation(u._id)}
                    className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-slate-100 dark:hover:bg-white/5"
                  >
                    <Avatar src={u.avatar} name={u.name} size="sm" />
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{u.name}</div>
                      <div className="text-xs capitalize text-slate-500">{u.role}</div>
                    </div>
                  </button>
                ))
              )}
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setShowNewModal(false)}>
                Close
              </Button>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}
