import { supabase } from '@/lib/supabase';
import { getUserFacingError } from '@/lib/errors';
import type { Database } from '@/types/database.types';

import { createInquirySchema, sendMessageSchema, type CreateInquiryPayload } from './schemas';

type InquiryRow = Database['public']['Tables']['inquiries']['Row'];
type InquiryMessageRow = Database['public']['Tables']['inquiry_messages']['Row'];
type InquiryStatus = Database['public']['Enums']['inquiry_status'];
type ProfileRow = Database['public']['Tables']['profiles']['Row'];

type ListingSummary = {
  id: string;
  title: string;
  price_monthly: number;
  zone: string | null;
  city: string;
  imageUrl: string | null;
};

type ParticipantSummary = {
  id: string;
  displayName: string;
};

export type InquiryListItem = {
  inquiry: InquiryRow;
  listing: ListingSummary | null;
  otherParticipant: ParticipantSummary;
  lastMessage: Pick<InquiryMessageRow, 'body' | 'created_at' | 'sender_id'> | null;
};

export type InquiryThread = {
  inquiry: InquiryRow;
  listing: ListingSummary | null;
  otherParticipant: ParticipantSummary;
  messages: InquiryMessageRow[];
  blocked: boolean;
};

export type OwnerInquiryCounts = {
  pendingCount: number;
  countsByListing: Record<string, number>;
};

function throwQueryError(message: string, error: { message: string; code?: string }): never {
  throw new Error(getUserFacingError(error, message));
}

function getDisplayName(profile: Pick<ProfileRow, 'full_name'> | null | undefined): string {
  return profile?.full_name?.trim() || 'Usuario';
}

async function getListingSummaries(listingIds: string[]): Promise<Map<string, ListingSummary>> {
  const summaries = new Map<string, ListingSummary>();
  const uniqueIds = [...new Set(listingIds)];
  if (!uniqueIds.length) {
    return summaries;
  }

  const [{ data: listings, error: listingError }, { data: media, error: mediaError }] = await Promise.all([
    supabase
      .from('listings')
      .select('id, title, price_monthly, zone, city')
      .in('id', uniqueIds),
    supabase
      .from('listing_media')
      .select('listing_id, storage_path, sort_order')
      .in('listing_id', uniqueIds)
      .order('sort_order', { ascending: true }),
  ]);
  if (listingError) {
    throwQueryError('No se pudieron cargar los datos de los alojamientos', listingError);
  }
  if (mediaError) {
    throwQueryError('No se pudieron cargar las fotografías de los alojamientos', mediaError);
  }

  const imagePaths = new Map<string, string>();
  for (const image of media) {
    if (!imagePaths.has(image.listing_id)) {
      imagePaths.set(image.listing_id, image.storage_path);
    }
  }

  for (const listing of listings) {
    const path = imagePaths.get(listing.id);
    const imageUrl = path
      ? supabase.storage.from('listing-images').getPublicUrl(path).data.publicUrl
      : null;
    summaries.set(listing.id, { ...listing, imageUrl });
  }

  return summaries;
}

async function getProfiles(profileIds: string[]): Promise<Map<string, ProfileRow>> {
  const profilesById = new Map<string, ProfileRow>();
  const uniqueIds = [...new Set(profileIds)];
  if (!uniqueIds.length) {
    return profilesById;
  }

  const { data, error } = await supabase.from('profiles').select('*').in('id', uniqueIds);
  if (error) {
    throwQueryError('No se pudieron cargar los participantes', error);
  }

  for (const profile of data) {
    profilesById.set(profile.id, profile);
  }
  return profilesById;
}

export async function createInquiryAndFirstMessage(payload: CreateInquiryPayload): Promise<string> {
  const validation = createInquirySchema.safeParse(payload);
  if (!validation.success) {
    throw new Error(validation.error.issues[0]?.message ?? 'Revisa los datos de la consulta.');
  }

  const { listingId, ownerId, message, requestedVisitDate } = validation.data;
  const { data, error } = await supabase.rpc('create_or_append_inquiry', {
    target_listing_id: listingId,
    target_owner_id: ownerId,
    first_message: message,
    visit_at: requestedVisitDate || undefined,
  });
  if (error) {
    throwQueryError('No se pudo enviar la consulta', error);
  }

  return data;
}

export async function getMyInquiries(userId: string): Promise<InquiryListItem[]> {
  const { data: inquiries, error } = await supabase
    .from('inquiries')
    .select('*')
    .or(`sender_id.eq.${userId},owner_id.eq.${userId}`)
    .order('updated_at', { ascending: false });
  if (error) {
    throwQueryError('No se pudieron cargar tus conversaciones', error);
  }
  if (!inquiries.length) {
    return [];
  }

  const otherParticipantIds = inquiries.map((inquiry) =>
    inquiry.sender_id === userId ? inquiry.owner_id : inquiry.sender_id,
  );
  const inquiryIds = inquiries.map(({ id }) => id);
  const [{ data: messages, error: messagesError }, listingsById, profilesById] = await Promise.all([
    supabase
      .from('inquiry_messages')
      .select('inquiry_id, body, created_at, sender_id')
      .in('inquiry_id', inquiryIds)
      .order('created_at', { ascending: false }),
    getListingSummaries(inquiries.map(({ listing_id }) => listing_id)),
    getProfiles(otherParticipantIds),
  ]);
  if (messagesError) {
    throwQueryError('No se pudieron cargar los últimos mensajes', messagesError);
  }

  const latestMessageByInquiry = new Map<
    string,
    Pick<InquiryMessageRow, 'body' | 'created_at' | 'sender_id'>
  >();
  for (const message of messages) {
    if (!latestMessageByInquiry.has(message.inquiry_id)) {
      latestMessageByInquiry.set(message.inquiry_id, {
        body: message.body,
        created_at: message.created_at,
        sender_id: message.sender_id,
      });
    }
  }

  return inquiries.map((inquiry) => {
    const otherParticipantId =
      inquiry.sender_id === userId ? inquiry.owner_id : inquiry.sender_id;
    return {
      inquiry,
      listing: listingsById.get(inquiry.listing_id) ?? null,
      otherParticipant: {
        id: otherParticipantId,
        displayName: getDisplayName(profilesById.get(otherParticipantId)),
      },
      lastMessage: latestMessageByInquiry.get(inquiry.id) ?? null,
    };
  });
}

export async function getInquiryThread(inquiryId: string): Promise<InquiryThread | null> {
  const { data: inquiry, error } = await supabase
    .from('inquiries')
    .select('*')
    .eq('id', inquiryId)
    .maybeSingle();
  if (error) {
    throwQueryError('No se pudo cargar la conversación', error);
  }
  if (!inquiry) {
    return null;
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) {
    throwQueryError('No se pudo comprobar la sesión', userError);
  }
  if (!user || (user.id !== inquiry.sender_id && user.id !== inquiry.owner_id)) {
    return null;
  }

  const otherParticipantId = user.id === inquiry.sender_id ? inquiry.owner_id : inquiry.sender_id;
  const [
    { data: messages, error: messagesError },
    listingsById,
    profilesById,
    { data: blocked, error: blockedError },
  ] = await Promise.all([
    supabase
      .from('inquiry_messages')
      .select('*')
      .eq('inquiry_id', inquiryId)
      .order('created_at', { ascending: true }),
    getListingSummaries([inquiry.listing_id]),
    getProfiles([otherParticipantId]),
    supabase.rpc('get_inquiry_block_status', { target_inquiry_id: inquiryId }),
  ]);
  if (messagesError) {
    throwQueryError('No se pudieron cargar los mensajes', messagesError);
  }
  if (blockedError) {
    throwQueryError('No se pudo comprobar el estado de bloqueo', blockedError);
  }

  return {
    inquiry,
    listing: listingsById.get(inquiry.listing_id) ?? null,
    otherParticipant: {
      id: otherParticipantId,
      displayName: getDisplayName(profilesById.get(otherParticipantId)),
    },
    messages,
    blocked,
  };
}

export async function sendInquiryMessage(
  inquiryId: string,
  senderId: string,
  body: string,
): Promise<void> {
  const validation = sendMessageSchema.safeParse({ body });
  if (!validation.success) {
    throw new Error(validation.error.issues[0]?.message ?? 'Revisa el mensaje.');
  }

  const { error } = await supabase.from('inquiry_messages').insert({
    inquiry_id: inquiryId,
    sender_id: senderId,
    body: validation.data.body,
  });
  if (error) {
    throwQueryError('No se pudo enviar el mensaje', error);
  }
}

export async function updateInquiryStatus(
  inquiryId: string,
  status: Extract<InquiryStatus, 'visit_requested' | 'closed'>,
): Promise<void> {
  const { error } = await supabase.from('inquiries').update({ status }).eq('id', inquiryId);
  if (error) {
    throwQueryError('No se pudo actualizar la consulta', error);
  }
}

export async function blockUser(blockerId: string, blockedId: string): Promise<void> {
  if (blockerId === blockedId) {
    throw new Error('No puedes bloquear tu propia cuenta.');
  }

  const { error } = await supabase.from('user_blocks').insert({
    blocker_id: blockerId,
    blocked_id: blockedId,
  });
  if (error && error.code !== '23505') {
    throwQueryError('No se pudo bloquear al usuario', error);
  }
}

export async function getOwnerInquiryCounts(ownerId: string): Promise<OwnerInquiryCounts> {
  const { data, error } = await supabase
    .from('inquiries')
    .select('listing_id, status')
    .eq('owner_id', ownerId);
  if (error) {
    throwQueryError('No se pudieron cargar los contadores de consultas', error);
  }

  const countsByListing: Record<string, number> = {};
  let pendingCount = 0;
  for (const inquiry of data) {
    countsByListing[inquiry.listing_id] = (countsByListing[inquiry.listing_id] ?? 0) + 1;
    if (inquiry.status === 'new' || inquiry.status === 'visit_requested') {
      pendingCount += 1;
    }
  }

  return { pendingCount, countsByListing };
}
