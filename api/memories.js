import { getServiceClient, getAuthedUserId } from '../lib/supabaseAdmin.js';
import handleContactMemory from '../lib/contactMemoryApi.js';
import {
  normalizeMemoryRow,
  containsSensitiveSecret,
  sanitizeMemoryContent,
  consolidateAndStoreMemories,
  safeUpdateMemoryRow,
  loadEmotionalState,
  inferMemoryType,
} from '../lib/memoryManager.js';

export default async function handler(req, res) {
  // Imported WhatsApp history and reviewed per-contact memories (Phase 3).
  // Anything thrown here used to escape as an empty-bodied 500; answer with a
  // JSON error instead, and log the cause.
  if (req.query?.scope === 'contact') {
    try {
      return await handleContactMemory(req, res, { supabase: getServiceClient() });
    } catch (err) {
      console.error('contact memory handler crashed:', req.query?.action, err?.message);
      if (res.headersSent) return undefined;
      return res.status(500).json({ error: 'Something went wrong. Try again.' });
    }
  }
  const supabase = getServiceClient();
  const userId = await getAuthedUserId(req, supabase);
  if (!userId) return res.status(401).json({ error: 'Not signed in' });

  if (req.method === 'GET') {
    const typeFilter = req.query?.type ? String(req.query.type).toLowerCase() : null;
    const { data, error } = await supabase
      .from('memories')
      .select('*, contacts(name)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) return res.status(500).json({ error: error.message });

    let memories = (data || [])
      .map((m) => {
        const norm = normalizeMemoryRow(m);
        if (!norm) return null;
        return {
          id: norm.id,
          content: norm.content,
          memory_type: norm.memory_type,
          subject_key: norm.subject_key,
          importance: norm.importance,
          contact_id: norm.contact_id,
          contactName: m.contacts?.name || null,
          status: norm.status || 'confirmed',
          source_call_id: norm.source_call_id,
          // Provenance for the Memories screen, from existing columns only.
          provenance: norm.source_call_id
            ? (m.contacts?.name ? `From a call with ${m.contacts.name}` : 'From a call')
            : (m.contacts?.name ? `About ${m.contacts.name} — told in chat` : 'Told in chat'),
          created_at: norm.created_at,
          updated_at: norm.updated_at,
        };
      })
      .filter(Boolean);

    if (typeFilter) {
      memories = memories.filter((m) => m.memory_type === typeFilter);
    }

    const emotionState = (await loadEmotionalState({ supabase, userId })) || {};
    // Open threads: commitments/follow-ups already stored in call
    // summaries, surfaced instead of sitting unused. Tolerant of the
    // summary columns being absent.
    let openThreads = [];
    try {
      const { data: recentCalls } = await supabase.from('calls')
        .select('id,contact_id,to_number,summary_json,created_at')
        .eq('user_id', userId)
        .eq('summary_status', 'completed')
        .order('created_at', { ascending: false })
        .limit(20);
      const seen = new Set();
      for (const c of recentCalls || []) {
        const items = [...(c.summary_json?.commitments || []), ...(c.summary_json?.followups || [])];
        for (const item of items) {
          const text = String(item || '').trim();
          const key = text.toLowerCase();
          if (!text || /^none\b/i.test(text) || seen.has(key)) continue;
          seen.add(key);
          openThreads.push({ text, call_id: c.id, created_at: c.created_at });
          if (openThreads.length >= 3) break;
        }
        if (openThreads.length >= 3) break;
      }
    } catch { openThreads = []; }
    return res.status(200).json({
      memories,
      openThreads,
      emotionState: {
        primaryEmotion: emotionState.primaryEmotion,
        secondaryEmotion: emotionState.secondaryEmotion,
        intensity: emotionState.intensity,
        dimensions: emotionState.dimensions,
        mood: {
          label: `${emotionState.primaryEmotion || 'warm'}${emotionState.secondaryEmotion ? ` & ${emotionState.secondaryEmotion}` : ''}`,
        },
        updatedAt: emotionState.updatedAt,
      },
    });
  }

  if (req.method === 'POST') {
    const { content, memory_type, memoryType, contact_id } = req.body || {};
    if (!content || !String(content).trim()) {
      return res.status(400).json({ error: 'Memory content is required.' });
    }
    if (containsSensitiveSecret(content)) {
      return res.status(400).json({
        error: 'For your security, passwords, API keys, and sensitive credentials cannot be saved as memories.',
      });
    }
    const clean = sanitizeMemoryContent(content);
    if (!clean) {
      return res.status(400).json({ error: 'Memory is too short or invalid.' });
    }
    if (contact_id) {
      const { data: owned } = await supabase.from('contacts').select('id').eq('id', contact_id).eq('user_id', userId).maybeSingle();
      if (!owned) return res.status(404).json({ error: 'Contact not found' });
    }
    const result = await consolidateAndStoreMemories({
      supabase,
      userId,
      contactId: contact_id || null,
      candidates: [
        {
          content: clean,
          memory_type: memory_type || memoryType || inferMemoryType(clean),
          contact_id: contact_id || null,
        },
      ],
    });
    return res.status(200).json({ ok: true, ...result });
  }

  if (req.method === 'PATCH' || req.method === 'PUT') {
    const { id, content, memory_type } = req.body || {};
    if (!id || !content || !String(content).trim()) {
      return res.status(400).json({ error: 'id and content are required.' });
    }
    if (containsSensitiveSecret(content)) {
      return res.status(400).json({
        error: 'For your security, passwords, API keys, and sensitive credentials cannot be saved as memories.',
      });
    }
    const updated = await safeUpdateMemoryRow(supabase, id, userId, {
      content,
      memory_type,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Could not update memory.' });
    }
    const norm = normalizeMemoryRow(updated);
    return res.status(200).json({ ok: true, memory: norm });
  }

  if (req.method === 'DELETE') {
    const id = req.body?.id || req.query?.id;
    const clearAll = Boolean(req.body?.clearAll || req.query?.clearAll === 'true' || req.query?.all === '1');
    if (clearAll) {
      // "Clear all memories" must mean all of them: general memories,
      // reviewed contact memories, imported-chat chunks/exports and the
      // emotional state (incl. rumination snippets) — not one table while
      // the rest survive. Each delete is scoped to this user; a missing
      // table (unapplied migration) is skipped, a real error is reported.
      // Original export files in storage go too, not just their rows.
      try {
        const { data: imports } = await supabase.from('whatsapp_imports')
          .select('storage_path, chat_text_path').eq('user_id', userId);
        const paths = (imports || []).flatMap((r) => [r.storage_path, r.chat_text_path]).filter(Boolean);
        if (paths.length) await supabase.storage.from('whatsapp-imports').remove(paths);
      } catch { /* unapplied migration / no bucket: rows below still clear */ }
      const tables = ['memories', 'contact_memories', 'whatsapp_import_chunks', 'whatsapp_imports', 'user_emotional_states'];
      const cleared = [];
      for (const table of tables) {
        const { error } = await supabase.from(table).delete().eq('user_id', userId);
        if (error) {
          if (/does not exist|not find the table|schema cache/i.test(error.message || '')) continue;
          return res.status(500).json({ error: error.message, cleared });
        }
        cleared.push(table);
      }
      return res.status(200).json({ ok: true, cleared: true, tables: cleared });
    }
    if (!id) return res.status(400).json({ error: 'id required' });
    const { error } = await supabase.from('memories').delete().eq('id', id).eq('user_id', userId);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
