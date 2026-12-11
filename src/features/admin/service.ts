import { supabase } from '@/lib/supabase';
import { getUserFacingError } from '@/lib/errors';
import type { Database } from '@/types/database.types';

import {
  createReportSchema,
  moderationActionSchema,
  sponsorshipInterestSchema,
  type CreateReportPayload,
  type SponsorshipInterestPayload,
} from './schemas';

type ReportRow = Database['public']['Tables']['reports']['Row'];
type ListingRow = Database['public']['Tables']['listings']['Row'];
type AuditLogRow = Database['public']['Tables']['audit_logs']['Row'];
type ListingStatus = Database['public']['Enums']['listing_status'];
type ReportStatus = Database['public']['Enums']['report_status'];

export type AdminMetrics = {
  totalUsers: number;
  activeListings: number;
  openInquiries: number;
  pendingReports: number;
  sponsorshipInterests: number;
};

export type AdminReport = ReportRow & {
  reporterName: string;
};

export type AdminListing = ListingRow & {
  ownerName: string;
};

export type AdminAuditLog = AuditLogRow & {
  actorName: string;
};

function throwQueryError(message: string, error: { message: string; code?: string }): never {
  throw new Error(getUserFacingError(error, message));
}

function throwValidationError(error: { issues: readonly { message: string }[] }, fallback: string): never {
  throw new Error(error.issues[0]?.message ?? fallback);
}

async function getProfilesById(profileIds: string[]): Promise<Map<string, string>> {
  const uniqueIds = [...new Set(profileIds)];
  const namesById = new Map<string, string>();
  if (!uniqueIds.length) {
    return namesById;
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name')
    .in('id', uniqueIds);
  if (error) {
    throwQueryError('No se pudieron cargar los perfiles', error);
  }

  for (const profile of data) {
    namesById.set(profile.id, profile.full_name?.trim() || 'Usuario');
  }
  return namesById;
}

export async function createReport(payload: CreateReportPayload): Promise<ReportRow> {
  const validation = createReportSchema.safeParse(payload);
  if (!validation.success) {
    throwValidationError(validation.error, 'Revisa los datos del reporte.');
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();
  if (sessionError) {
    throwQueryError('No se pudo comprobar la sesión', sessionError);
  }
  if (!session) {
    throw new Error('Inicia sesión para enviar un reporte.');
  }

  const { data, error } = await supabase
    .from('reports')
    .insert({
      reporter_id: session.user.id,
      target_type: validation.data.targetType,
      target_id: validation.data.targetId,
      reason: validation.data.reason,
      details: validation.data.details || null,
    })
    .select('*')
    .single();
  if (error) {
    throwQueryError('No se pudo enviar el reporte', error);
  }

  return data;
}

export async function submitSponsorshipInterest(
  payload: SponsorshipInterestPayload,
): Promise<void> {
  const validation = sponsorshipInterestSchema.safeParse(payload);
  if (!validation.success) {
    throwValidationError(validation.error, 'Revisa los datos del formulario.');
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();
  if (sessionError) {
    throwQueryError('No se pudo comprobar la sesión', sessionError);
  }

  const { error } = await supabase.from('sponsorship_interest').insert({
    user_id: session?.user.id ?? null,
    role_type: validation.data.roleType,
    full_name: validation.data.fullName,
    email: validation.data.email.trim(),
    city: validation.data.city,
    organization: validation.data.organization || null,
    message: validation.data.message || null,
    consent_accepted: validation.data.consentAccepted,
  });
  if (error) {
    throwQueryError('No se pudo guardar tu interés', error);
  }
}

export async function getAdminMetrics(): Promise<AdminMetrics> {
  const { data, error } = await supabase.rpc('admin_get_dashboard_metrics');
  if (error) {
    throwQueryError('No se pudieron cargar las métricas', error);
  }

  const metrics = data[0];
  if (!metrics) {
    throw new Error('No se recibieron métricas administrativas.');
  }

  return {
    totalUsers: metrics.total_users,
    activeListings: metrics.active_listings,
    openInquiries: metrics.open_inquiries,
    pendingReports: metrics.pending_reports,
    sponsorshipInterests: metrics.sponsorship_interests,
  };
}

export async function getAdminReports(): Promise<AdminReport[]> {
  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) {
    throwQueryError('No se pudieron cargar los reportes', error);
  }

  const namesById = await getProfilesById(data.map(({ reporter_id }) => reporter_id));
  return data.map((report) => ({
    ...report,
    reporterName: namesById.get(report.reporter_id) ?? 'Usuario',
  }));
}

export async function getAdminListings(): Promise<AdminListing[]> {
  const { data, error } = await supabase
    .from('listings')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(100);
  if (error) {
    throwQueryError('No se pudieron cargar los anuncios para moderación', error);
  }

  const namesById = await getProfilesById(data.map(({ owner_id }) => owner_id));
  return data.map((listing) => ({
    ...listing,
    ownerName: namesById.get(listing.owner_id) ?? 'Usuario',
  }));
}

export async function getAdminAuditLogs(): Promise<AdminAuditLog[]> {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) {
    throwQueryError('No se pudo cargar el historial de auditoría', error);
  }

  const namesById = await getProfilesById(data.map(({ actor_id }) => actor_id));
  return data.map((entry) => ({
    ...entry,
    actorName: namesById.get(entry.actor_id) ?? 'Administrador',
  }));
}

export async function moderateListing(
  listingId: string,
  newStatus: ListingStatus,
  reason: string,
): Promise<void> {
  const validation = moderationActionSchema.safeParse({ reason });
  if (!validation.success) {
    throwValidationError(validation.error, 'Indica el motivo de la moderación.');
  }

  const { error } = await supabase.rpc('admin_moderate_listing', {
    p_listing_id: listingId,
    p_new_status: newStatus,
    p_reason: validation.data.reason,
  });
  if (error) {
    throwQueryError('No se pudo moderar el anuncio', error);
  }
}

export async function resolveReport(
  reportId: string,
  newStatus: Extract<ReportStatus, 'resolved' | 'dismissed'>,
  note: string,
): Promise<void> {
  const validation = moderationActionSchema.safeParse({ reason: note });
  if (!validation.success) {
    throwValidationError(validation.error, 'Indica la nota de resolución.');
  }

  const { error } = await supabase.rpc('admin_resolve_report', {
    p_report_id: reportId,
    p_new_status: newStatus,
    p_note: validation.data.reason,
  });
  if (error) {
    throwQueryError('No se pudo resolver el reporte', error);
  }
}
