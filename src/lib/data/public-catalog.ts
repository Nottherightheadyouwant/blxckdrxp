import fs from "node:fs";
import path from "node:path";
import { unstable_cache } from "next/cache";
import {
  GALLERY_WORKS_CONFIG,
  PUBLIC_ARTISTS_CONFIG,
  SERVICES_CONFIG,
  STUDIOS_CONFIG,
} from "@/config/studio-config";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/admin";
import type { StudioHoursMap } from "@/types/database";

export interface PublicStudio {
  id: string;
  slug: string;
  name: string;
  address: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  hours: StudioHoursMap;
}

export interface PublicArtist {
  id: string;
  slug: string;
  artistCode: string;
  displayName: string;
  roleTitle: string;
  specialties: string[];
  portraitPath: string | null;
  studioIds: string[];
}

export interface PublicService {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  defaultDurationMinutes: number;
}

export interface PublicGalleryItem {
  id: string;
  caption: string | null;
  artistId: string | null;
  artistName: string | null;
  artistSlug: string | null;
  serviceId: string | null;
  serviceName: string | null;
  serviceSlug: string | null;
  imageUrl: string | null;
  stencilUrl: string | null;
  placeholderLabel?: string;
}

export function publicAssetExists(publicRelativePath: string): boolean {
  const clean = publicRelativePath.replace(/^\/+/, "");
  const fullPath = path.join(process.cwd(), "public", clean);
  try {
    return fs.existsSync(fullPath);
  } catch {
    return false;
  }
}

const fetchLivePublicCatalog = unstable_cache(
  async () => {
    const admin = getSupabaseAdmin();
    const [
      { data: studioRows },
      { data: artistRows },
      { data: artistStudioRows },
      { data: serviceRows },
      { data: mediaRows },
    ] = await Promise.all([
      admin.from("studios").select("*").eq("is_active", true).order("city"),
      admin
        .from("artists")
        .select("*")
        .eq("is_active", true)
        .eq("is_public", true)
        .order("artist_code"),
      admin.from("artist_studios").select("artist_id, studio_id"),
      admin
        .from("services")
        .select("*")
        .eq("is_active", true)
        .order("sort_order"),
      admin
        .from("media")
        .select("*")
        .eq("is_public", true)
        .in("kind", ["gallery_tattoo", "stencil"])
        .order("created_at", { ascending: false }),
    ]);

    return {
      studioRows,
      artistRows,
      artistStudioRows,
      serviceRows,
      mediaRows,
    };
  },
  ["public-catalog"],
  { revalidate: 60, tags: ["public-catalog"] }
);

export async function getPublicCatalog(): Promise<{
  studios: PublicStudio[];
  artists: PublicArtist[];
  services: PublicService[];
  gallery: PublicGalleryItem[];
  logoExists: boolean;
  isLiveDb: boolean;
}> {
  const logoExists =
    publicAssetExists("/assets/logo-drop.jpg") &&
    publicAssetExists("/assets/logo-wordmark.png");

  if (!isSupabaseConfigured()) {
    const fallbackStudios: PublicStudio[] = STUDIOS_CONFIG.map((s, idx) => ({
      id: `fallback-studio-${idx + 1}`,
      slug: s.slug,
      name: s.name,
      address: s.address,
      city: s.city,
      latitude: s.coordinates.lat,
      longitude: s.coordinates.lng,
      phone: s.phone,
      hours: s.defaultHours,
    }));

    const fallbackArtists: PublicArtist[] = PUBLIC_ARTISTS_CONFIG.map((a, idx) => ({
      id: `fallback-artist-${idx + 1}`,
      slug: a.slug,
      artistCode: `BD-A-0${idx + 1}`,
      displayName: a.displayName,
      roleTitle: a.roleTitle,
      specialties: [...a.specialties],
      portraitPath: publicAssetExists(a.portraitPath) ? a.portraitPath : null,
      studioIds: fallbackStudios.map((st) => st.id),
    }));

    const fallbackServices: PublicService[] = SERVICES_CONFIG.map((sv, idx) => ({
      id: `fallback-service-${idx + 1}`,
      slug: sv.slug,
      name: sv.name,
      description: null,
      defaultDurationMinutes: sv.defaultDurationMinutes,
    }));

    const fallbackGallery: PublicGalleryItem[] = GALLERY_WORKS_CONFIG.map((item) => {
      const artist = item.artistSlug
        ? fallbackArtists.find((a) => a.slug === item.artistSlug)
        : null;
      const service = fallbackServices.find((s) => s.slug === item.serviceSlug);
      return {
        id: item.id,
        caption: item.caption,
        artistId: artist?.id ?? null,
        artistName: artist?.displayName ?? "Black Drop Studio",
        artistSlug: artist?.slug ?? null,
        serviceId: service?.id ?? null,
        serviceName: service?.name ?? item.serviceSlug,
        serviceSlug: service?.slug ?? item.serviceSlug,
        imageUrl: publicAssetExists(item.imageUrl) ? item.imageUrl : null,
        stencilUrl: publicAssetExists(item.stencilUrl) ? item.stencilUrl : null,
      };
    });

    return {
      studios: fallbackStudios,
      artists: fallbackArtists,
      services: fallbackServices,
      gallery: fallbackGallery,
      logoExists,
      isLiveDb: false,
    };
  }

  try {
    const admin = getSupabaseAdmin();
    const {
      studioRows,
      artistRows,
      artistStudioRows,
      serviceRows,
      mediaRows,
    } = await fetchLivePublicCatalog();

    const studios: PublicStudio[] = (studioRows ?? []).map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
      address: s.address,
      city: s.city,
      latitude: s.latitude ? Number(s.latitude) : null,
      longitude: s.longitude ? Number(s.longitude) : null,
      phone: s.phone,
      hours: s.hours as StudioHoursMap,
    }));

    const artists: PublicArtist[] = (artistRows ?? []).map((a) => ({
      id: a.id,
      slug: a.slug,
      artistCode: a.artist_code,
      displayName: a.display_name,
      roleTitle: a.role_title,
      specialties: a.specialties ?? [],
      portraitPath:
        a.portrait_path && publicAssetExists(a.portrait_path)
          ? a.portrait_path
          : null,
      studioIds: (artistStudioRows ?? [])
        .filter((link) => link.artist_id === a.id)
        .map((link) => link.studio_id),
    }));

    const services: PublicService[] = (serviceRows ?? []).map((sv) => ({
      id: sv.id,
      slug: sv.slug,
      name: sv.name,
      description: sv.description,
      defaultDurationMinutes: sv.default_duration_minutes,
    }));

    const stencilById = new Map<string, string>();
    for (const m of mediaRows ?? []) {
      if (m.kind === "stencil") {
        const url = m.bucket === "local-assets"
          ? m.storage_path
          : admin.storage.from(m.bucket).getPublicUrl(m.storage_path).data.publicUrl;
        stencilById.set(m.id, url);
      }
    }

    const dbGallery: PublicGalleryItem[] = (mediaRows ?? [])
      .filter((m) => m.kind === "gallery_tattoo")
      .map((m) => {
        const artist = artists.find((a) => a.id === m.artist_id);
        const service = services.find((s) => s.id === m.service_id);
        const isLocalPlaceholder = m.bucket === "placeholder";
        const imageUrl = isLocalPlaceholder
          ? null
          : m.bucket === "local-assets"
            ? m.storage_path
            : admin.storage.from(m.bucket).getPublicUrl(m.storage_path).data.publicUrl;

        return {
          id: m.id,
          caption: m.caption,
          artistId: artist?.id ?? null,
          artistName: artist?.displayName ?? null,
          artistSlug: artist?.slug ?? null,
          serviceId: service?.id ?? null,
          serviceName: service?.name ?? null,
          serviceSlug: service?.slug ?? null,
          imageUrl,
          stencilUrl: m.stencil_media_id
            ? (stencilById.get(m.stencil_media_id) ?? null)
            : null,
          placeholderLabel: isLocalPlaceholder
            ? m.caption ?? "Approved tattoo photo placeholder"
            : undefined,
        };
      });

    const gallery: PublicGalleryItem[] =
      dbGallery.length > 0
        ? dbGallery
        : GALLERY_WORKS_CONFIG.map((item) => {
          const artist = item.artistSlug
            ? artists.find((a) => a.slug === item.artistSlug)
            : null;
          const service = services.find((s) => s.slug === item.serviceSlug);
          return {
            id: item.id,
            caption: item.caption,
            artistId: artist?.id ?? null,
            artistName: artist?.displayName ?? "Black Drop Studio",
            artistSlug: artist?.slug ?? null,
            serviceId: service?.id ?? null,
            serviceName: service?.name ?? item.serviceSlug,
            serviceSlug: service?.slug ?? item.serviceSlug,
            imageUrl: publicAssetExists(item.imageUrl) ? item.imageUrl : null,
            stencilUrl: publicAssetExists(item.stencilUrl)
              ? item.stencilUrl
              : null,
          };
        });

    return {
      studios,
      artists,
      services,
      gallery,
      logoExists,
      isLiveDb: studios.length > 0,
    };
  } catch {
    return {
      studios: [],
      artists: [],
      services: [],
      gallery: [],
      logoExists,
      isLiveDb: false,
    };
  }
}
