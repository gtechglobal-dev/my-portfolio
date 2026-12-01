import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { CornerUpLeft, MessageCircle, Mic, Paperclip, Send, Smile, Trash2, X } from 'lucide-react';
import { fileToDataUrl, getClientToken, schoolsApi } from '../lib/schools';

interface ReplyTo { id: string; senderName: string; message: string; }
interface ChatMessage {
  id: string;
  projectId?: string;
  senderId?: string;
  senderName?: string;
  senderRole?: string;
  message?: string;
  read?: boolean;
  channel?: string;
  voiceFileId?: string;
  fileName?: string;
  mimeType?: string;
  replyTo?: ReplyTo;
  createdAt?: string;
  local?: boolean;
}

interface ChatBoxProps {
  projectId?: string;
  title?: string;
  compact?: boolean;
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the voice note.'));
    reader.readAsDataURL(blob);
  });
}

const EMOJIS = ['😀','😁','😂','🤣','😊','😍','😘','👍','🙏','👏','🔥','🎉','✅','❤️','💯','😎','🤔','😢','👋','✨','⭐','🙌','💪','👌','🥳','🤝','📌','🫡'];

function welcomeMessage(): ChatMessage {
  return {
    id: 'local-welcome',
    senderRole: 'admin',
    senderName: 'Support',
    message: 'Welcome back! How can we help you today?',
    createdAt: new Date().toISOString(),
    local: true,
  };
}

export default function ChatBox({ projectId, title = 'School support', compact = false }: ChatBoxProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [unseen, setUnseen] = useState(0);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [replyTo, setReplyTo] = useState<ReplyTo | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [showEmojis, setShowEmojis] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const seenRef = useRef<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioUrlsRef = useRef<Record<string, string>>({});
  const panelRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const mountedRef = useRef(true);
  const welcomedRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!getClientToken()) return;
    try {
      const data = await schoolsApi.getMessages();
      const list = Array.isArray(data?.messages) ? (data.messages as ChatMessage[]) : [];
      if (mountedRef.current) {
        setMessages((prev) => {
          const welcome = prev.find((m) => m.id === 'local-welcome');
          const base = welcome && !list.some((m) => m.id === welcome.id) ? [...list, welcome] : list;
          return base.slice().sort((a, b) => {
            if (a.id === 'local-welcome') return -1;
            if (b.id === 'local-welcome') return 1;
            return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
          });
        });
      }
    } catch (refreshError) {
      if (mountedRef.current) setError(messageOf(refreshError));
    }
  }, []);

  useEffect(() => {
    if (!getClientToken() || welcomedRef.current) return;
    welcomedRef.current = true;
    setMessages((prev) => (prev.some((m) => m.id === 'local-welcome') ? prev : [welcomeMessage(), ...prev]));
  }, []);

  useEffect(() => {
    if (!menuId) return;
    const close = () => setMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuId]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || toggleRef.current?.contains(target)) return;
      setOpen(false);
      setMenuId(null);
      setShowEmojis(false);
      setConfirmClear(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    mountedRef.current = true;
    if (!getClientToken()) return;
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 8000);
    return () => {
      mountedRef.current = false;
      window.clearInterval(timer);
    };
  }, [refresh]);

  useEffect(() => {
    if (open) {
      messages.forEach((item) => seenRef.current.add(item.id));
      setUnseen(0);
      return;
    }
    const fresh = messages.filter((item) =>
      (item.senderRole === 'admin' || item.senderRole === 'telegram' || item.channel === 'telegram')
      && !item.read
      && !seenRef.current.has(item.id),
    );
    if (!fresh.length) return;
    fresh.forEach((item) => seenRef.current.add(item.id));
    setUnseen((value) => value + fresh.length);
  }, [messages, open]);

  useEffect(() => {
    if (!getClientToken()) return;
    let cancelled = false;
    const ids = Array.from(new Set(messages.map((item) => item.voiceFileId).filter((id): id is string => Boolean(id))));
    ids.forEach((id) => {
      if (audioUrlsRef.current[id]) return;
      void schoolsApi.fetchVoiceBlob(id).then((url) => {
        if (!mountedRef.current || cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        audioUrlsRef.current[id] = url;
        setAudioUrls({ ...audioUrlsRef.current });
      }).catch(() => undefined);
    });
    return () => { cancelled = true; };
  }, [messages]);

  useEffect(() => () => {
    Object.values(audioUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);



  const send = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !getClientToken()) return;
    setBusy(true);
    try {
      await schoolsApi.sendMessage(text, replyTo?.id);
      setDraft('');
      setReplyTo(null);
      setShowEmojis(false);
      await refresh();
    } catch (sendError) {
      setError(messageOf(sendError));
    } finally {
      setBusy(false);
    }
  };

  const startReply = (item: ChatMessage) => {
    setReplyTo({ id: item.id, senderName: item.senderName || (item.senderRole === 'client' ? 'You' : 'Support'), message: String(item.message || item.fileName || 'Attachment').slice(0, 140) });
    setMenuId(null);
    inputRef.current?.focus();
  };

  const deleteMessage = async (id: string) => {
    setBusy(true);
    try {
      await schoolsApi.deleteMessage(id);
      setMenuId(null);
      setConfirmDeleteId(null);
      await refresh();
    } catch (deleteError) {
      setError(messageOf(deleteError));
    } finally {
      setBusy(false);
    }
  };

  const clearChats = async () => {
    setBusy(true);
    try {
      await schoolsApi.clearMessages();
      setMessages([welcomeMessage()]);
      setUnseen(0);
      setConfirmClear(false);
    } catch (clearError) {
      setError(messageOf(clearError));
    } finally {
      setBusy(false);
    }
  };

  const attach = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const data = await fileToDataUrl(file);
      if (typeof schoolsApi.uploadDocument === 'function') {
        await schoolsApi.uploadDocument({
          title: file.name,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          category: 'other',
          data,
        });
      } else if (file.type.startsWith('audio/')) {
        await schoolsApi.sendVoice({ fileName: file.name, mimeType: file.type || 'audio/webm', data });
      } else {
        window.alert('Only PDF, images and audio files can be attached.');
        return;
      }
      await schoolsApi.sendMessage(`Attached: ${file.name}`);
      await refresh();
    } catch (attachError) {
      setError(messageOf(attachError));
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  };

  const toggleRecording = async () => {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (streamRef.current === stream) streamRef.current = null;
        if (recorderRef.current === recorder) recorderRef.current = null;
        if (!mountedRef.current) return;
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        void (async () => {
          try {
            const data = await blobToDataUrl(blob);
            await schoolsApi.sendVoice({ fileName: 'voice-note.webm', mimeType: blob.type || 'audio/webm', data });
            await refresh();
          } catch (voiceError) {
            if (mountedRef.current) setError(messageOf(voiceError));
          }
        })();
      };
      recorder.start();
      setRecording(true);
    } catch (recordError) {
      setError(messageOf(recordError));
    }
  };

  return (
    <>
      {open && (
        <section ref={panelRef} className={`chat-panel${compact ? ' chat-panel-compact' : ''}`} role="dialog" aria-label={title} data-project-id={projectId}>
          <header className="chat-header">
            <div className="chat-header-text">
              <strong>{title}</strong>
              <span>{getClientToken() ? 'We usually reply in a few minutes' : 'Sign in to chat'}</span>
            </div>
            <div className="chat-header-actions">
              {getClientToken() && (
                <button type="button" className="chat-header-btn" onClick={() => setConfirmClear(true)} disabled={busy || !messages.some((m) => !m.local)}>
                  Clear all
                </button>
              )}
              <button type="button" className="chat-close" onClick={() => setOpen(false)} aria-label="Close chat">
                <X size={16} />
              </button>
            </div>
          </header>

          {confirmClear && (
            <div className="chat-confirm">
              <div className="chat-confirm-card">
                <strong>Clear all chats?</strong>
                <p>This removes all messages from this chat for you.</p>
                <div className="chat-confirm-actions">
                  <button type="button" onClick={() => setConfirmClear(false)} disabled={busy}>Cancel</button>
                  <button type="button" className="danger" onClick={() => void clearChats()} disabled={busy}>Clear</button>
                </div>
              </div>
            </div>
          )}
          {confirmDeleteId && (
            <div className="chat-confirm">
              <div className="chat-confirm-card">
                <strong>Delete message?</strong>
                <p>This removes this message from your chat.</p>
                <div className="chat-confirm-actions">
                  <button type="button" onClick={() => setConfirmDeleteId(null)} disabled={busy}>Cancel</button>
                  <button type="button" className="danger" onClick={() => void deleteMessage(confirmDeleteId)} disabled={busy}>Delete</button>
                </div>
              </div>
            </div>
          )}

          <div className="chat-messages">
            {messages.map((item) => (
              <div
                key={item.id}
                className={`chat-bubble ${item.senderRole === 'client' ? 'chat-bubble-own' : 'chat-bubble-other'}`}
                onContextMenu={(e) => { if (item.local || !getClientToken()) return; e.preventDefault(); setMenuId(item.id); }}
              >
                {item.senderName && item.senderRole !== 'client' && <span className="chat-bubble-sender">{item.senderName}</span>}
                {item.replyTo && (
                  <div className="chat-reply-ref">
                    <strong>{item.replyTo.senderName}</strong>
                    <span>{item.replyTo.message}</span>
                  </div>
                )}
                {item.message && <span>{item.message}</span>}
                {item.voiceFileId && audioUrls[item.voiceFileId] && (
                  <audio className="chat-audio" controls src={audioUrls[item.voiceFileId]} />
                )}
                {item.fileName && <span className="chat-bubble-file">{item.fileName}</span>}
                <div className="chat-bubble-meta">
                  {item.createdAt && <span className="chat-bubble-time">{new Date(item.createdAt).toLocaleString()}</span>}
                  {!item.local && getClientToken() && (
                    <div className="chat-bubble-actions">
                      <button type="button" className="chat-bubble-action" onClick={(e) => { e.stopPropagation(); startReply(item); }} aria-label="Reply"><CornerUpLeft size={12} /></button>
                      <button type="button" className="chat-bubble-action" onClick={(e) => { e.stopPropagation(); setMenuId((v) => v === item.id ? null : item.id); }} aria-label="Message actions">⋯</button>
                    </div>
                  )}
                </div>
                {menuId === item.id && !item.local && (
                  <div className="chat-msg-menu" onClick={(e) => e.stopPropagation()}>
                    <button type="button" onClick={() => startReply(item)}><CornerUpLeft size={14} /> Reply</button>
                    <button type="button" className="danger" onClick={() => { setMenuId(null); setConfirmDeleteId(item.id); }}><Trash2 size={14} /> Delete</button>
                  </div>
                )}
              </div>
            ))}
            {!messages.length && <p className="chat-empty">No messages yet. Send a message to reach school support.</p>}
            {error && <p className="chat-error">{error}</p>}
          </div>

          {replyTo && (
            <div className="chat-reply-bar">
              <div className="chat-reply-bar-text">
                <strong>Replying to {replyTo.senderName}</strong>
                <span>{replyTo.message}</span>
              </div>
              <button type="button" className="chat-reply-bar-close" onClick={() => setReplyTo(null)} aria-label="Cancel reply"><X size={14} /></button>
            </div>
          )}
          {showEmojis && (
            <div className="chat-emoji-picker">
              {EMOJIS.map((emoji) => (
                <button key={emoji} type="button" onClick={() => { setDraft((d) => d + emoji); inputRef.current?.focus(); }}>{emoji}</button>
              ))}
            </div>
          )}
          <form className="chat-composer" onSubmit={send}>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,image/*,audio/*"
              hidden
              onChange={(event) => void attach(event)}
            />
            <button type="button" className="chat-attach" onClick={() => fileRef.current?.click()} aria-label="Attach file">
              <Paperclip size={16} />
            </button>
            <button type="button" className="chat-attach" onClick={() => setShowEmojis((v) => !v)} aria-label="Emoji">
              <Smile size={16} />
            </button>
            <button
              type="button"
              className={`chat-voice${recording ? ' chat-voice-active' : ''}`}
              onClick={() => void toggleRecording()}
              aria-label={recording ? 'Stop recording' : 'Record voice note'}
            >
              <Mic size={16} />
            </button>
            <input
              ref={inputRef}
              className="chat-input"
              placeholder="Write a message"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button type="submit" className="chat-send" disabled={busy || !draft.trim()} aria-label="Send message">
              <Send size={16} />
            </button>
          </form>
        </section>
      )}

      <button ref={toggleRef} type="button" className="chat-toggle" onClick={() => setOpen((value) => !value)} aria-label={open ? 'Close chat' : 'Open chat'}>
        <MessageCircle size={18} />
        <span>Chat</span>
        {unseen > 0 && <span className="chat-unread">{unseen}</span>}
      </button>
    </>
  );
}
