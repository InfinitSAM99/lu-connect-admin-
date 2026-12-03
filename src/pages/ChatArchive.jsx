import { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext.jsx';
import { XIcon, ClipboardIcon } from '../components/Icons.jsx';

export default function ChatArchive() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  
  const [dragY, setDragY] = useState(0);
  const startYRef = useRef(0);
  const activeRef = useRef(false);

  useEffect(() => { fetchConversations(); }, []);

  const fetchConversations = async () => {
    setLoading(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('https://uuuqlzsczxekyfliviiv.supabase.co/functions/v1/admin-archive?action=conversations', {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load');
      setConversations(json.data || []);
    } catch (e) { setError('ERROR: ' + e.message); } finally { setLoading(false); }
  };

  const openConversation = async (conv) => {
    setActiveConv(conv); setMessagesLoading(true); setDragY(0);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`https://uuuqlzsczxekyfliviiv.supabase.co/functions/v1/admin-archive?action=messages&conv=${conv.conversation_id}`, {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load');
      
      // We sort messages by time to ensure the chat flows correctly
      const sorted = (json.data || []).sort((a,b) => new Date(a.created_at) - new Date(b.created_at));
      setMessages(sorted);
    } catch (e) { alert(e.message); } finally { setMessagesLoading(false); }
  };

  const handleDownload = async (format) => {
    if (!activeConv || messages.length === 0) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`https://uuuqlzsczxekyfliviiv.supabase.co/functions/v1/admin-archive?action=download&conv=${activeConv.conversation_id}`, {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      });

      let content = '';
      let mimeType = 'text/plain';
      let ext = 'txt';

      if (format === 'json') {
        content = JSON.stringify({ participants: activeConv.participants, messages }, null, 2);
        mimeType = 'application/json'; ext = 'json';
      } else {
        content = `--- OFFICIAL CHAT TRANSCRIPT ---\n`;
        content += `Conversation ID: ${activeConv.conversation_id}\n`;
        content += `Parties Involved: ${activeConv.participants}\n`;
        content += `Downloaded By: ${user?.email}\n`;
        content += `Date: ${new Date().toISOString()}\n`;
        content += `--------------------------------\n\n`;
        
        messages.forEach(m => {
          const date = new Date(m.created_at).toLocaleString();
          let text = m.content || `[${m.attachment_type || 'Attachment'}]`;
          if (m.is_deleted) text = '[Message Deleted]';
          content += `[${date}] ${m.sender_name} (${m.sender_id}): ${text}\n`;
        });
      }

      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `Transcript_${activeConv.conversation_id.substring(0,8)}.${ext}`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    } catch (e) { alert('Download failed: ' + e.message); }
  };

  const onTouchStart = (e) => { startYRef.current = e.touches[0].clientY; activeRef.current = true; };
  const onTouchMove = (e) => { if (activeRef.current) { const dy = e.touches[0].clientY - startYRef.current; if (dy > 0) setDragY(dy); } };
  const onTouchEnd = () => { if (dragY > 100) setActiveConv(null); setDragY(0); activeRef.current = false; };

  return (
    <div style={{ paddingBottom: 100, backgroundColor: '#050505', minHeight: '100vh' }}>
      {/* HERO */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '40px 24px 30px', gap: 16 }}>
        <div style={{ padding: 16, borderRadius: '50%', background: 'linear-gradient(135deg, rgba(239,68,68,0.1) 0%, rgba(239,68,68,0.02) 100%)', border: '1px solid rgba(239,68,68,0.2)' }}>
          <ClipboardIcon width={48} height={48} style={{ color: '#ef4444' }} />
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#fff', letterSpacing: 0.5 }}>Chat Archive</div>
          <div style={{ fontSize: 13, color: '#6d7382', marginTop: 6, maxWidth: 300, lineHeight: 1.5 }}>Secure, permanent record of all conversations.</div>
        </div>
      </div>

      {loading && <div style={{ textAlign: 'center', color: '#6d7382', padding: 40 }}>Accessing secure archive...</div>}
      {error && <div style={{ textAlign: 'center', color: '#ef4444', padding: 20 }}>{error}</div>}

      {/* LIST */}
      {!loading && !error && (
        <div style={{ padding: '0 16px', maxWidth: 600, margin: '0 auto' }}>
          {conversations.map((c) => (
            <button key={c.conversation_id} onClick={() => openConversation(c)} style={{ 
                display: 'flex', alignItems: 'center', gap: 16, width: '100%', padding: '16px', 
                background: 'rgba(20,20,20,0.6)', border: '1px solid #1f1f1f', marginBottom: 12, 
                borderRadius: 16, color: '#fff', cursor: 'pointer', textAlign: 'left' 
              }}>
              <div style={{ width: 44, height: 44, borderRadius: 22, background: 'linear-gradient(45deg, #ef4444, #b91c1c)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: 16 }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {c.participants || 'Unknown Parties'}
                </div>
                <div style={{ fontSize: 11, color: '#6d7382', marginTop: 4 }}>
                  {c.message_count} messages · {new Date(c.last_message_at).toLocaleDateString()}
                </div>
              </div>
              <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#6d7382" strokeWidth="2" strokeLinecap="round"><path d="m9 18 6-6-6-6" /></svg>
            </button>
          ))}
        </div>
      )}

      {/* CONVERSATION DRAWER */}
      {activeConv && (
        <>
          <div onClick={() => setActiveConv(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(4px)', zIndex: 200 }} />
          <div onClick={(e) => e.stopPropagation()} style={{ 
            position: 'fixed', left: 0, right: 0, bottom: 0, height: '92vh', 
            background: '#0a0a0a', borderTopLeftRadius: 24, borderTopRightRadius: 24, 
            zIndex: 210, display: 'flex', flexDirection: 'column', overflow: 'hidden', 
            transform: `translateY(${dragY}px)`, transition: dragY === 0 ? 'transform 200ms ease-out' : 'none',
            boxShadow: '0 -10px 40px rgba(0,0,0,0.5)'
          }}>
            
            <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '12px 0 8px', touchAction: 'none', cursor: 'grab' }}>
              <div style={{ width: 44, height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.2)' }} />
            </div>

            <div style={{ padding: '12px 20px 20px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, borderBottom: '1px solid #1f1f1f', backgroundColor: '#111' }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>Chat Transcript</div>
                <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 4 }}>{activeConv.participants}</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => handleDownload('txt')} style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)', padding: '8px 12px', borderRadius: 10, fontWeight: 600, cursor: 'pointer', fontSize: 12 }}>TXT</button>
                <button onClick={() => handleDownload('json')} style={{ background: 'rgba(59,130,246,0.1)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.2)', padding: '8px 12px', borderRadius: 10, fontWeight: 600, cursor: 'pointer', fontSize: 12 }}>JSON</button>
                <button onClick={() => setActiveConv(null)} style={{ background: '#1f1f1f', border: 'none', color: '#fff', padding: 8, borderRadius: 10, cursor: 'pointer' }}><XIcon width={18} height={18} /></button>
              </div>
            </div>

            <div style={{ overflowY: 'auto', flex: 1, padding: '20px', display: 'flex', flexDirection: 'column', gap: 12, backgroundColor: '#050505' }}>
              {messagesLoading && <div style={{ color: '#6d7382', textAlign: 'center', marginTop: 20 }}>Decrypting messages...</div>}
              {!messagesLoading && messages.map((m, i) => {
                const isSystem = m.attachment_type === 'system';
                const isDeleted = m.is_deleted;
                
                // Alignment logic: Compare current message sender to the FIRST message's sender
                const firstSenderId = messages.find(msg => msg.sender_id)?.sender_id;
                const isLeft = m.sender_id === firstSenderId;

                if (isSystem) {
                  return (
                    <div key={m.id} style={{ display: 'flex', justifyContent: 'center', margin: '12px 0' }}>
                      <span style={{ backgroundColor: 'rgba(255,255,255,0.05)', color: '#6d7382', fontSize: 11, padding: '6px 14px', borderRadius: 20, textAlign: 'center' }}>{m.content}</span>
                    </div>
                  );
                }

                return (
                  <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: isLeft ? 'flex-start' : 'flex-end' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexDirection: isLeft ? 'row' : 'row-reverse' }}>
                       <span style={{ fontSize: 11, fontWeight: 600, color: isLeft ? '#3b82f6' : '#ef4444' }}>{m.sender_name}</span>
                       <span style={{ fontSize: 9, color: '#555' }}>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div style={{ 
                      backgroundColor: isDeleted ? '#1a1a1a' : (isLeft ? '#1f1f1f' : '#ef4444'), 
                      color: isDeleted ? '#555' : '#fff', 
                      padding: '12px 16px', 
                      borderRadius: isLeft ? '18px 18px 18px 4px' : '18px 18px 4px 18px', 
                      maxWidth: '75%', 
                      fontSize: 14,
                      border: isDeleted ? '1px solid #222' : 'none'
                    }}>
                      {isDeleted ? <i>Message deleted</i> : (m.content || (m.attachment_type === 'image' ? '📷 [Image]' : '📎 [Attachment]'))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
