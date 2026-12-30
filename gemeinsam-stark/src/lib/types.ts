export type AccountStatus = 'pending' | 'needs_info' | 'approved' | 'rejected' | 'suspicious' | 'banned';
export type CommunityRole = 'founder' | 'community_admin' | 'moderator' | 'member' | 'new_member';

export interface Profile {
  id: string;
  display_name: string;
  status: AccountStatus;
  community_role: CommunityRole;
  bio: string | null;
  bundesland: string | null;
  interests: string[];
  show_bio: boolean;
  show_bundesland: boolean;
  show_online: boolean;
  show_read_receipts: boolean;
  allow_contact_requests: boolean;
  buddy_available: boolean;
  rules_version_accepted: number | null;
}

export interface UserSettings {
  theme: 'system' | 'light' | 'dark';
  font_scale: number;
  energy_mode: boolean;
  reduced_stimuli: boolean;
  high_contrast: boolean;
  notify_level: 'all' | 'mentions' | 'replies' | 'important' | 'none';
  lockscreen_preview: boolean;
  digest: 'none' | 'daily' | 'weekly';
  quiet_from: string | null;
  quiet_to: string | null;
  home_layout: string[];
}

export interface MyGroup {
  group_id: string;
  name: string;
  category: string;
  logo_path: string | null;
  role: 'member' | 'moderator' | 'group_admin';
  unread: number;
  last_message_at: string | null;
  self_muted: boolean;
  is_announcement_channel: boolean;
  group_status: 'active' | 'archived' | 'closed';
}

export interface DirectoryGroup {
  id: string;
  name: string;
  short_description: string;
  category_id: string;
  category: string;
  category_sort: number;
  is_regional: boolean;
  access: 'open' | 'approval' | 'invite_only';
  status: 'active' | 'archived' | 'closed';
  member_count: number | null;
  my_status: 'active' | 'pending' | 'left' | 'removed' | 'rejected' | null;
  texts_are_placeholders: boolean;
  logo_path: string | null;
  is_youth_protected: boolean;
}

export interface Message {
  id: string;
  group_id: string;
  author_id: string | null;
  kind: 'text' | 'announcement' | 'system';
  title: string | null;
  body: string | null;
  reply_to: string | null;
  status: 'published' | 'held' | 'removed';
  is_official: boolean;
  important: boolean;
  pinned: boolean;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  moderation_reasons: string[];
}

export const PERMISSIONS: Record<string, string> = {
  'members.approve': 'Mitgliedsanträge bearbeiten',
  'members.manage': 'Mitglieder verwalten und verwarnen',
  'members.ban': 'Mitglieder communityweit sperren',
  'groups.manage': 'Gruppen und Kategorien verwalten, Gruppen-Admins ernennen',
  'content.moderate': 'Beiträge communityweit freigeben/entfernen',
  'reports.handle': 'Meldungen und Moderationsfälle bearbeiten',
  'announcements.publish': 'Ankündigungen veröffentlichen (auch gruppenübergreifend)',
  'knowledge.manage': 'Wissensbibliothek verwalten (ab Phase 2)',
  'security.view': 'Sicherheitszentrale einsehen',
  'invites.create': 'Einladungslinks erstellen',
  'settings.manage': 'Community-Einstellungen und Rechtstexte bearbeiten',
  'data.export': 'Konfiguration und Daten exportieren',
};

export const ROLLEN: Record<CommunityRole, string> = {
  founder: 'Community-Gründer',
  community_admin: 'Community-Admin',
  moderator: 'Moderation',
  member: 'Mitglied',
  new_member: 'Neues Mitglied',
};

export const BUNDESLAENDER = [
  'Baden-Württemberg', 'Bayern', 'Berlin', 'Brandenburg', 'Bremen', 'Hamburg', 'Hessen',
  'Mecklenburg-Vorpommern', 'Niedersachsen', 'Nordrhein-Westfalen', 'Rheinland-Pfalz', 'Saarland',
  'Sachsen', 'Sachsen-Anhalt', 'Schleswig-Holstein', 'Thüringen',
];
