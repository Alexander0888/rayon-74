import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { summarizeProduct } from './productData.js';
import { hasOfflineHud, offlineProductHud, productHudRpc, readProductHud } from './readProductHud.js';

const empty = new Map();
const maxConcurrent = 4;

function summarize(snapshot, product) {
  const end = snapshot?.periodEnd;
  const data = end && summarizeProduct(snapshot, 30, product);
  return { name: snapshot?.name, end, percentage: data?.percentage ?? null, estimated: data?.percentageEstimated };
}

export function useLossOverview(viewer, ready, active, account, thresholds) {
  const rpc = productHudRpc(account), offline = hasOfflineHud(account);
  const scope = useMemo(() => ({ rpc, offline }), [rpc, offline, account?.workspaceKey]);
  const [request, setRequest] = useState(null);
  const [response, setResponse] = useState(null);

  useEffect(() => {
    if (!ready || !active || !(scope.rpc || scope.offline)) return;
    const products = viewer.current?.hudProducts?.();
    if (products?.length) setRequest((current) => current?.scope === scope ? current : { scope, products });
  }, [active, ready, scope, viewer]);

  useEffect(() => {
    if (request?.scope !== scope) {
      setResponse(null);
      return;
    }
    const { products } = request;
    if (scope.offline) {
      setResponse({ scope, summaries: new Map(products.map((product) => [product, summarize(offlineProductHud(product), product)])) });
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const queue = products.values();
    async function load() {
      for (const product of queue) {
        if (signal.aborted) return;
        let summary;
        try {
          summary = summarize(await readProductHud(scope.rpc, product, null, signal), product);
        } catch {
          summary = summarize(null, product);
        }
        if (signal.aborted) return;
        setResponse((current) => ({
          scope,
          summaries: new Map(current?.scope === scope ? current.summaries : []).set(product, summary),
        }));
      }
    }
    for (let index = 0; index < Math.min(maxConcurrent, products.length); index++) void load();
    return () => controller.abort();
  }, [request, scope]);

  const summaries = response?.scope === scope ? response.summaries : empty;
  const loading = Boolean(rpc || account?.accessPending);
  useLayoutEffect(() => {
    if (ready) viewer.current?.setHudLosses?.({ summaries, loading, thresholds });
  }, [ready, viewer, summaries, loading, thresholds]);
}
