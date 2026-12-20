import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY
) as string | undefined;

export const supabase = url && publishableKey ? createClient(url, publishableKey) : null;

export function requireSupabase() {
  if (!supabase) {
    throw new Error('Connect Supabase by setting VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
  }
  return supabase;
}

async function unwrap<T>(request: PromiseLike<{ data: T; error: any }>) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

export const auth = {
  async getUser() {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getUser();
    if (error) return null;
    return data.user;
  },
  async signInWithEmail(email: string) {
    return unwrap(supabase!.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + '/?admin=1' } }));
  },
  async signOut() {
    return unwrap(supabase!.auth.signOut());
  },
};

export const api = {
  async get(path: string) {
    const client = requireSupabase();
    if (path === '/api/storefront') {
      const [products, categories, collections, brands] = await Promise.all([
        unwrap(client.from('products').select('*').eq('published', true).neq('status', 'archived').order('createdAt', { ascending: false })),
        unwrap(client.from('categories').select('*').eq('active', true).order('name')),
        unwrap(client.from('collections').select('*').eq('active', true).order('name')),
        unwrap(client.from('brands').select('*').eq('active', true).order('name')),
      ]);
      return { data: { products: products.map((product: any) => ({
        ...product,
        imageUrl: product.imagePath
          ? client.storage.from('catalog').getPublicUrl(product.imagePath).data.publicUrl
          : product.imageUrl || '',
      })), categories, collections, brands } };
    }
    if (path === '/api/admin/data') {
      const tables = ['products', 'categories', 'collections', 'brands', 'enquiries', 'appointments', 'orders'];
      const values = await Promise.all(tables.map(table => unwrap(client.from(table).select('*').order('createdAt', { ascending: false }))));
      return { data: Object.fromEntries(tables.map((table, i) => [table, values[i]])) };
    }
    throw new Error('Unknown data request.');
  },
  async post(path: string, body: any) {
    const client = requireSupabase();
    if (path === '/api/enquiries' || path === '/api/appointments') {
      const table = path.endsWith('enquiries') ? 'enquiries' : 'appointments';
      const { name, email, phone, message, type, preferredDate, eventDate, preferredTime } = body;
      const record = table === 'enquiries'
        ? { name, email, phone, message, type }
        : { name, email, phone, message, type, preferredDate, eventDate, preferredTime };
      const data = await unwrap(client.from(table).insert(record).select('id').single());
      return { data };
    }
    if (path === '/api/orders') {
      const items = typeof body.items === 'string' ? JSON.parse(body.items) : body.items;
      const { name, email, phone, note } = body;
      const data = await unwrap(client.from('orders').insert({ name, email, phone, note, items }).select('id').single());
      return { data };
    }
    if (path === '/api/admin/media') {
      const file = body.file as File;
      const path = `catalog/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
      await unwrap(client.storage.from('catalog').upload(path, file, { contentType: file.type, upsert: false }));
      const { data } = client.storage.from('catalog').getPublicUrl(path);
      return { data: { path, url: data.publicUrl } };
    }
    const catalog = path.match(/^\/api\/admin\/catalog\/(products|categories|collections|brands)$/);
    if (catalog) return { data: await unwrap(client.from(catalog[1]).insert(body).select('id').single()) };
    throw new Error('Unknown data request.');
  },
  async put(path: string, body: any) {
    const client = requireSupabase();
    const catalog = path.match(/^\/api\/admin\/catalog\/(products|categories|collections|brands)\/([^/]+)$/);
    const order = path.match(/^\/api\/admin\/orders\/([^/]+)\/status$/);
    if (catalog) return { data: await unwrap(client.from(catalog[1]).update(body).eq('id', catalog[2]).select('id').single()) };
    if (order) return { data: await unwrap(client.from('orders').update({ status: body.status }).eq('id', order[1]).select('id').single()) };
    throw new Error('Unknown update request.');
  },
  async delete(path: string) {
    const client = requireSupabase();
    const match = path.match(/^\/api\/admin\/catalog\/(products|categories|collections|brands)\/([^/]+)$/);
    if (!match) throw new Error('Unknown delete request.');
    await unwrap(client.from(match[1]).delete().eq('id', match[2]));
  },
};
