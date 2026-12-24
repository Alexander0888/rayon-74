import { useCallback, useRef, useState } from 'react';
import { visitPublication as copy } from '../../content/fr.js';
import { supabase } from '../../services/supabase.js';
import { sameLayout } from './layoutHistory.js';
import { defaultDecemberLayout, defaultVisitLayout, parseLayout } from './layoutStorage.js';

export function useVisitPublication(canPublish, december = false) {
  const session = useRef(null);
  const inFlight = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, setNotice] = useState(null);

  const open = useCallback(async (signal) => {
    if (!supabase) return undefined;
    if (session.current) return session.current.draft;

    // The published row belongs to the original floor plan. The December
    // scene ships with its own layout and keeps hosted edits in memory.
    if (december) {
      const saved = defaultDecemberLayout();
      session.current = { saved, draft: saved };
      return saved;
    }

    try {
      const { data, error } = await supabase.from('published_visit_layout')
        .select('layout,revision').eq('id', 1).abortSignal(signal).single();
      if (error || !Number.isSafeInteger(data?.revision)) throw new Error();
      const saved = data.layout === null ? defaultVisitLayout() : parseLayout(JSON.stringify(data.layout));
      if (!saved) throw new Error();
      if (!signal.aborted) {
        session.current = { revision: data.revision, saved, draft: saved };
        setLoadFailed(false);
      }
      return saved;
    } catch {
      if (!signal.aborted) setLoadFailed(true);
      return defaultVisitLayout();
    }
  }, [december]);

  const change = useCallback((layout) => {
    const current = session.current;
    if (!current) return;
    current.draft = layout;
    setDirty(!sameLayout(layout, current.saved));
    setNotice(null);
  }, []);

  async function save() {
    const current = session.current;
    if (december || !canPublish || !current || inFlight.current || sameLayout(current.draft, current.saved)) return false;
    const snapshot = current.draft;
    inFlight.current = true;
    setSaving(true);
    setNotice(null);
    try {
      const layout = parseLayout(JSON.stringify(snapshot));
      if (!layout) throw new Error();
      const { data, error } = await supabase.rpc('publish_visit_layout', {
        expected_revision: current.revision,
        snapshot: layout,
      }).select('revision').single();
      if (error) throw error;
      if (data?.revision !== current.revision + 1) throw new Error();
      current.revision = data.revision;
      current.saved = snapshot;
      const clean = sameLayout(current.draft, snapshot);
      setDirty(!clean);
      setNotice({ message: copy.saved });
      return clean;
    } catch (error) {
      setNotice({ message: error?.code === 'PT409' ? copy.conflict : copy.saveFailed, error: true });
      return false;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  const discard = useCallback(() => {
    const saved = session.current?.saved;
    if (saved) change(saved);
    return saved;
  }, [change]);

  return { shared: Boolean(supabase), dirty, saving, loadFailed, notice, open, change, save, discard };
}
