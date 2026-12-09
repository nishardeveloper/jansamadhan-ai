import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import * as api from "../api/endpoints";
import type { CommunityComment, CommunityPost, SocialUser } from "../api/endpoints";

function when(value: string) { return new Date(value).toLocaleString(); }

export function Community() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [people, setPeople] = useState<SocialUser[]>([]);
  const [followRequests, setFollowRequests] = useState<Array<{id:string; user:SocialUser}>>([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [comments, setComments] = useState<Record<string, CommunityComment[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function loadFeed() {
    try { const result = await api.communityFeed(); setPosts(result.items); }
    catch { setError("Community feed load nahi ho payi. Please refresh karke try karein."); }
  }
  async function loadPeople(q = "") {
    try { const result = await api.communitySearchUsers(q); setPeople(result.items); } catch { setPeople([]); }
  }
  async function loadFollowRequests() { try { const result = await api.communityFollowRequests(); setFollowRequests(result.items); } catch { setFollowRequests([]); } }
  useEffect(() => { void loadFeed(); void loadPeople(); void loadFollowRequests(); const timer = window.setInterval(() => { void loadFeed(); void loadFollowRequests(); }, 10000); return () => window.clearInterval(timer); }, []);

  async function publish() {
    if (!draft.trim() || busy) return;
    setBusy(true); setError("");
    try { const post = await api.communityCreatePost(draft.trim()); setPosts(current => [post, ...current]); setDraft(""); }
    catch { setError("Post publish nahi hua. Please try again."); }
    finally { setBusy(false); }
  }
  async function like(post: CommunityPost) {
    try {
      const result = await api.communityToggleLike(post.id);
      setPosts(current => current.map(item => item.id === post.id ? {...item, liked_by_me: result.liked, like_count: result.like_count} : item));
    } catch { setError("Like update nahi hua."); }
  }
  async function toggleComments(postId: string) {
    if (openComments === postId) { setOpenComments(null); return; }
    setOpenComments(postId);
    if (!comments[postId]) {
      try { const result = await api.communityComments(postId); setComments(current => ({...current, [postId]: result.items})); }
      catch { setError("Comments load nahi hue."); }
    }
  }
  async function addComment(postId: string) {
    const content = (commentDrafts[postId] || "").trim();
    if (!content) return;
    try {
      const comment = await api.communityAddComment(postId, content);
      setComments(current => ({...current, [postId]: [...(current[postId] || []), comment]}));
      setPosts(current => current.map(item => item.id === postId ? {...item, comment_count: item.comment_count + 1} : item));
      setCommentDrafts(current => ({...current, [postId]: ""}));
    } catch { setError("Comment send nahi hua."); }
  }
  async function follow(person: SocialUser) {
    try {
      const result = await api.communityToggleFollow(person.id);
      setPeople(current => current.map(item => item.id === person.id ? {...item, following: result.following, request_sent: result.request_sent, followers_count: result.followers_count} : item));
    } catch { setError("Follow status update nahi hua."); }
  }

  async function decideRequest(id: string, decision: "accept" | "decline") {
    try { await api.communityDecideFollowRequest(id, decision); setFollowRequests(current => current.filter(item => item.id !== id)); if (decision === "accept") void loadPeople(search); }
    catch { setError("Follow request update nahi hui."); }
  }

  return <div className="social-page">
    <div className="social-heading"><div><span className="section-kicker">CITIZEN COMMUNITY</span><h2>Community feed</h2><p>Share local updates, discuss civic issues and connect with other citizens.</p></div><button className="social-refresh" onClick={() => { void loadFeed(); void loadPeople(search); }}>↻ Refresh</button></div>
    {error && <div className="social-error" role="alert">{error}</div>}
    <div className="social-layout">
      <section className="social-main">\n        {followRequests.length > 0 && <div className="social-people follow-requests-panel"><div className="social-people-title"><h3>Follow requests <b className="request-count">{followRequests.length}</b></h3><small>Approve people who want to follow you</small></div>{followRequests.map(request => <div className="social-person" key={request.id}><div className="social-avatar small">{request.user.full_name.slice(0,1).toUpperCase()}</div><div className="social-person-info"><b>{request.user.full_name}</b><small>Wants to follow you</small></div><button onClick={() => void decideRequest(request.id,"accept")}>Accept</button><button className="request-decline" onClick={() => void decideRequest(request.id,"decline")}>Decline</button></div>)}</div>}
        <div className="social-composer"><div className="social-avatar">{user?.full_name?.slice(0,1).toUpperCase()}</div><div className="social-composer-body"><textarea maxLength={2000} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Share a civic update or start a discussion…" /><div className="social-composer-actions"><span>{draft.length}/2000</span><button disabled={!draft.trim() || busy} onClick={publish}>{busy ? "Publishing…" : "Publish post"}</button></div></div></div>
        {posts.length === 0 && <div className="social-empty">No community posts yet. Be the first to share an update.</div>}
        {posts.map(post => <article className="social-post" key={post.id}>
          <div className="social-post-author"><div className="social-avatar small">{post.author.full_name.slice(0,1).toUpperCase()}</div><div><strong>{post.author.full_name}</strong><small>{post.author.role === "admin" ? "JanSamadhan team" : "Citizen"} · {when(post.created_at)}</small></div>{post.author.id !== user?.id && <Link to={`/messages?user=${encodeURIComponent(post.author.id)}`} title="Message this citizen">Message</Link>}</div>
          <p className="social-post-content">{post.content}</p>
          <div className="social-post-actions"><button className={post.liked_by_me ? "is-liked" : ""} onClick={() => void like(post)}>{post.liked_by_me ? "♥ Liked" : "♡ Like"} <span>{post.like_count}</span></button><button onClick={() => void toggleComments(post.id)}>▤ Comment <span>{post.comment_count}</span></button></div>
          {openComments === post.id && <div className="social-comments">
            {(comments[post.id] || []).map(comment => <div className="social-comment" key={comment.id}><b>{comment.author.full_name}</b><span>{comment.content}</span><small>{when(comment.created_at)}</small></div>)}
            <div className="social-comment-form"><input value={commentDrafts[post.id] || ""} maxLength={1200} onChange={e => setCommentDrafts(current => ({...current, [post.id]: e.target.value}))} placeholder="Write a comment…" onKeyDown={e => { if (e.key === "Enter") void addComment(post.id); }} /><button onClick={() => void addComment(post.id)}>Send</button></div>
          </div>}
        </article>)}
      </section>
      <aside className="social-people"><div className="social-people-title"><h3>Find citizens</h3><small>Follow people to connect</small></div><input value={search} onChange={e => { setSearch(e.target.value); void loadPeople(e.target.value); }} placeholder="Search by name…" />
        {people.map(person => <div className="social-person" key={person.id}><div className="social-avatar small">{person.full_name.slice(0,1).toUpperCase()}</div><div className="social-person-info"><b>{person.full_name}</b><small>{person.followers_count || 0} followers</small></div><button disabled={!!person.request_sent} onClick={() => void follow(person)}>{person.following ? "Following" : person.request_sent ? "Requested" : "Follow"}</button><Link className="social-person-message" to={`/messages?user=${encodeURIComponent(person.id)}`}>Message</Link></div>)}
        {people.length === 0 && <p className="social-muted">No other accounts found yet.</p>}
      </aside>
    </div>
  </div>;
}
