import { supabase } from './supabase';
import type { Session, SessionWithCategories, SearchResult } from './types';

export async function getSessions(): Promise<Session[]> {
  const { data, error } = await supabase
    .from('sessions')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function getSession(id: string): Promise<SessionWithCategories> {
  const { data, error } = await supabase
    .from('sessions')
    .select('*, categories(*, bookmarks(*))')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSession(id: string): Promise<void> {
  const { error } = await supabase.from('sessions').delete().eq('id', id);
  if (error) throw error;
}

export async function renameSession(id: string, name: string): Promise<void> {
  const { error } = await supabase.from('sessions').update({ name }).eq('id', id);
  if (error) throw error;
}

export async function getRecentBookmarks(): Promise<SearchResult[]> {
  const { data, error } = await supabase
    .from('bookmarks')
    .select('id, url, title, favicon, created_at, categories!inner(id, name, sessions!inner(id, name, created_at))')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data as unknown as SearchResult[];
}

export async function searchBookmarks(query: string): Promise<SearchResult[]> {
  const { data, error } = await supabase
    .from('bookmarks')
    .select('id, url, title, favicon, created_at, categories!inner(id, name, sessions!inner(id, name, created_at))')
    .or(`title.ilike.%${query}%,url.ilike.%${query}%`)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data as unknown as SearchResult[];
}
