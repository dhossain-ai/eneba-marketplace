import type { SVGProps } from "react";
type Name = "search" | "cart" | "account";
export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: Name }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    {name === "search" && <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/></>}
    {name === "cart" && <><path d="M2 3h3l2.5 12h12l2-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>}
    {name === "account" && <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>}
  </svg>;
}
