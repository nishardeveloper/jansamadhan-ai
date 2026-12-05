export type UserRole = "citizen" | "admin";

export interface User {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  is_demo: boolean;
  created_at: string;
}

export type GrievanceCategory =
  | "garbage" | "pothole" | "drainage" | "water_supply"
  | "streetlight" | "electricity" | "sanitation" | "other";

export type GrievanceStatus =
  | "submitted" | "assigned" | "in_progress" | "resolved" | "rejected" | "reopened";

export type GrievancePriority = "low" | "medium" | "high" | "critical";

export interface StatusHistoryEntry {
  old_status: string | null;
  new_status: string;
  note: string | null;
  created_at: string;
}

export interface FeedbackEntry {
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface DuplicateCandidate {
  complaint_id: string;
  title: string;
  similarity: number;
  distance_meters: number | null;
}

export interface Grievance {
  id: string;
  complaint_id: string;
  title: string;
  description: string;
  language_detected: string;
  category: GrievanceCategory;
  category_source: string;
  category_confidence: number | null;
  status: GrievanceStatus;
  priority: GrievancePriority;
  area_name: string | null;
  address_text: string | null;
  latitude: number | null;
  longitude: number | null;
  image_path: string | null;
  duplicate_confirmed: boolean;
  citizen_confirmed_resolved: boolean;
  created_at: string;
  updated_at: string;
}

export interface GrievanceDetail extends Grievance {
  history: StatusHistoryEntry[];
  feedback: FeedbackEntry | null;
  duplicate_candidates: DuplicateCandidate[];
}

export interface GrievanceList {
  items: Grievance[];
  total: number;
  page: number;
  page_size: number;
}

export interface AnalyticsSummary {
  total_grievances: number;
  resolved: number;
  open: number;
  avg_resolution_hours: number | null;
  by_category: { category: string; count: number }[];
  by_status: { status: string; count: number }[];
  by_area: { area_name: string; count: number; resolved: number; open: number }[];
  is_demo_data_included: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}
