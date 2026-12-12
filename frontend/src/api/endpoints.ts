import { api, tokenStore } from "./client";
import type {
  AnalyticsSummary, Grievance, GrievanceCategory, GrievanceDetail, GrievanceList,
  GrievancePriority, GrievanceStatus, User,
} from "../types";

// ---------- Auth ----------
export async function register(data: { full_name: string; email: string; phone?: string; password: string }) {
  return api.request<User>("/api/auth/register", { method: "POST", json: data, auth: false });
}

export async function login(email: string, password: string) {
  const tokens = await api.request<{ access_token: string; refresh_token: string }>(
    "/api/auth/login", { method: "POST", json: { email, password }, auth: false },
  );
  tokenStore.set(tokens.access_token, tokens.refresh_token);
  return tokens;
}

export async function logout() {
  const refresh_token = tokenStore.getRefresh();
  if (refresh_token) {
    try {
      await api.request("/api/auth/logout", { method: "POST", json: { refresh_token }, auth: false });
    } catch {
      /* best-effort; clear local tokens regardless */
    }
  }
  tokenStore.clear();
}

export async function me() {
  return api.request<User>("/api/auth/me");
}

export async function requestPasswordReset(email: string) {
  return api.request<{ message: string; demo_reset_token?: string }>(
    "/api/auth/password-reset/request", { method: "POST", json: { email }, auth: false },
  );
}

export async function confirmPasswordReset(reset_token: string, new_password: string) {
  return api.request<{ message: string }>(
    "/api/auth/password-reset/confirm", { method: "POST", json: { reset_token, new_password }, auth: false },
  );
}

// ---------- Grievances (citizen) ----------
export interface CreateGrievanceInput {
  title: string;
  description: string;
  phone: string;
  category?: GrievanceCategory;
  area_name?: string;
  address_text?: string;
  latitude?: number;
  longitude?: number;
  consent_location?: boolean;
  consent_image?: boolean;
  image?: File | null;
}

export async function createGrievance(input: CreateGrievanceInput) {
  const form = new FormData();
  form.set("title", input.title);
  form.set("description", input.description);
  form.set("phone", input.phone);
  if (input.category) form.set("category", input.category);
  if (input.area_name) form.set("area_name", input.area_name);
  if (input.address_text) form.set("address_text", input.address_text);
  if (input.latitude !== undefined) form.set("latitude", String(input.latitude));
  if (input.longitude !== undefined) form.set("longitude", String(input.longitude));
  form.set("consent_location", String(!!input.consent_location));
  form.set("consent_image", String(!!input.consent_image));
  if (input.image) form.set("image", input.image);
  return api.request<GrievanceDetail>("/api/grievances", { method: "POST", form });
}

export async function listMyGrievances(params: {
  status?: GrievanceStatus; category?: GrievanceCategory; search?: string; page?: number; page_size?: number;
} = {}) {
  return api.request<GrievanceList>("/api/grievances/mine", { query: params as Record<string, string> });
}

export async function getGrievance(id: string) {
  return api.request<GrievanceDetail>(`/api/grievances/${id}`);
}

export async function confirmDuplicate(id: string, confirmed: boolean) {
  return api.request<Grievance>(`/api/grievances/${id}/duplicate`, { method: "PATCH", json: { confirmed } });
}

export async function submitFeedback(id: string, rating: number, comment?: string) {
  return api.request(`/api/grievances/${id}/feedback`, { method: "POST", json: { rating, comment } });
}

export async function nearbyGrievances(lat: number, lng: number, radius_m = 1000) {
  return api.request<Grievance[]>("/api/grievances/nearby", { query: { lat, lng, radius_m } });
}

// ---------- Admin ----------
export async function adminListGrievances(params: {
  status?: GrievanceStatus; category?: GrievanceCategory; priority?: GrievancePriority;
  area_name?: string; search?: string; page?: number; page_size?: number;
} = {}) {
  return api.request<GrievanceList>("/api/admin/grievances", { query: params as Record<string, string> });
}

export interface AdminGrievanceDetails {
  id: string; complaint_id: string; title: string; description: string; category: string; status: string; priority: string;
  created_at: string; updated_at: string;
  complainant: { full_name: string; email: string; phone: string | null };
  submission_ip: string | null;
  location: { area_name: string | null; address_text: string | null; latitude: number | null; longitude: number | null; consent_given: boolean; map_url: string | null };
  evidence: { image_path: string | null; image_consent: boolean };
  timeline: Array<{old_status: string | null; new_status: string; note: string | null; created_at: string}>;
  insights: {priority: string; category_source: string; category_confidence: number | null; possible_duplicate: boolean; duplicate_confirmed: boolean};
}
export async function adminGetGrievanceDetails(id: string) {
  return api.request<AdminGrievanceDetails>("/api/admin/grievances/" + id + "/details");
}
export async function adminGetGrievanceEvidence(id: string): Promise<string> {
  const token = tokenStore.getAccess();
  const response = await fetch(`${api.API_BASE_URL}/api/admin/grievances/${id}/evidence`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error(response.status === 404 ? "No saved photo is available for this complaint." : "Could not load complaint photo.");
  return URL.createObjectURL(await response.blob());
}

export async function adminListAdmins() {
  return api.request<User[]>("/api/admin/admins");
}

export async function adminAssign(id: string, admin_id: string) {
  return api.request<Grievance>(`/api/admin/grievances/${id}/assign`, { method: "PATCH", json: { admin_id } });
}

export async function adminUpdateStatus(id: string, new_status: GrievanceStatus, note?: string) {
  return api.request<Grievance>(`/api/admin/grievances/${id}/status`, { method: "PATCH", json: { new_status, note } });
}

export async function adminUpdatePriority(id: string, priority: GrievancePriority) {
  return api.request<Grievance>(`/api/admin/grievances/${id}/priority`, { method: "PATCH", json: { priority } });
}

// ---------- Admin user audit ----------
export interface AdminUserRecord {
  id: string; full_name: string; email: string; role: string; is_active: boolean;
  created_at: string; last_login: string | null; login_count: number;
}
export interface AdminLoginRecord {
  id: string; user_id: string; full_name: string | null; email: string | null;
  ip_address: string | null; user_agent: string | null; created_at: string;
}
export async function adminListUsers(search?: string) {
  return api.request<{items: AdminUserRecord[]; total: number; page: number; page_size: number}>(
    "/api/admin/users", { query: { search: search || "", page_size: 100 } },
  );
}
export async function adminLoginHistory() {
  return api.request<{items: AdminLoginRecord[]; total: number; page: number; page_size: number}>(
    "/api/admin/login-history", { query: { page_size: 100 } },
  );
}
export async function adminSetUserActive(id: string, active: boolean) {
  return api.request<{id: string; is_active: boolean}>(`/api/admin/users/${id}/active`, {
    method: "PATCH", query: { active },
  });
}

// ---------- Analytics ----------
export async function analyticsSummary() {
  return api.request<AnalyticsSummary>("/api/analytics/summary");
}

// ---------- Notifications ----------
export async function listNotifications() {
  return api.request<NotificationItem[]>("/api/notifications");
}

export interface NotificationItem { id: string; title: string; body: string; is_read: boolean; created_at: string; }
export async function unreadNotificationCount() {
  const items = await listNotifications();
  return items.filter(item => !item.is_read).length;
}
export async function communityFollowRequests() {
  return api.request<{items: Array<{id: string; created_at: string; user: SocialUser}>}>("/api/community/follow-requests");
}
export async function communityDecideFollowRequest(id: string, decision: "accept" | "decline") {
  return api.request<{status: string}>(`/api/community/follow-requests/${id}/${decision}`, { method: "POST" });
}
export async function markNotificationRead(id: string) {
  return api.request<NotificationItem>(`/api/notifications/${id}/read`, { method: "PATCH" });
}
export async function markAllNotificationsRead() {
  return api.request<{updated: boolean}>("/api/notifications/read-all", { method: "PATCH" });
}

// ---------- AI assist ----------
export async function draftComplaint(raw_text: string, target_language?: "en" | "hi") {
  return api.request<{
    drafted_text: string; detected_language: string; suggested_category: GrievanceCategory;
    category_confidence: number; category_source: string; used_llm: boolean; notes: string;
  }>("/api/ai/draft-complaint", { method: "POST", json: { raw_text, target_language } });
}

export async function askCivicQuestion(question: string) {
  return api.request<{ answer: string; source_title: string | null; used_llm: boolean; disclaimer: string }>(
    "/api/ai/ask", { method: "POST", json: { question } },
  );
}

export function uploadUrl(imagePath: string): string {
  // backend stores paths like "app/uploads/xyz.jpg", served at /uploads/xyz.jpg
  const filename = imagePath.split("/").pop();
  return `${api.API_BASE_URL}/uploads/${filename}`;
}

// ---------- Community & direct messaging ----------
export interface SocialUser { id: string; full_name: string; role: string; following?: boolean; request_sent?: boolean; followers_count?: number; }
export interface CommunityComment { id: string; content: string; created_at: string; author: SocialUser; }
export interface CommunityPost { id: string; content: string; created_at: string; author: SocialUser; like_count: number; comment_count: number; liked_by_me: boolean; }
export interface DirectConversation { id: string; other_user: SocialUser; last_message: string | null; last_message_at: string; unread_count: number; }
export interface DirectMessage { id: string; content: string; created_at: string; read_at: string | null; sender: SocialUser; }

export async function communityFeed() {
  return api.request<{items: CommunityPost[]; total: number; page: number}>("/api/community/feed");
}
export async function communityCreatePost(content: string) {
  return api.request<CommunityPost>("/api/community/posts", { method: "POST", json: { content } });
}
export async function communityToggleLike(postId: string) {
  return api.request<{liked: boolean; like_count: number}>(`/api/community/posts/${postId}/like`, { method: "POST" });
}
export async function communityComments(postId: string) {
  return api.request<{items: CommunityComment[]}>(`/api/community/posts/${postId}/comments`);
}
export async function communityAddComment(postId: string, content: string) {
  return api.request<CommunityComment>(`/api/community/posts/${postId}/comments`, { method: "POST", json: { content } });
}
export async function communitySearchUsers(q = "") {
  return api.request<{items: SocialUser[]}>( "/api/community/users", { query: { q } });
}
export async function communityToggleFollow(userId: string) {
  return api.request<{following: boolean; request_sent: boolean; followers_count: number}>(`/api/community/users/${userId}/follow`, { method: "POST" });
}
export async function chatConversations() {
  return api.request<{items: DirectConversation[]}>("/api/chat/conversations");
}
export async function chatStartConversation(userId: string) {
  return api.request<{id: string; other_user: SocialUser}>(`/api/chat/conversations/${userId}`, { method: "POST" });
}
export async function chatMessages(conversationId: string) {
  return api.request<{items: DirectMessage[]}>(`/api/chat/conversations/${conversationId}/messages`);
}
export async function chatSendMessage(conversationId: string, content: string) {
  return api.request<DirectMessage>(`/api/chat/conversations/${conversationId}/messages`, { method: "POST", json: { content } });
}
