import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  MessageCircle, X, Send, Paperclip, Download, FileText, FileImage,
  FileSpreadsheet, File, Pencil, Trash2, Check, Image as ImageIcon
} from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import moment from 'moment';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

function fileIcon(type) {
  if (!type) return <File className="w-4 h-4" />;
  if (type.startsWith('image/')) return <FileImage className="w-4 h-4 text-cyan-400" />;
  if (type.includes('pdf')) return <FileText className="w-4 h-4 text-rose-400" />;
  if (type.includes('sheet') || type.includes('excel') || type.includes('csv')) return <FileSpreadsheet className="w-4 h-4 text-emerald-400" />;
  return <FileText className="w-4 h-4 text-blue-400" />;
}

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function AttachmentCard({ url, name, type, size, isMe }) {
  const isImage = type?.startsWith('image/');
  if (isImage) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="block mt-1 rounded-lg overflow-hidden max-w-[180px]">
        <img src={url} alt={name} className="rounded-lg object-cover max-h-40 w-full" />
        {name && <p className="text-[9px] opacity-50 mt-0.5 truncate">{name}</p>}
      </a>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer"
      className={`mt-1 flex items-center gap-2 px-3 py-2 rounded-xl border transition-colors ${isMe ? 'border-white/20 bg-white/10 hover:bg-white/20' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}>
      {fileIcon(type)}
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-semibold truncate">{name || 'Attachment'}</p>
        {size && <p className="text-[9px] opacity-50">{formatBytes(size)}</p>}
      </div>
      <Download className="w-3.5 h-3.5 opacity-50 shrink-0" />
    </a>
  );
}

function ContextMenu({ x, y, onEdit, onDeleteForMe, onDeleteForEveryone, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);
    return () => { document.removeEventListener('mousedown', handler); document.removeEventListener('touchstart', handler); };
  }, [onClose]);

  return (
    <div ref={ref}
      className="fixed z-[9999] rounded-xl overflow-hidden shadow-2xl border border-white/10 text-xs"
      style={{ top: y, left: x, minWidth: 160, background: 'rgba(14,20,36,0.98)', backdropFilter: 'blur(24px)' }}>
      {onEdit && (
        <button className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-white/10 text-white/80 transition-colors"
          onClick={() => { onEdit(); onClose(); }}>
          <Pencil className="w-3.5 h-3.5 text-cyan-400" /> Edit
        </button>
      )}
      <button className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-white/10 text-white/80 transition-colors"
        onClick={() => { onDeleteForMe(); onClose(); }}>
        <Trash2 className="w-3.5 h-3.5 text-amber-400" /> Delete for me
      </button>
      {onDeleteForEveryone && (
        <button className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-red-500/10 text-rose-400 transition-colors"
          onClick={() => { onDeleteForEveryone(); onClose(); }}>
          <Trash2 className="w-3.5 h-3.5" /> Delete for everyone
        </button>
      )}
    </div>
  );
}

const FAB_SIZE = 56;
const SIDE_MARGIN = 12;
const BOTTOM_NAV_HEIGHT = 80;

export default function QuickChatButton({ user }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [attachment, setAttachment] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [imageViewer, setImageViewer] = useState(null);

  // Draggable FAB position — starts bottom-right
  const [pos, setPos] = useState({ x: window.innerWidth - FAB_SIZE - SIDE_MARGIN, y: window.innerHeight - FAB_SIZE - BOTTOM_NAV_HEIGHT });
  const [isDocked, setIsDocked] = useState(false); // true = peeking from side
  const dragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0, px: 0, py: 0 });
  const didMove = useRef(false);
  const dockTimer = useRef(null);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const longPressTimer = useRef(null);
  const queryClient = useQueryClient();

  // Auto-dock to right side after 10 seconds of inactivity
  const resetDockTimer = useCallback(() => {
    if (dockTimer.current) clearTimeout(dockTimer.current);
    setIsDocked(false);
    dockTimer.current = setTimeout(() => {
      setIsDocked(true);
    }, 10000);
  }, []);

  useEffect(() => {
    resetDockTimer();
    return () => { if (dockTimer.current) clearTimeout(dockTimer.current); };
  }, []);

  // When docked, snap X to right edge (peek: half the button visible)
  const dockX = window.innerWidth - FAB_SIZE / 2 - 4;

  const { data: messages = [] } = useQuery({
    queryKey: ['staff-chat-messages'],
    queryFn: () => base44.entities.Message.filter({ message_type: 'chat' }, '-created_date', 50),
    enabled: !!user?.email && open,
    staleTime: 10000,
    refetchInterval: open ? 10000 : false,
  });

  const visibleMessages = messages.filter(m => {
    if (m.deleted_for?.includes(user?.email)) return false;
    if (!m.recipient_email || m.recipient_email === '' || m.sender_email === user?.email || m.recipient_email === user?.email) return true;
    return false;
  });

  const unread = messages.filter(m =>
    m.sender_email !== user?.email &&
    !m.seen_by?.includes(user?.email) &&
    !m.deleted_for?.includes(user?.email) &&
    (!m.recipient_email || m.recipient_email === '' || m.recipient_email === user?.email)
  ).length;

  useEffect(() => {
    if (open) setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  }, [open, visibleMessages.length]);

  // Pointer drag handlers (works for both mouse and touch)
  const onPointerDown = useCallback((e) => {
    dragging.current = true;
    didMove.current = false;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    dragStart.current = { x: clientX, y: clientY, px: pos.x, py: pos.y };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }, [pos]);

  const onPointerMove = useCallback((e) => {
    if (!dragging.current) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const dx = clientX - dragStart.current.x;
    const dy = clientY - dragStart.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) didMove.current = true;
    const newX = Math.max(0, Math.min(window.innerWidth - FAB_SIZE, dragStart.current.px + dx));
    const newY = Math.max(0, Math.min(window.innerHeight - FAB_SIZE - 20, dragStart.current.py + dy));
    setPos({ x: newX, y: newY });
    setIsDocked(false);
  }, []);

  const onPointerUp = useCallback((e) => {
    if (!dragging.current) return;
    dragging.current = false;

    if (!didMove.current) {
      // It was a tap — open/close chat
      setOpen(v => !v);
      resetDockTimer();
      return;
    }

    // Snap to nearest horizontal edge
    const midX = window.innerWidth / 2;
    const snapRight = pos.x + FAB_SIZE / 2 > midX;
    const snappedX = snapRight
      ? window.innerWidth - FAB_SIZE - SIDE_MARGIN
      : SIDE_MARGIN;
    setPos(p => ({ ...p, x: snappedX }));
    resetDockTimer();
  }, [pos, resetDockTimer]);

  // Attach touch events for mobile drag
  const fabRef = useRef(null);
  useEffect(() => {
    const el = fabRef.current;
    if (!el) return;
    const opts = { passive: false };
    const move = (e) => { e.preventDefault(); onPointerMove(e); };
    const up = (e) => onPointerUp(e);
    el.addEventListener('touchmove', move, opts);
    el.addEventListener('touchend', up);
    return () => { el.removeEventListener('touchmove', move); el.removeEventListener('touchend', up); };
  }, [onPointerMove, onPointerUp]);

  const sendMsg = useMutation({
    mutationFn: async ({ txt, attachmentData }) => base44.entities.Message.create({
      text: txt || '',
      message_type: 'chat',
      sender_name: user?.full_name,
      sender_email: user?.email,
      sender_role: user?.role,
      recipient_email: '',
      seen_by: [user?.email],
      ...(attachmentData || {}),
    }),
    onSuccess: () => {
      setText('');
      setAttachment(null);
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['staff-chat-messages'] });
    },
  });

  const editMsg = useMutation({
    mutationFn: ({ id, newText }) => base44.entities.Message.update(id, { text: newText, edited_at: new Date().toISOString() }),
    onSuccess: () => { setText(''); setEditingId(null); queryClient.invalidateQueries({ queryKey: ['staff-chat-messages'] }); },
  });

  const deleteForMe = useMutation({
    mutationFn: (msg) => base44.entities.Message.update(msg.id, { deleted_for: [...(msg.deleted_for || []), user?.email] }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['staff-chat-messages'] }),
  });

  const deleteForEveryone = useMutation({
    mutationFn: (msg) => base44.entities.Message.update(msg.id, { deleted_for_everyone: true, text: '' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['staff-chat-messages'] }),
  });

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) { alert('File too large (max 10MB)'); return; }
    const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
    setAttachment({ file, previewUrl, type: file.type, name: file.name, size: file.size });
    e.target.value = '';
  };

  const handleSend = async () => {
    if (editingId) {
      if (!text.trim()) return;
      editMsg.mutate({ id: editingId, newText: text.trim() });
      return;
    }
    if (!text.trim() && !attachment) return;
    let attachmentData = {};
    if (attachment) {
      setUploading(true);
      const { file_url } = await base44.integrations.Core.UploadFile({ file: attachment.file });
      setUploading(false);
      attachmentData = { attachments: [{ url: file_url, type: attachment.type, name: attachment.name, size: attachment.size }] };
    }
    sendMsg.mutate({ txt: text.trim(), attachmentData });
  };

  const openContextMenu = useCallback((e, msg) => {
    e.preventDefault();
    const x = Math.min(e.clientX || e.touches?.[0]?.clientX || 100, window.innerWidth - 180);
    const y = Math.min(e.clientY || e.touches?.[0]?.clientY || 100, window.innerHeight - 150);
    setContextMenu({ x, y, message: msg });
  }, []);

  const startLongPress = useCallback((msg) => {
    longPressTimer.current = setTimeout(() => {
      setContextMenu({ x: window.innerWidth / 2 - 80, y: window.innerHeight / 2 - 60, message: msg });
    }, 500);
  }, []);

  const cancelLongPress = useCallback(() => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
  }, []);

  const canDeleteForEveryone = (msg) => msg.sender_email === user?.email && moment().diff(moment(msg.created_date), 'minutes') <= 60;
  const isWithinEditWindow = (msg) => msg.sender_email === user?.email && !msg.attachments?.length && !msg.deleted_for_everyone;

  // Chat panel position: opens above or beside the FAB
  const chatRight = pos.x + FAB_SIZE / 2 > window.innerWidth / 2;
  const chatPanelStyle = {
    position: 'fixed',
    bottom: window.innerHeight - pos.y + 8,
    ...(chatRight ? { right: window.innerWidth - pos.x - FAB_SIZE } : { left: pos.x }),
    zIndex: 9998,
  };

  const fabStyle = {
    position: 'fixed',
    left: isDocked ? dockX : pos.x,
    top: pos.y,
    width: FAB_SIZE,
    height: FAB_SIZE,
    zIndex: 9999,
    transition: isDocked ? 'left 0.4s cubic-bezier(0.4,0,0.2,1)' : 'none',
    touchAction: 'none',
    cursor: 'grab',
  };

  return (
    <>
      {/* FAB — draggable */}
      <div
        ref={fabRef}
        style={fabStyle}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onTouchStart={(e) => {
          const t = e.touches[0];
          dragStart.current = { x: t.clientX, y: t.clientY, px: pos.x, py: pos.y };
          dragging.current = true;
          didMove.current = false;
        }}
      >
        <button
          className="w-full h-full rounded-full flex items-center justify-center shadow-2xl transition-opacity duration-300"
          style={{
            background: 'linear-gradient(135deg, #00D4FF, #3B82F6)',
            boxShadow: '0 4px 24px rgba(0,212,255,0.4)',
            opacity: isDocked ? 0.55 : 1,
          }}
        >
          {open ? <X className="w-5 h-5 text-white" /> : <MessageCircle className="w-5 h-5 text-white" />}
          {!open && unread > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-[#0A0E17] sp-badge-bounce">
              {unread}
            </span>
          )}
        </button>
      </div>

      {/* Chat Panel */}
      {open && (
        <div style={{ ...chatPanelStyle, width: 320, maxHeight: 480, display: 'flex', flexDirection: 'column', borderRadius: 16, overflow: 'hidden', boxShadow: '0 8px 48px rgba(0,0,0,0.6)', border: '1px solid rgba(0,212,255,0.15)', background: 'rgba(14,20,36,0.97)', backdropFilter: 'blur(24px)' }}
          className="sp-fade-in">

          {/* Header */}
          <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2 shrink-0"
            style={{ background: 'linear-gradient(135deg, rgba(0,212,255,0.1), rgba(59,130,246,0.1))' }}>
            <MessageCircle className="w-4 h-4 text-cyan-400" />
            <span className="text-sm font-bold text-white flex-1">Team Chat</span>
            <button onClick={() => setOpen(false)} className="text-white/30 hover:text-white/60"><X className="w-4 h-4" /></button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[200px]">
            {visibleMessages.length === 0 ? (
              <div className="text-center text-white/25 text-xs py-8">No messages yet. Say hi! 👋</div>
            ) : [...visibleMessages].reverse().map(m => {
              const isMe = m.sender_email === user?.email;
              const isDeleted = m.deleted_for_everyone;
              const attach = m.attachments?.[0];
              return (
                <div key={m.id}
                  className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                  onContextMenu={(e) => !isDeleted && openContextMenu(e, m)}
                  onTouchStart={() => !isDeleted && startLongPress(m)}
                  onTouchEnd={cancelLongPress}
                  onTouchMove={cancelLongPress}>
                  <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs cursor-default select-none ${isMe ? 'rounded-br-sm text-white' : 'rounded-bl-sm bg-white/[0.08] text-white/80'}`}
                    style={isMe ? { background: 'linear-gradient(135deg, #00D4FF22, #3B82F633)', border: '1px solid rgba(0,212,255,0.3)' } : {}}>
                    {!isMe && <p className="font-semibold text-cyan-400 text-[10px] mb-0.5">{m.sender_name}</p>}
                    {isDeleted ? (
                      <p className="italic text-white/30">This message was deleted.</p>
                    ) : (
                      <>
                        {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                        {attach && <AttachmentCard url={attach.url} name={attach.name} type={attach.type} size={attach.size} isMe={isMe} />}
                      </>
                    )}
                    <p className="text-[9px] opacity-40 mt-0.5 text-right">
                      {moment(m.created_date).format('HH:mm')}
                      {m.edited_at && <span className="ml-1">· edited</span>}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Attachment preview */}
          {attachment && (
            <div className="px-3 py-2 border-t border-white/10 flex items-center gap-2 bg-white/5">
              {attachment.previewUrl
                ? <img src={attachment.previewUrl} alt="" className="w-10 h-10 rounded-lg object-cover" />
                : <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center">{fileIcon(attachment.type)}</div>}
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-white/80 truncate">{attachment.name}</p>
                <p className="text-[9px] text-white/30">{formatBytes(attachment.size)}</p>
              </div>
              <button onClick={() => setAttachment(null)} className="text-white/30 hover:text-white/60"><X className="w-4 h-4" /></button>
            </div>
          )}

          {/* Edit mode banner */}
          {editingId && (
            <div className="px-3 py-1.5 border-t border-cyan-500/20 bg-cyan-500/5 flex items-center gap-2">
              <Pencil className="w-3 h-3 text-cyan-400" />
              <span className="text-[10px] text-cyan-300 flex-1">Editing message</span>
              <button onClick={() => { setEditingId(null); setText(''); }} className="text-white/30 hover:text-white/60"><X className="w-3 h-3" /></button>
            </div>
          )}

          {/* Input */}
          <div className="px-3 pb-3 pt-2 border-t border-white/10 flex items-center gap-2">
            <input type="file" ref={fileInputRef} onChange={handleFileChange}
              accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.gif,.webp"
              className="hidden" />
            {!editingId && (
              <button onClick={() => fileInputRef.current?.click()}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-white/[0.07] border border-white/10 text-white/40 hover:text-cyan-400 hover:border-cyan-500/40 transition-colors shrink-0">
                <Paperclip className="w-3.5 h-3.5" />
              </button>
            )}
            <input
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder={editingId ? 'Edit message...' : 'Message team...'}
              className="flex-1 bg-white/[0.07] border border-white/10 rounded-full px-3 py-2 text-xs text-white placeholder:text-white/25 outline-none focus:border-cyan-500/50"
            />
            <button
              onClick={handleSend}
              disabled={(!text.trim() && !attachment) || uploading}
              className="w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-110 disabled:opacity-30 shrink-0"
              style={{ background: 'linear-gradient(135deg, #00D4FF, #3B82F6)' }}>
              {uploading
                ? <span className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                : editingId ? <Check className="w-3.5 h-3.5 text-white" /> : <Send className="w-3.5 h-3.5 text-white" />}
            </button>
          </div>
        </div>
      )}

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onEdit={isWithinEditWindow(contextMenu.message) ? () => { setEditingId(contextMenu.message.id); setText(contextMenu.message.text || ''); } : null}
          onDeleteForMe={() => deleteForMe.mutate(contextMenu.message)}
          onDeleteForEveryone={canDeleteForEveryone(contextMenu.message) ? () => deleteForEveryone.mutate(contextMenu.message) : null}
          onClose={() => setContextMenu(null)}
        />
      )}

      {/* Image Viewer */}
      {imageViewer && (
        <div className="fixed inset-0 z-[9999] bg-black/90 flex items-center justify-center p-4" onClick={() => setImageViewer(null)}>
          <img src={imageViewer} alt="" className="max-w-full max-h-full rounded-xl object-contain" />
          <button className="absolute top-4 right-4 text-white/50 hover:text-white"><X className="w-6 h-6" /></button>
        </div>
      )}
    </>
  );
}