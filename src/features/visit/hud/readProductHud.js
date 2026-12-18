import { supabase } from '../../../services/supabase.js';

export function productHudRpc(account) {
  if (!supabase) return null;
  if (account?.isDemo) return 'get_demo_product_hud';
  return account?.canReadProductHud ? 'get_cart_product_hud' : null;
}

export const hasOfflineHud = (account) => account?.isDemo && !supabase;
export const offlineProductHud = (product) => __RAYON_HUD_PREVIEW__?.[product];

export async function readProductHud(rpc, product, end, signal) {
  const { data, error } = await supabase.rpc(rpc, {
    p_product: String(product), p_end_date: end,
  }).abortSignal(signal);
  if (error || !data) throw new Error('Product HUD data unavailable');
  return data;
}
