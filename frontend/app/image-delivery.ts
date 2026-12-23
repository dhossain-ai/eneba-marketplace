// Delivery-only changes. Stored originals and administrator previews remain untouched.
function cloudinarySource(src: string) {
  try {
    const url = new URL(src);
    if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || url.port || url.username || url.password || url.search || url.hash) return null;
    const match = url.pathname.match(/^\/([a-zA-Z0-9_-]+)\/image\/upload\/(?:fl_original\/)?((?:v\d+\/)?keydistrict\/(?:covers|banners)\/[a-zA-Z0-9_./%-]+)$/);
    if (!match || match[2].split("/").some(part => part === "." || part === "..")) return null;
    return { cloud: match[1], asset: match[2] };
  } catch { return null; }
}

export function isCloudinaryImage(src: string) {
  return cloudinarySource(src) !== null;
}

export function cloudinaryImageUrl(src: string, width: number) {
  const source = cloudinarySource(src);
  if (!source) return src;
  const boundedWidth = Math.max(160, Math.min(1920, Math.round(width) || 640));
  return `https://res.cloudinary.com/${source.cloud}/image/upload/f_auto,q_auto,c_limit,w_${boundedWidth}/${source.asset}`;
}

export function cloudinaryLoader({ src, width }: { src: string; width: number }) {
  return cloudinaryImageUrl(src, width);
}
