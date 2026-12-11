import { supabase } from '@/lib/supabase';
import { getUserFacingError } from '@/lib/errors';
import type { Database } from '@/types/database.types';

import type { ListingData } from './schemas';

type ListingRow = Database['public']['Tables']['listings']['Row'];
type ListingInsert = Database['public']['Tables']['listings']['Insert'];
type ListingMediaRow = Database['public']['Tables']['listing_media']['Row'];
type ListingStatus = Database['public']['Enums']['listing_status'];
type ListingImageMime = 'image/jpeg' | 'image/png' | 'image/webp';
export type ListingType = ListingRow['property_type'];

export type ListingSearchFilters = {
  city?: string;
  zone?: string;
  property_type?: ListingRow['property_type'];
  maxPrice?: number;
  expensesIncluded?: boolean;
  isFurnished?: boolean;
  availableFrom?: string;
  sortBy?: 'newest' | 'price_asc' | 'price_desc';
};

export type PublicAdvertiser = {
  display_name: string;
  member_since: string;
  active_listings_count: number;
};

export type ListingImage = ListingMediaRow & {
  publicUrl: string;
};

export type ListingWithMedia = ListingRow & {
  images: ListingImage[];
};

export type PublicListingDetail = ListingWithMedia & {
  advertiser: PublicAdvertiser;
};

type ListingPayload = ListingData & {
  id?: string;
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const allowedMimeTypes = new Set<string>(['image/jpeg', 'image/png', 'image/webp']);

function isListingImageMime(mimeType: string): mimeType is ListingImageMime {
  return allowedMimeTypes.has(mimeType);
}

function withPublicUrl(media: ListingMediaRow): ListingImage {
  const { data } = supabase.storage.from('listing-images').getPublicUrl(media.storage_path);
  return { ...media, publicUrl: data.publicUrl };
}

async function getListingImages(listingIds: string[]): Promise<Map<string, ListingImage[]>> {
  const imagesByListing = new Map<string, ListingImage[]>();
  if (!listingIds.length) {
    return imagesByListing;
  }

  const { data, error } = await supabase
    .from('listing_media')
    .select('*')
    .in('listing_id', listingIds)
    .order('sort_order', { ascending: true });

  if (error) {
    throw new Error(getUserFacingError(error, 'No se pudieron cargar las fotografías.'));
  }

  for (const media of data) {
    const images = imagesByListing.get(media.listing_id) ?? [];
    images.push(withPublicUrl(media));
    imagesByListing.set(media.listing_id, images);
  }

  return imagesByListing;
}

export async function getMyListings(ownerId: string): Promise<ListingWithMedia[]> {
  const { data, error } = await supabase
    .from('listings')
    .select('*')
    .eq('owner_id', ownerId)
    .neq('status', 'removed')
    .order('updated_at', { ascending: false });

  if (error) {
    throw new Error(getUserFacingError(error, 'No se pudieron cargar tus alojamientos.'));
  }

  const imagesByListing = await getListingImages(data.map(({ id }) => id));
  return data.map((listing) => ({
    ...listing,
    images: imagesByListing.get(listing.id) ?? [],
  }));
}

export async function searchPublicListings(
  filters: ListingSearchFilters,
  page: number,
  pageSize: number,
): Promise<{ listings: ListingWithMedia[]; count: number }> {
  const start = Math.max(0, page) * Math.max(1, pageSize);
  const end = start + Math.max(1, pageSize) - 1;
  let query = supabase
    .from('listings')
    .select('*', { count: 'exact' })
    .eq('status', 'active');

  if (filters.city?.trim()) {
    query = query.ilike('city', filters.city.trim());
  }
  if (filters.zone?.trim()) {
    query = query.ilike('zone', `%${filters.zone.trim()}%`);
  }
  if (filters.property_type) {
    query = query.eq('property_type', filters.property_type);
  }
  if (filters.maxPrice !== undefined && Number.isFinite(filters.maxPrice)) {
    query = query.lte('price_monthly', filters.maxPrice);
  }
  if (filters.expensesIncluded !== undefined) {
    query = query.eq('expenses_included', filters.expensesIncluded);
  }
  if (filters.isFurnished !== undefined) {
    query = query.eq('is_furnished', filters.isFurnished);
  }
  if (filters.availableFrom) {
    query = query.or(`available_from.is.null,available_from.lte.${filters.availableFrom}`);
  }

  switch (filters.sortBy) {
    case 'price_asc':
      query = query.order('price_monthly', { ascending: true });
      break;
    case 'price_desc':
      query = query.order('price_monthly', { ascending: false });
      break;
    default:
      query = query.order('created_at', { ascending: false });
  }

  const { data, error, count } = await query
    .order('id', { ascending: true })
    .range(start, end);

  if (error) {
    throw new Error(getUserFacingError(error, 'No se pudieron buscar alojamientos.'));
  }

  const imagesByListing = await getListingImages(data.map(({ id }) => id));
  return {
    listings: data.map((listing) => ({
      ...listing,
      images: imagesByListing.get(listing.id) ?? [],
    })),
    count: count ?? 0,
  };
}

export async function getPublicListingDetail(id: string): Promise<PublicListingDetail | null> {
  const { data, error } = await supabase
    .from('listings')
    .select('*')
    .eq('id', id)
    .eq('status', 'active')
    .maybeSingle();

  if (error) {
    throw new Error(getUserFacingError(error, 'No se pudo cargar el alojamiento.'));
  }
  if (!data) {
    return null;
  }

  const [{ data: advertiserRows, error: advertiserError }, imagesByListing] = await Promise.all([
    supabase.rpc('get_public_listing_advertiser', { target_listing_id: id }),
    getListingImages([id]),
  ]);
  if (advertiserError) {
    throw new Error(
      getUserFacingError(advertiserError, 'No se pudo cargar la información del anunciante.'),
    );
  }

  const advertiser = advertiserRows[0];
  if (!advertiser) {
    throw new Error('No se pudo cargar la información pública del anunciante.');
  }

  return {
    ...data,
    images: imagesByListing.get(data.id) ?? [],
    advertiser,
  };
}

export async function getUserFavoriteIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('favorites')
    .select('listing_id')
    .eq('user_id', userId);

  if (error) {
    throw new Error(getUserFacingError(error, 'No se pudieron cargar tus favoritos.'));
  }

  return data.map(({ listing_id }) => listing_id);
}

export async function getUserFavorites(userId: string): Promise<ListingWithMedia[]> {
  const { data: favoriteRows, error: favoritesError } = await supabase
    .from('favorites')
    .select('listing_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (favoritesError) {
    throw new Error(getUserFacingError(favoritesError, 'No se pudieron cargar tus favoritos.'));
  }

  const listingIds = favoriteRows.map(({ listing_id }) => listing_id);
  if (!listingIds.length) {
    return [];
  }

  const { data, error } = await supabase
    .from('listings')
    .select('*')
    .in('id', listingIds)
    .eq('status', 'active');

  if (error) {
    throw new Error(getUserFacingError(error, 'No se pudieron cargar tus alojamientos favoritos.'));
  }

  const listingById = new Map(data.map((listing) => [listing.id, listing]));
  const orderedListings = listingIds
    .map((listingId) => listingById.get(listingId))
    .filter((listing): listing is ListingRow => listing !== undefined);
  const imagesByListing = await getListingImages(orderedListings.map(({ id }) => id));

  return orderedListings.map((listing) => ({
    ...listing,
    images: imagesByListing.get(listing.id) ?? [],
  }));
}

export async function toggleFavorite(userId: string, listingId: string): Promise<boolean> {
  const { data: deletedRows, error: deleteError } = await supabase
    .from('favorites')
    .delete()
    .eq('user_id', userId)
    .eq('listing_id', listingId)
    .select('listing_id');

  if (deleteError) {
    throw new Error(getUserFacingError(deleteError, 'No se pudo actualizar el favorito.'));
  }
  if (deletedRows.length) {
    return false;
  }

  const { error: insertError } = await supabase.from('favorites').insert({
    user_id: userId,
    listing_id: listingId,
  });
  if (insertError) {
    throw new Error(getUserFacingError(insertError, 'No se pudo guardar el favorito.'));
  }

  return true;
}

export async function getListingById(id: string): Promise<ListingWithMedia | null> {
  const { data, error } = await supabase.from('listings').select('*').eq('id', id).maybeSingle();

  if (error) {
    throw new Error(getUserFacingError(error, 'No se pudo cargar el alojamiento.'));
  }

  if (!data) {
    return null;
  }

  const imagesByListing = await getListingImages([data.id]);
  return { ...data, images: imagesByListing.get(data.id) ?? [] };
}

export async function upsertListing(
  payload: ListingPayload,
  status: Extract<ListingStatus, 'draft' | 'active'>,
): Promise<ListingRow> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error('Inicia sesión para guardar tu alojamiento.');
  }

  const { id, ...listingData } = payload;
  const listingFields = {
    ...listingData,
    expenses_detail: listingData.expenses_detail ?? null,
    deposit_amount: listingData.deposit_amount ?? 0,
    available_from: listingData.available_from ?? null,
    min_stay_months: listingData.min_stay_months ?? 1,
  };
  if (id) {
    const { data, error } = await supabase
      .from('listings')
      .update({ ...listingFields, status })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw new Error(getUserFacingError(error, 'No se pudo guardar el alojamiento.'));
    }

    return data;
  }

  const insert: ListingInsert = { ...listingFields, owner_id: user.id, status };
  const { data, error } = await supabase.from('listings').insert(insert).select('*').single();
  if (error) {
    throw new Error(getUserFacingError(error, 'No se pudo guardar el alojamiento.'));
  }

  return data;
}

export async function updateListingStatus(
  id: string,
  status: Extract<ListingStatus, 'active' | 'paused' | 'rented' | 'removed'>,
): Promise<void> {
  const { error } = await supabase.from('listings').update({ status }).eq('id', id);

  if (error) {
    throw new Error(getUserFacingError(error, 'No se pudo actualizar el estado.'));
  }
}

export async function uploadListingImage(
  userId: string,
  listingId: string,
  fileUri: string,
  mimeType: string,
  sortOrder: number,
): Promise<ListingImage> {
  if (!isListingImageMime(mimeType)) {
    throw new Error('Elige una imagen JPG, PNG o WebP.');
  }

  const response = await fetch(fileUri);
  if (!response.ok) {
    throw new Error('No se pudo leer el archivo seleccionado.');
  }

  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength >= MAX_IMAGE_BYTES) {
    throw new Error('Cada fotografía debe pesar menos de 5 MB.');
  }

  const fileBytes = await response.arrayBuffer();
  if (fileBytes.byteLength >= MAX_IMAGE_BYTES) {
    throw new Error('Cada fotografía debe pesar menos de 5 MB.');
  }

  const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType.slice('image/'.length);
  const randomSuffix = Math.random().toString(36).slice(2, 10);
  const storagePath = `${userId}/${listingId}/${Date.now()}-${randomSuffix}.${extension}`;
  const storage = supabase.storage.from('listing-images');

  const { error: uploadError } = await storage.upload(storagePath, fileBytes, {
    contentType: mimeType,
    upsert: false,
  });

  if (uploadError) {
    throw new Error(getUserFacingError(uploadError, 'No se pudo subir la fotografía.'));
  }

  const { data, error: insertError } = await supabase
    .from('listing_media')
    .insert({
      listing_id: listingId,
      storage_path: storagePath,
      sort_order: sortOrder,
    })
    .select('*')
    .single();

  if (insertError) {
    const { error: cleanupError } = await storage.remove([storagePath]);
    if (cleanupError) {
      throw new Error(
        getUserFacingError(
          cleanupError,
          'No se pudo registrar la fotografía y tampoco limpiar el archivo subido.',
        ),
      );
    }

    throw new Error(getUserFacingError(insertError, 'No se pudo registrar la fotografía.'));
  }

  return withPublicUrl(data);
}

export async function deleteListingImage(mediaId: string, storagePath: string): Promise<void> {
  const storage = supabase.storage.from('listing-images');
  const { error: storageError } = await storage.remove([storagePath]);

  if (storageError) {
    throw new Error(getUserFacingError(storageError, 'No se pudo eliminar el archivo.'));
  }

  const { error: mediaError } = await supabase.from('listing_media').delete().eq('id', mediaId);

  if (mediaError) {
    throw new Error(getUserFacingError(mediaError, 'Se eliminó el archivo, pero no su registro.'));
  }
}
