export type Item={slug:string;offerId:string;quantity:number;seenPriceCents?:number};
export function parseCart(raw:string|null):Item[]{try{const x:unknown=JSON.parse(raw??"[]");return Array.isArray(x)?x.filter((i):i is Item=>i!==null&&typeof i==="object"&&typeof i.slug==="string"&&typeof i.offerId==="string"&&Number.isInteger(i.quantity)&&i.quantity>0&&i.quantity<=99):[]}catch{return []}}
export function addItem(items:Item[],slug:string,offerId:string,seenPriceCents?:number):Item[]{const found=items.some(i=>i.offerId===offerId);return found?items.map(i=>i.offerId===offerId?{...i,quantity:Math.min(99,i.quantity+1)}:i):[...items,{slug,offerId,quantity:1,...(seenPriceCents===undefined?{}:{seenPriceCents})}]}
export function cartCount(items:Item[]):number{return items.reduce((n,i)=>n+i.quantity,0)}
export function subtotal(items:{item:Item;offer:{price_cents:number;available_quantity:number}|null}[]):number{return items.reduce((n,r)=>n+(r.offer&&r.offer.available_quantity>=r.item.quantity?r.offer.price_cents*r.item.quantity:0),0)}

// A resolution belongs to the exact guest snapshot that initiated its requests.
export function guestResolutionReady(loading: boolean, guest: Item[], resolvedItems?: Item[]): boolean {
  return !loading && (guest.length === 0 || guest === resolvedItems);
}
