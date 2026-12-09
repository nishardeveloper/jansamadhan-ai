import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import * as api from "../api/endpoints";
import type { DirectConversation, DirectMessage } from "../api/endpoints";

function stamp(value: string) { return new Date(value).toLocaleString(); }

export function Messages() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [conversations, setConversations] = useState<DirectConversation[]>([]);
  const [selected, setSelected] = useState<string | null>(params.get("conversation"));
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showNewChat, setShowNewChat] = useState(false);
  const [peopleQuery, setPeopleQuery] = useState("");
  const [people, setPeople] = useState<api.SocialUser[]>([]);

  const loadConversations = useCallback(async () => {
    try { const result = await api.chatConversations(); setConversations(result.items); }
    catch { setError("Conversations load nahi ho payi."); }
    finally { setLoading(false); }
  }, []);

  const loadMessages = useCallback(async (id: string) => {
    try { const result = await api.chatMessages(id); setMessages(result.items); }
    catch { setError("Messages load nahi hue. Chat access verify karein."); }
  }, []);

  useEffect(() => { void loadConversations(); }, [loadConversations]);
  useEffect(() => {
    const userId = params.get("user");
    if (!userId) return;
    api.chatStartConversation(userId).then(async conversation => { await loadConversations(); setSelected(conversation.id); }).catch(() => setError("Could not start a conversation with that account."));
  }, [params, loadConversations]);
  useEffect(() => {
    if (!showNewChat) return;
    const timer = window.setTimeout(() => { api.communitySearchUsers(peopleQuery).then(result => setPeople(result.items)).catch(() => setPeople([])); }, 250);
    return () => window.clearTimeout(timer);
  }, [showNewChat, peopleQuery]);
  useEffect(() => {
    if (!selected) { setMessages([]); return; }
    void loadMessages(selected);
    const timer = window.setInterval(() => { void loadMessages(selected); void loadConversations(); }, 5000);
    return () => window.clearInterval(timer);
  }, [selected, loadMessages, loadConversations]);

  async function send() {
    const content = draft.trim();
    if (!selected || !content) return;
    try {
      const sent = await api.chatSendMessage(selected, content);
      setMessages(current => [...current, sent]); setDraft(""); void loadConversations();
    } catch { setError("Message send nahi hua. Please retry."); }
  }

  async function startChat(userId: string) {
    try {
      const conversation = await api.chatStartConversation(userId);
      await loadConversations(); setSelected(conversation.id); setShowNewChat(false); setError("");
    } catch { setError("Chat start nahi ho payi. Please retry."); }
  }

  async function startNewChat() { setShowNewChat(value => !value); }

  const active = conversations.find(item => item.id === selected);
  return <div className="messages-page">
    <div className="social-heading"><div><span className="section-kicker">PRIVATE MESSAGES</span><h2>Messages</h2><p>One-to-one private conversations between registered users.</p></div><button className="social-refresh" onClick={() => void startNewChat()}>＋ New chat</button></div>
    {error && <div className="social-error" role="alert">{error}</div>}
    <div className="chat-shell">
      <aside className="chat-list"><h3>Conversations</h3>{showNewChat && <div className="chat-new-search"><input value={peopleQuery} onChange={e => setPeopleQuery(e.target.value)} placeholder="Find a citizen…" />{people.map(person => <button key={person.id} onClick={() => void startChat(person.id)}>{person.full_name}<span>Message →</span></button>)}</div>}{loading ? <p className="social-muted">Loading…</p> : conversations.map(item => <button key={item.id} className={selected === item.id ? "chat-list-item selected" : "chat-list-item"} onClick={() => setSelected(item.id)}><span className="social-avatar small">{item.other_user.full_name.slice(0,1).toUpperCase()}</span><span className="chat-list-copy"><b>{item.other_user.full_name}</b><small>{item.last_message || "Start a conversation"}</small></span>{item.unread_count > 0 && <i>{item.unread_count}</i>}</button>)}{!loading && conversations.length === 0 && <p className="social-muted">No chats yet. Start one from a citizen's profile.</p>}</aside>
      <section className="chat-thread">
        {!selected ? <div className="chat-placeholder"><span>✉</span><h3>Your messages</h3><p>Select a conversation to start chatting.</p></div> : <>
          <header className="chat-thread-header"><div className="social-avatar small">{active?.other_user.full_name.slice(0,1).toUpperCase() || "U"}</div><div><b>{active?.other_user.full_name || "Conversation"}</b><small>Private chat</small></div></header>
          <div className="chat-messages">{messages.map(message => <div key={message.id} className={message.sender.id === user?.id ? "chat-bubble mine" : "chat-bubble"}><p>{message.content}</p><small>{stamp(message.created_at)}{message.sender.id === user?.id && message.read_at ? " · Read" : ""}</small></div>)}</div>
          <form className="chat-send" onSubmit={e => { e.preventDefault(); void send(); }}><input value={draft} maxLength={4000} onChange={e => setDraft(e.target.value)} placeholder="Write a message…" /><button disabled={!draft.trim()}>Send</button></form>
        </>}
      </section>
    </div>
  </div>;
}
