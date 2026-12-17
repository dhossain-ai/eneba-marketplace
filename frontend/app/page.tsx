"use client";
import { useEffect, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const api = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;
export default function Home() {
 const [status,setStatus]=useState("Checking API…");
 const [product,setProduct]=useState("Loading demo product…");
 const [account,setAccount]=useState("Signed out");
 const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [message,setMessage]=useState("");
 useEffect(()=>{
  fetch(`${api}/healthz`).then(r=>{if(!r.ok)throw Error();setStatus("API available")}).catch(()=>setStatus("API unavailable"));
  fetch(`${api}/api/v1/foundation/product`).then(r=>{if(!r.ok)throw Error();return r.json()}).then(j=>setProduct(`${j.data.title} — €${(j.data.from_price_cents/100).toFixed(2)}`)).catch(()=>setProduct("Database product unavailable"));
  if(supabase){supabase.auth.getSession().then(({data})=>{if(data.session) void loadMe(data.session.access_token)});const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>{if(session)void loadMe(session.access_token);else setAccount("Signed out")});return()=>listener.subscription.unsubscribe()}
 },[]);
 async function loadMe(token:string){try{const r=await fetch(`${api}/api/v1/me`,{headers:{Authorization:`Bearer ${token}`}});if(!r.ok)throw Error();const j=await r.json();setAccount(`Signed in as ${j.data.role}`)}catch{setAccount("Authenticated API unavailable")}}
 async function act(mode:"signUp"|"signIn"){if(!supabase){setMessage("Configure Supabase environment first");return}const result=mode==="signUp"?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password});setMessage(result.error?.message??(mode==="signUp"?"Registration submitted; check email if confirmation is enabled":"Signed in"))}
 return <main className="mx-auto max-w-xl p-8"><h1 className="text-3xl font-bold">KeyDistrict</h1><p>Technical foundation</p><p role="status">{status}</p><p>{product}</p><section className="mt-8 space-y-3"><h2 className="text-xl">Account</h2><p>{account}</p><label className="block">Email<input className="block border p-2" type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="block">Password<input className="block border p-2" type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="mr-3 border p-2" onClick={()=>void act("signUp")}>Register</button><button className="mr-3 border p-2" onClick={()=>void act("signIn")}>Sign in</button><button className="border p-2" onClick={()=>void supabase?.auth.signOut()}>Sign out</button><p role="status">{message}</p></section></main>;
}
