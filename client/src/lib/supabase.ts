import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseKey);

export async function uploadPublicFile(bucket: string, file: File, pathPrefix = ''): Promise<{ url: string }> {
  const filePath = `${pathPrefix}${Date.now()}-${file.name}`;
  // Ensure bucket exists and is public in your Supabase project.
  const { error } = await supabase.storage.from(bucket).upload(filePath, file, { upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return { url: data.publicUrl };
}


