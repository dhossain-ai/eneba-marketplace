export type HomeSection = "banners" | "best-sellers" | "deals";

// Only these public discovery endpoints are cached. Never forward browser cookies or tokens.
export async function homeSection<T>(section: HomeSection): Promise<{ data: T[]; error: boolean }> {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/api/v1/home/${section}`, {
      credentials: "omit",
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(70_000),
    });
    if (!response.ok) throw new Error("Homepage unavailable");
    const body = await response.json();
    if (!Array.isArray(body.data)) throw new Error("Invalid homepage response");
    return { data: body.data as T[], error: false };
  } catch {
    return { data: [], error: true };
  }
}
