import React from "react";
import { getPublicCatalog } from "@/lib/data/public-catalog";
import { HomeExperience } from "@/components/public/HomeExperience";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const catalog = await getPublicCatalog();

  return (
    <HomeExperience
      studios={catalog.studios}
      artists={catalog.artists}
      services={catalog.services}
      gallery={catalog.gallery}
      logoExists={catalog.logoExists}
    />
  );
}
