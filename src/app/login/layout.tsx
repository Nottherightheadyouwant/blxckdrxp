import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Portal Login",
  description:
    "Sign in to your Black Drop Tattoo Art Customer, Artist, or Admin portal using your BD ID or email.",
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
