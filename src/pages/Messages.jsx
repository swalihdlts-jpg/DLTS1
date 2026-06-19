import React, { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Paperclip, Send, FileText, Image as ImageIcon, Loader2, X, Pencil, Trash2, Check, Search, MessageSquare, CheckCheck, Users, Download } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import moment from 'moment';

export default function Messages() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const urlParams = new URLSearchParams(window.location.search);
  const initialRecipient = urlParams.get('to') || '';
  const [text, setText] = useState('');
  const [recipientEmail, setRecipientEmail] = useState(initialRecipient);
  const [selectedThread, setSelectedThread] = useState(initialRecipient || 'all');
  const [search, setSearch] = useState('');
  const [files, setFiles] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [attendanceStaff, setAttendanceStaff] = useState('all');
  const [attendanceStart, setAttendanceStart] = useState(moment().startOf('month').format('YYYY-MM-DD'));
  const [attendanceEnd, setAttendanceEnd] = useState(moment().format('YYYY-MM-DD'));

  const { data: messages = [] } = useQuery({
    queryKey: ['messages'],
    queryFn: () => base44.entities.Message.list('-created_date', 200),
    refetchInterval: 10000,
  });

  const { data: users = [] } = useQuery({
    queryKey: ['message-users'],
    queryFn: () => base44.entities.User.list(),
  });

  const sendMessage = useMutation({
    mutationFn: async () => {
      const attachments = [];
      for (const file of files) {
        const uploaded = await base44.integrations.Core.UploadFile({ file });
        attachments.push({ file_url: uploaded.file_url, file_name: file.name, file_type: file.type });
      }
      await base44.entities.Message.create({
        text: text.trim(),
        attachments,
        recipient_email: recipientEmail.trim().toLowerCase(),
        sender_name: user?.full_name || user?.email || 'User',
        sender_email: user?.email || '',
        sender_role: user?.role || 'user',
      });
    },
    onSuccess: () => {
      setText('');
      setFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });

  const updateMessage = useMutation({
    mutationFn: ({ id, newText }) => base44.entities.Message.update(id, { text: newText, edited_at: new Date().toISOString() }),
    onSuccess: () => {
      setEditingId(null);
      setEditingText('');
      queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });

  const deleteForMe = useMutation({
    mutationFn: (message) => base44.entities.Message.update(message.id, {
      deleted_for: [...new Set([...(message.deleted_for || []), user?.email].filter(Boolean))]
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['messages'] }),
  });

  const deleteForEveryone = useMutation({
    mutationFn: (message) => base44.entities.Message.update(message.id, {
      text: 'This message was deleted',
      attachments: [],
      deleted_for_everyone: true,
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['messages'] }),
  });

  const chatUsers = users.filter((item) => item.email && item.email !== user?.email);
  const threads = [
    { email: 'all', name: 'All Users', subtitle: 'Everyone in one shared channel', avatar_url: '' },
    ...chatUsers.map((item) => ({ email: item.email, name: item.display_name || item.full_name || item.email, subtitle: `${item.role || 'user'} • ${item.email}`, avatar_url: item.avatar_url }))
  ].filter((item) => item.name.toLowerCase().includes(search.toLowerCase()) || item.email.toLowerCase().includes(search.toLowerCase()));

  const visibleMessages = messages.filter(message => {
    const recipient = (message.recipient_email || '').toLowerCase();
    const isVisibleToMe = !recipient || recipient === user?.email || message.sender_email === user?.email || user?.role === 'admin';
    if (!isVisibleToMe || message.deleted_for?.includes(user?.email)) return false;
    if (selectedThread === 'all') return !recipient;
    return recipient === selectedThread || message.sender_email === selectedThread;
  }).sort((a, b) => new Date(a.created_date) - new Date(b.created_date));

  const selectedUser = threads.find((thread) => thread.email === selectedThread) || threads[0];
  const canSend = (text.trim() || files.length > 0) && !sendMessage.isPending;
  const userByEmail = Object.fromEntries(users.map((item) => [item.email, item]));
  const attendanceMessages = messages.filter((message) => message.message_type === 'attendance');
  const filteredAttendanceMessages = attendanceMessages.filter((message) => {
    const date = moment(message.created_date).format('YYYY-MM-DD');
    const staffMatch = attendanceStaff === 'all' || message.sender_email === attendanceStaff;
    return staffMatch && date >= attendanceStart && date <= attendanceEnd;
  });

  const downloadAttendancePdf = () => {
    const rows = filteredAttendanceMessages.map((message) => `
      <tr>
        <td>${moment(message.created_date).format('DD MMM YYYY')}</td>
        <td>${moment(message.created_date).format('hh:mm A')}</td>
        <td>${message.sender_name || 'Staff'}</td>
        <td>${message.sender_email || ''}</td>
        <td>${message.text || ''}</td>
      </tr>
    `).join('');
    const win = window.open('', '_blank');
    win.document.write(`
      <html><head><title>Attendance Report</title>
      <style>body{font-family:Arial,sans-serif;padding:28px;color:#111827}h1{margin:0 0 8px}.meta{color:#6b7280;margin-bottom:18px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #e5e7eb;padding:9px;font-size:12px;text-align:left}th{background:#f3f4f6;color:#374151}</style>
      </head><body><h1>Attendance Report</h1><div class="meta">${attendanceStart} to ${attendanceEnd} · ${filteredAttendanceMessages.length} records</div><table><thead><tr><th>Date</th><th>Time</th><th>Staff</th><th>Email</th><th>Message</th></tr></thead><tbody>${rows}</tbody></table></body></html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  useEffect(() => {
    visibleMessages
      .filter((message) => message.sender_email !== user?.email && !message.seen_by?.includes(user?.email))
      .forEach((message) => {
        base44.entities.Message.update(message.id, { seen_by: [...(message.seen_by || []), user?.email].filter(Boolean) });
      });
  }, [visibleMessages.map((message) => `${message.id}:${message.seen_by?.length || 0}`).join('|'), user?.email]);

  const Avatar = ({ name, url, className = 'h-9 w-9' }) => url ? (
    <img src={url} alt={name || 'Profile'} className={`${className} rounded-full object-cover border border-white/10`} />
  ) : (
    <div className={`${className} rounded-full bg-red-500/20 text-red-300 flex items-center justify-center font-bold text-sm`}>
      {name?.[0]?.toUpperCase() || 'S'}
    </div>
  );

  const MessageTicks = ({ message }) => {
    const seen = selectedThread === 'all' ? (message.seen_by || []).length > 0 : message.seen_by?.includes(selectedThread);
    if (seen) return <CheckCheck className="w-3.5 h-3.5 text-blue-400" />;
    if (message.recipient_email) return <CheckCheck className="w-3.5 h-3.5 text-[#9CA3AF]" />;
    return <Check className="w-3.5 h-3.5 text-[#9CA3AF]" />;
  };

  const selectThread = (thread) => {
    setSelectedThread(thread.email);
    setRecipientEmail(thread.email === 'all' ? '' : thread.email);
  };

  return (
    <div className="p-3 lg:p-6 h-full flex flex-col gap-4 bg-[radial-gradient(circle_at_12%_10%,rgba(var(--nav-glow-rgb),0.22),transparent_32%),linear-gradient(135deg,#09111f_0%,#050913_55%,#030712_100%)] text-white">
      <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] px-5 py-4 shadow-[0_0_40px_rgba(var(--nav-glow-rgb),0.12)] backdrop-blur-2xl">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Messages</h1>
            <p className="text-sm text-[#9CA3AF]">All users and admins can message each other</p>
          </div>
          {user?.role === 'admin' && <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/20 p-2">
            <select value={attendanceStaff} onChange={(e) => setAttendanceStaff(e.target.value)} className="h-9 rounded-xl border border-white/10 bg-[#07101d] px-3 text-xs text-white outline-none">
              <option value="all">All staff</option>
              {users.filter((item) => item.role !== 'admin').map((item) => <option key={item.email} value={item.email}>{item.full_name || item.email}</option>)}
            </select>
            <Input type="date" value={attendanceStart} onChange={(e) => setAttendanceStart(e.target.value)} className="h-9 w-36 text-xs" />
            <Input type="date" value={attendanceEnd} onChange={(e) => setAttendanceEnd(e.target.value)} className="h-9 w-36 text-xs" />
            <Button size="sm" onClick={downloadAttendancePdf} className="rounded-xl bg-cyan-500 text-white hover:bg-cyan-400">
              <Download className="w-3.5 h-3.5" /> Attendance PDF
            </Button>
          </div>}
        </div>
      </div>

      <div className="grid flex-1 min-h-[560px] gap-4 lg:grid-cols-[300px_1fr]">
        <aside className="rounded-[2rem] border border-white/10 bg-[#101827]/70 overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl">
          <div className="p-3 border-b border-white/10 bg-white/[0.03]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users..." className="pl-9 rounded-2xl bg-[#07101d]/80 border-white/10 focus:border-[rgb(var(--nav-glow-rgb))]" />
            </div>
          </div>
          <div className="divide-y divide-white/5">
            {threads.map((thread) => (
              <button key={thread.email} onClick={() => selectThread(thread)} className={`w-full flex items-center gap-3 px-4 py-4 text-left transition-all ${selectedThread === thread.email ? 'bg-white/[0.08] border-l-4 border-[rgb(var(--nav-glow-rgb))] shadow-[inset_0_0_28px_rgba(var(--nav-glow-rgb),0.16)]' : 'hover:bg-white/[0.04]'}`}>
                <Avatar name={thread.name} url={thread.avatar_url} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{thread.name}</p>
                  <p className="truncate text-xs text-[#9CA3AF]">{thread.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section className="rounded-[2rem] border border-white/10 bg-[#0b1220]/78 flex flex-col overflow-hidden shadow-[0_24px_90px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4 bg-white/[0.035]">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={selectedUser?.name} url={selectedUser?.avatar_url} />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{selectedUser?.name || 'All Users'}</p>
                <p className="truncate text-xs text-[#9CA3AF]">{selectedUser?.subtitle || 'Shared messages'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="gap-1.5 border-white/10"><Users className="w-3.5 h-3.5" /> Contacts</Button>
              <Badge className="bg-[rgb(var(--nav-glow-rgb))]/10 text-white border-white/15 gap-1 shadow-[0_0_18px_rgba(var(--nav-glow-rgb),0.2)]"><MessageSquare className="w-3 h-3" /> Live Chat</Badge>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {visibleMessages.length === 0 ? (
              <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-[#9CA3AF]">
                <Send className="w-10 h-10 mb-3 opacity-30" />
                <p>No messages yet</p>
              </div>
            ) : visibleMessages.map((message) => {
              const isMine = message.sender_email === user?.email;
              const attachments = Array.isArray(message.attachments) ? message.attachments : [];
              const senderProfile = userByEmail[message.sender_email] || {};
              const deleted = message.deleted_for_everyone;
              return (
                <div key={message.id} className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}>
                  {!isMine && <Avatar name={message.sender_name} url={senderProfile.avatar_url} className="h-8 w-8" />}
                  <div className={`max-w-[85%] rounded-[1.35rem] border p-3 backdrop-blur-xl ${isMine ? 'bg-[rgb(var(--nav-glow-rgb))]/18 border-white/20 shadow-[0_0_26px_rgba(var(--nav-glow-rgb),0.2)]' : 'bg-white/[0.07] border-white/12 shadow-[0_18px_45px_rgba(0,0,0,0.35)]'}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-white">{message.sender_name}</span>
                      <span className="text-[10px] text-[#9CA3AF] ml-auto flex items-center gap-1">
                        {moment(message.created_date).format('HH:mm')}
                        {message.edited_at && !deleted && <span>· edited</span>}
                        {isMine && <MessageTicks message={message} />}
                      </span>
                    </div>
                    {editingId === message.id ? (
                      <div className="space-y-2">
                        <Textarea value={editingText} onChange={(e) => setEditingText(e.target.value)} className="min-h-[70px]" />
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancel</Button>
                          <Button size="sm" onClick={() => updateMessage.mutate({ id: message.id, newText: editingText })}><Check className="w-3 h-3" /> Save</Button>
                        </div>
                      </div>
                    ) : message.text && <p className={`text-sm whitespace-pre-wrap leading-relaxed ${deleted ? 'italic text-[#9CA3AF]' : ''}`}>{message.text}</p>}
                    {attachments.length > 0 && editingId !== message.id && !deleted && (
                      <div className="mt-3 grid gap-2">
                        {attachments.map((file, index) => {
                          const isImage = file.file_type?.startsWith('image/');
                          return <a key={index} href={file.file_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg border border-white/10 bg-background/40 px-3 py-2 text-xs hover:bg-background/70">{isImage ? <ImageIcon className="w-4 h-4 text-cyan-400" /> : <FileText className="w-4 h-4 text-red-400" />}<span className="truncate">{file.file_name || 'Attachment'}</span></a>;
                        })}
                      </div>
                    )}
                    {editingId !== message.id && !deleted && (
                      <div className="flex gap-2 justify-end mt-3 flex-wrap">
                        {isMine && message.message_type !== 'attendance' && <Button size="sm" variant="ghost" onClick={() => { setEditingId(message.id); setEditingText(message.text || ''); }}><Pencil className="w-3 h-3" /> Edit</Button>}
                        {message.message_type !== 'attendance' && <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300" onClick={() => deleteForMe.mutate(message)}><Trash2 className="w-3 h-3" /> Delete for me</Button>}
                        {isMine && message.message_type !== 'attendance' && <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300" onClick={() => deleteForEveryone.mutate(message)}><Trash2 className="w-3 h-3" /> Delete everyone</Button>}
                      </div>
                    )}
                  </div>
                  {isMine && <Avatar name={message.sender_name} url={senderProfile.avatar_url} className="h-8 w-8" />}
                </div>
              );
            })}
          </div>

          <div className="border-t border-white/10 p-3 space-y-3 bg-white/[0.03]">
            {files.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {files.map((file, index) => <Badge key={`${file.name}-${index}`} variant="secondary" className="gap-1"><Paperclip className="w-3 h-3" /> {file.name}<button onClick={() => setFiles(prev => prev.filter((_, i) => i !== index))}><X className="w-3 h-3" /></button></Badge>)}
              </div>
            )}
            <div className="grid gap-2 grid-cols-[auto_1fr_auto] items-end">
              <input ref={fileInputRef} type="file" accept="image/*,.pdf" multiple className="hidden" onChange={(e) => setFiles(Array.from(e.target.files || []))} />
              <Button variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()}><Paperclip className="w-4 h-4" /></Button>
              <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message..." className="min-h-[44px] resize-none rounded-2xl bg-[#07101d]/90 border-white/10 focus:border-[rgb(var(--nav-glow-rgb))]" />
              <Button onClick={() => sendMessage.mutate()} disabled={!canSend} size="icon" className="rounded-full bg-[rgb(var(--nav-glow-rgb))] hover:opacity-90 shadow-[0_0_24px_rgba(var(--nav-glow-rgb),0.45)]">
                {sendMessage.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}