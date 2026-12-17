import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Set Private Password",
  description:
    "Replace your temporary studio password before accessing your Black Drop Tattoo Art portal.",
};

export default function ChangePasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
