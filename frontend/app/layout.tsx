import type { Metadata } from "next";
import "@fontsource-variable/montserrat";
import "./globals.css";
import { StorefrontHeader } from "./storefront-header";
import {CartProvider} from "./cart-store";
export const metadata: Metadata = { title: "KeyDistrict", description: "Gaming keys and deals" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body><CartProvider><StorefrontHeader />{children}</CartProvider></body></html>; }
