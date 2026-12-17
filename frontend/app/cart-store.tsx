"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {addItem,cartCount,parseCart,type Item} from "./cart-logic";
export type {Item} from "./cart-logic";
const key="keydistrict-cart-v1";
export function readCart():Item[]{return parseCart(localStorage.getItem(key))}
export function saveCart(items:Item[]){localStorage.setItem(key,JSON.stringify(items));window.dispatchEvent(new Event("cart-change"))}
export function addCart(slug:string,offerId:string){saveCart(addItem(readCart(),slug,offerId))}
export function CartLink(){const [count,setCount]=useState(0);useEffect(()=>{const update=()=>setCount(cartCount(readCart()));update();window.addEventListener("cart-change",update);window.addEventListener("storage",update);return()=>{window.removeEventListener("cart-change",update);window.removeEventListener("storage",update)}},[]);return <Link href="/cart" aria-label={`Cart, ${count} items`}>♧ <span>Cart</span> <span className="cart-count">{count}</span></Link>}
export const api=process.env.NEXT_PUBLIC_API_BASE_URL??"http://localhost:8080";
export type Offer={id:string;seller:{id:string;name:string;rating_demo:number|null};price_cents:number;available_quantity:number;currency:string};

