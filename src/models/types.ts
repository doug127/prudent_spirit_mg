export type SystemRole = 'superadmin' | 'president' | 'member';

export type PermissionCode =
  | 'announcements.manage'
  | 'rides.plan'
  | 'rides.formation'
  | 'mileage.approve'
  | 'members.manage'
  | 'permissions.manage';

export interface PermissionDefinition {
  code: PermissionCode;
  name: string;
  description: string;
}

export interface Rank {
  id: string;
  code: string;
  name: string;
  hierarchy_order: number;
  badge_color: string;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  biker_nickname: string | null;
  phone: string | null;
  avatar_url: string | null;
  system_role: SystemRole;
  rank_id: string | null;
  total_approved_km: number;
  is_active: boolean;
  is_visible_in_ranking: boolean;
  joined_at: string;
  created_at: string;
  updated_at: string;
}

export interface ProfileWithRank extends Profile {
  rank: Rank | null;
}

export interface Motorcycle {
  id: string;
  user_id: string;
  brand: string;
  model: string;
  displacement_cc: number | null;
  plate_number: string | null;
  is_primary: boolean;
  created_at: string;
}

export interface UserPermissionRecord {
  id: string;
  user_id: string;
  permission_code: PermissionCode;
  granted_by: string | null;
  granted_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  target_table: string | null;
  target_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  actor?: Pick<Profile, 'id' | 'full_name' | 'biker_nickname'> | null;
}

export type FormationType = 'staggered_zigzag' | 'single_file';
export type LaneSide = 'left' | 'right' | 'center';
export type TacticalRole =
  | 'leader'
  | 'road_captain'
  | 'blocker'
  | 'rider'
  | 'support'
  | 'sweeper';

export type MileageStatus = 'pending' | 'approved' | 'rejected';
export type AnnouncementCategory = 'meeting' | 'trip' | 'official' | 'urgent';
export type RideStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
export type RsvpStatus = 'going' | 'maybe' | 'not_going';

export interface AnnouncementAck {
  announcement_id: string;
  user_id: string;
  acknowledged_at: string;
  user?: Pick<Profile, 'id' | 'full_name' | 'biker_nickname' | 'avatar_url'> | null;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  event_date: string | null;
  location_name: string | null;
  location_lat: number | null;
  location_lng: number | null;
  image_url: string | null;
  is_pinned: boolean;
  author_id: string;
  created_at: string;
  updated_at: string;
  author?: Pick<
    ProfileWithRank,
    'id' | 'full_name' | 'biker_nickname' | 'avatar_url' | 'system_role' | 'rank'
  > | null;
  acks: AnnouncementAck[];
}
