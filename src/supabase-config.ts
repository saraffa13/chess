function projectUrl(raw: string | undefined) {
  const value = raw?.trim();
  if (!value || !/^https?:\/\//i.test(value)) return undefined;
  try {
    const parsed = new URL(value);
    if (parsed.username || parsed.password || parsed.search || parsed.hash)
      return undefined;
    return parsed.href;
  } catch {
    return undefined;
  }
}

export const url = projectUrl(process.env.NEXT_PUBLIC_SUPABASE_PROJECT_URL);
export const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
if (!url && process.env.NEXT_PUBLIC_SUPABASE_PROJECT_URL) {
  console.warn("Invalid NEXT_PUBLIC_SUPABASE_PROJECT_URL. Cloud storage is disabled.");
}
