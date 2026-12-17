"use client";
import { useEffect, useState } from "react";
export default function Home() {
 const [status, setStatus] = useState("Checking backend…");
 useEffect(() => { fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080"}/healthz`).then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(() => setStatus("Backend is available.")).catch(() => setStatus("Backend is unavailable. Start the Go API and try again.")); }, []);
 return <main><h1>KeyDistrict</h1><p>Gaming keys and deals.</p><p role="status">{status}</p></main>;
}
