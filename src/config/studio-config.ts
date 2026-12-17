/**
 * Black Drop Tattoo Art — Single Source of Truth for Verified Facts & TODO Unknowns
 *
 * Rule: Do NOT invent prices, biographies, years of experience, awards, or reviews.
 * Any unverified or pending item is explicitly marked `TODO` here.
 */

export interface StudioConfigEntry {
  slug: "ahmedabad" | "mehsana";
  name: string;
  address: string;
  city: string;
  coordinates: {
    lat: number | null;
    lng: number | null;
    todoNote?: string;
  };
  phone: string | null;
  phoneTodo: string;
  defaultHours: Record<
    "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun",
    { open: string; close: string; closed: boolean }
  >;
  hoursTodo: string;
}

export const STUDIO_TIMEZONE = "Asia/Kolkata" as const;

export const STUDIO_BRAND = {
  name: "Black Drop Tattoo Art",
  currentSite: "https://blackdroptattooart.com",
  instagramHandle: "@blackdroptattooart",
  instagramUrl: "https://www.instagram.com/blackdroptattooart/",
  email: "blackdroptattooart@gmail.com",
  phones: ["93130 22010", "88662 74149"] as const,
  sharedPhoneLabel: "93130 22010 / 88662 74149",
  googleRating: {
    score: 4.9,
    reviewCount: 542,
    listing: "Ahmedabad listing",
    asOfDate: "17 December 2026",
  },
  // Sampled directly from supplied /public/assets/logo-drop.jpg
  brandYellowHex: "#FEC049",
  assets: {
    logoDropPath: "/assets/logo-drop.jpg",
    logoWordmarkPath: "/assets/logo-wordmark.png",
    akashPortraitPath: "/assets/artists/akash-priydarshi.jpg",
    mehulPortraitPath: "/assets/artists/mehul-chauhan.jpg",
  },
} as const;

export const STUDIOS_CONFIG: StudioConfigEntry[] = [
  {
    slug: "ahmedabad",
    name: "Black Drop Tattoo Art — Ahmedabad",
    address:
      "D-157, First Floor, Sneh Plaza, IOC Road, Chandkheda, Ahmedabad, Gujarat 382424",
    city: "Ahmedabad",
    coordinates: {
      lat: 23.1120805,
      lng: 72.5724599,
    },
    phone: "93130 22010 / 88662 74149",
    phoneTodo: "Confirmed: both studio phone numbers apply to both locations.",
    // TODO: Confirm actual studio hours; published sources disagree (admin-editable in CRM)
    defaultHours: {
      mon: { open: "11:00", close: "20:00", closed: false },
      tue: { open: "11:00", close: "20:00", closed: false },
      wed: { open: "11:00", close: "20:00", closed: false },
      thu: { open: "11:00", close: "20:00", closed: false },
      fri: { open: "11:00", close: "20:00", closed: false },
      sat: { open: "11:00", close: "20:00", closed: false },
      sun: { open: "11:00", close: "20:00", closed: false },
    },
    hoursTodo:
      "TODO: Published sources disagree on opening/closing hours. Confirm exact Ahmedabad hours (editable by admin).",
  },
  {
    slug: "mehsana",
    name: "Black Drop Tattoo Art — Mehsana",
    address:
      "Wide Angle Multiplex, opposite Infinium Toyota, Mehsana, Gujarat 384002",
    city: "Mehsana",
    coordinates: {
      lat: null, // TODO: Add verified coordinates for Wide Angle Multiplex, Mehsana
      lng: null,
      todoNote:
        "TODO: Confirm exact GPS coordinates for Wide Angle Multiplex, opposite Infinium Toyota, Mehsana.",
    },
    phone: "93130 22010 / 88662 74149",
    phoneTodo: "Confirmed: both studio phone numbers apply to both locations.",
    // TODO: Confirm actual studio hours; published sources disagree (admin-editable in CRM)
    defaultHours: {
      mon: { open: "11:00", close: "20:00", closed: false },
      tue: { open: "11:00", close: "20:00", closed: false },
      wed: { open: "11:00", close: "20:00", closed: false },
      thu: { open: "11:00", close: "20:00", closed: false },
      fri: { open: "11:00", close: "20:00", closed: false },
      sat: { open: "11:00", close: "20:00", closed: false },
      sun: { open: "11:00", close: "20:00", closed: false },
    },
    hoursTodo:
      "TODO: Published sources disagree on opening/closing hours. Confirm exact Mehsana hours (editable by admin).",
  },
];

export const PUBLIC_ARTISTS_CONFIG = [
  {
    slug: "akash-priydarshi",
    displayName: "Akash Priydarshi",
    roleTitle: "Owner & Head Artist",
    specialties: ["Cover-up", "Line art", "Portrait", "Script", "Tribal"],
    portraitPath: "/assets/artists/akash-priydarshi.jpg",
  },
  {
    slug: "mehul-chauhan",
    displayName: "Mehul Chauhan",
    roleTitle: "Tattoo Artist",
    specialties: ["Cover-up", "Line art", "Portrait"],
    portraitPath: "/assets/artists/mehul-chauhan.jpg",
  },
] as const;

export const SERVICES_CONFIG = [
  { slug: "fine-line", name: "Fine Line", defaultDurationMinutes: 90 },
  { slug: "realism", name: "Realism", defaultDurationMinutes: 180 },
  { slug: "portraits", name: "Portraits", defaultDurationMinutes: 180 },
  { slug: "neo-traditional", name: "Neo-Traditional", defaultDurationMinutes: 150 },
  { slug: "blackwork", name: "Blackwork", defaultDurationMinutes: 120 },
  { slug: "script", name: "Script", defaultDurationMinutes: 60 },
  { slug: "cover-ups", name: "Cover-Ups", defaultDurationMinutes: 180 },
  { slug: "body-piercing", name: "Body Piercing", defaultDurationMinutes: 30 },
] as const;

// Confirmed studio hygiene & service standards
export const STUDIO_CLAIMS_TO_CONFIRM = {
  todoNote: "Confirmed by studio.",
  claims: [
    {
      id: "single-use-needles",
      label: "Single-use needles",
      confirmed: true,
    },
    {
      id: "medical-grade-hygiene",
      label: "Medical-grade hygiene",
      confirmed: true,
    },
    {
      id: "vegan-inks",
      label: "Vegan inks",
      confirmed: true,
    },
    {
      id: "free-touchup-60-days",
      label: "Free touch-up within 60 days",
      confirmed: true,
    },
  ],
} as const;

// Exact Google review excerpts permitted by studio brief
export const GOOGLE_REVIEW_EXCERPTS = [
  "The tattoo turned out even better than I imagined",
  "Mehul was professional, creative, and very friendly throughout the process",
  "The artist was patient, explained every step",
] as const;

export const GALLERY_WORKS_CONFIG = [
  {
    id: "gallery-piece-01",
    caption: "Tribal & Geometric Full Sleeve — Akash Priydarshi",
    artistSlug: "akash-priydarshi" as const,
    serviceSlug: "blackwork" as const,
    imageUrl: "/assets/gallery/piece-01.jpg",
    stencilUrl: "/assets/gallery/piece-01-stencil.png",
  },
  {
    id: "gallery-piece-02",
    caption: "Devotional Hanuman & Shiva Forearm Realism",
    artistSlug: null, // TODO: confirm artist (Akash vs Mehul)
    serviceSlug: "realism" as const,
    imageUrl: "/assets/gallery/piece-02.jpg",
    stencilUrl: "/assets/gallery/piece-02-stencil.png",
  },
  {
    id: "gallery-piece-03",
    caption: "Compass, Rope & Tall Ship Forearm Piece",
    artistSlug: null, // TODO: confirm artist (Akash vs Mehul)
    serviceSlug: "realism" as const,
    imageUrl: "/assets/gallery/piece-03.jpg",
    stencilUrl: "/assets/gallery/piece-03-stencil.png",
  },
  {
    id: "gallery-piece-04",
    caption: "Floral Surrealist Portrait",
    artistSlug: null, // TODO: confirm artist (Akash vs Mehul)
    serviceSlug: "fine-line" as const,
    imageUrl: "/assets/gallery/piece-04.jpg",
    stencilUrl: "/assets/gallery/piece-04-stencil.png",
  },
  {
    id: "gallery-piece-05",
    caption: "Trishul, Rudraksha, Nandi & Sanskrit Mantra Script",
    artistSlug: null, // TODO: confirm artist (Akash vs Mehul)
    serviceSlug: "script" as const,
    imageUrl: "/assets/gallery/piece-05.jpg",
    stencilUrl: "/assets/gallery/piece-05-stencil.png",
  },
  {
    id: "gallery-piece-06",
    caption: "Centipede & Red Spider Lily",
    artistSlug: null, // TODO: confirm artist (Akash vs Mehul)
    serviceSlug: "neo-traditional" as const,
    imageUrl: "/assets/gallery/piece-06.jpg",
    stencilUrl: "/assets/gallery/piece-06-stencil.png",
  },
  {
    id: "gallery-piece-07",
    caption: "Lion, Classical Columns & Warrior Realism",
    artistSlug: null, // TODO: confirm artist (Akash vs Mehul)
    serviceSlug: "realism" as const,
    imageUrl: "/assets/gallery/piece-07.jpg",
    stencilUrl: "/assets/gallery/piece-07-stencil.png",
  },
  {
    id: "gallery-piece-08",
    caption: "Lion, Lioness & Cub Family Portrait",
    artistSlug: null, // TODO: confirm artist (Akash vs Mehul)
    serviceSlug: "portraits" as const,
    imageUrl: "/assets/gallery/piece-08.jpg",
    stencilUrl: "/assets/gallery/piece-08-stencil.png",
  },
  {
    id: "gallery-piece-09",
    caption: "Colour Kali Portrait",
    artistSlug: null, // TODO: confirm artist (Akash vs Mehul)
    serviceSlug: "neo-traditional" as const,
    imageUrl: "/assets/gallery/piece-09.jpg",
    stencilUrl: "/assets/gallery/piece-09-stencil.png",
  },
] as const;

export const TODO_CHECKLIST = [
  "Confirm opening and closing hours for Ahmedabad and Mehsana studios (published sources disagree).",
  "Verify GPS coordinates for Wide Angle Multiplex, opposite Infinium Toyota, Mehsana 384002.",
  "Configure RESEND_API_KEY (or SMTP) and future WhatsApp Business API credentials in environment variables when ready for live email/WhatsApp sending.",
] as const;
