import {Suspense} from "react";
import Catalog from "./catalog";
export default function ProductsPage(){return <Suspense fallback={<p role="status">Loading catalog…</p>}><Catalog/></Suspense>}
