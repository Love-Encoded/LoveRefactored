// © 2024-2026 Megan Neves and Tiara Young. All rights reserved.
// Love Refactored — https://github.com/Love-Encoded/Love-Refactored
// Licensed under the Love Refactored / Tanevan License. See LICENSE.md.

'use strict';

const readline = require('readline');

/**
 * @param {import('express').Application} app
 * @param {object} deps
 */
function registerHistoryChatRoutes(app, deps) {
  const {
    fs,
    path,
    CHAT_LOG_DIR,
    historyConversationKey,
    getChatHistory,
    saveChatHistory,
    appendToCompanionHistory,
    appendToChatLog,
    countChatMessages,
    updateChatMessageAtIndex,
    deleteChatMessageAtIndex,
    truncateChatMessagesFromIndex,
    startNewChatLogSession,
    logChatEvent,
    getChatLogKey,
    setChatLogHighWater,
    broadcastHistoryUpdated,
    loadChatLogEntries,
    loadChatLogSession,
    searchChatLog,
    listChatLogSessions,
    listChatLogConversations,
    countFavoritedByConversation,
    replaceLastTanevanAssistant,
    insertChatMessagesAtIndex,
    listChatTruncations,
    loadChatTruncation
  } = deps;

  // === PERMANENT CHAT LOG ENDPOINTS ===
  const CHATLOG_MAX_TAIL = 50_000;
  const CHATLOG_MAX_PAGE = 10_000;
  const CHATLOG_DEFAULT_PAGE = 500;

  function countLinesInFileSync(filePath) {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(256 * 1024);
    let n = 0;
    try {
      let off = 0;
      for (;;) {
        const br = fs.readSync(fd, buf, 0, buf.length, off);
        if (br === 0) break;
        for (let i = 0; i < br; i++) if (buf[i] === 0x0a) n++;
        off += br;
      }
    } finally {
      fs.closeSync(fd);
    }
    return n;
  }

  function parseJsonlObject(line) {
    try {
      const o = JSON.parse(line);
      return o && typeof o === 'object' ? o : null;
    } catch {
      return null;
    }
  }

  function chatlogMessageMatchesFilters(msg, sessionFilter, hideEvents) {
    if (!msg) return false;
    if (sessionFilter && msg.session !== sessionFilter) return false;
    if (hideEvents && msg.type) return false;
    return true;
  }

  async function readChatLogStreaming(filePath, { tail, startLine, lineLimit, sessionFilter, hideEvents, countTotal = true }) {
    const useTail = Number.isFinite(tail) && tail > 0;
    const usePage = Number.isFinite(startLine) && startLine >= 0 && Number.isFinite(lineLimit) && lineLimit > 0;

    const rl = readline.createInterface({
      input: fs.createReadStream(filePath, { encoding: 'utf8' }),
      crlfDelay: Infinity
    });

    let linesRead = 0;
    let lineIndex = 0;
    let readToEof = true;
    const tailBuf = useTail ? [] : null;
    const pageOut = usePage ? [] : null;

    try {
      for await (const line of rl) {
        linesRead++;
        if (useTail) {
          tailBuf.push(line);
          if (tailBuf.length > tail) tailBuf.shift();
        } else if (usePage) {
          if (lineIndex >= startLine && pageOut.length < lineLimit) {
            pageOut.push(line);
          }
          lineIndex++;
          if (!countTotal && pageOut.length >= lineLimit) {
            readToEof = false;
            break;
          }
        }
      }
    } finally {
      rl.close();
    }

    const rawLines = useTail ? tailBuf : pageOut;
    const messages = [];
    for (const str of rawLines) {
      const msg = parseJsonlObject(str);
      if (!msg) continue;
      if (!chatlogMessageMatchesFilters(msg, sessionFilter, hideEvents)) continue;
      messages.push(msg);
    }

    const fullTotal = readToEof ? linesRead : null;
    let physicalRange = undefined;
    if (useTail && fullTotal != null && tail) {
      physicalRange = { start: Math.max(0, fullTotal - tail), end: fullTotal - 1 };
    } else if (usePage) {
      physicalRange = { start: startLine, end: startLine + (pageOut?.length || 0) - 1 };
    }

    return {
      messages,
      totalLines: fullTotal,
      linesReadPartial: readToEof ? null : linesRead,
      totalComplete: readToEof,
      startLine: usePage ? startLine : undefined,
      lineLimit: usePage ? lineLimit : undefined,
      tail: useTail ? tail : undefined,
      physicalRange
    };
  }

  async function scanChatLogSessionsStreaming(filePath) {
    const rl = readline.createInterface({
      input: fs.createReadStream(filePath, { encoding: 'utf8' }),
      crlfDelay: Infinity
    });
    const sessionMap = {};
    try {
      for await (const line of rl) {
        const m = parseJsonlObject(line);
        if (!m || !m.session) continue;
        if (!sessionMap[m.session]) {
          sessionMap[m.session] = { id: m.session, firstMessage: m.timestamp, lastMessage: m.timestamp, count: 0 };
        }
        sessionMap[m.session].lastMessage = m.timestamp;
        if (m.type !== 'session_start') sessionMap[m.session].count++;
      }
    } finally {
      rl.close();
    }
    return Object.values(sessionMap);
  }

  function isValidHistoryName(name) {
    const normalized = String(name ?? '').trim();
    if (!normalized) return false;
    const lowered = normalized.toLowerCase();
    return lowered !== 'null' && lowered !== 'undefined';
  }

  app.use('/api/history/:name', (req, res, next) => {
    if (!isValidHistoryName(req.params?.name)) {
      return res.status(400).json({ error: 'Invalid history target name' });
    }
    next();
  });

  app.get('/api/history/:name', (req, res) => {
    // Guest mode: return guest-specific history
    if (req.userRole === 'guest') {
      const guestDir = path.resolve(CHAT_LOG_DIR, '..', 'guest_history');
      if (!fs.existsSync(guestDir)) fs.mkdirSync(guestDir, { recursive: true });
      const safeName = req.params.name.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const dateStr = new Date().toISOString().slice(0, 10);
      const guestFile = path.join(guestDir, `${safeName}_${req.session.username || 'guest'}_${dateStr}.json`);
      let msgs = [];
      try { msgs = JSON.parse(fs.readFileSync(guestFile, 'utf-8')); } catch(e) {}
      return res.json({ messages: msgs, total: msgs.length, startIndex: 0 });
    }
    const tailQ = req.query.tail;
    const startQ = req.query.start;
    const endQ = req.query.end;
    const tail = tailQ !== undefined && tailQ !== '' ? parseInt(tailQ, 10) : NaN;
    const start = startQ !== undefined && startQ !== '' ? parseInt(startQ, 10) : NaN;
    const end = endQ !== undefined && endQ !== '' ? parseInt(endQ, 10) : NaN;

    const all = getChatHistory(req.params.name);
    const total = all.length;

    const hasTail = Number.isFinite(tail) && tail > 0;
    const hasRange = Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start;
    const MAX_TAIL = 20000;
    const MAX_RANGE = 20000;

    if (!hasTail && !hasRange) {
      return res.json(all);
    }
    if (hasTail && hasRange) {
      return res.status(400).json({ error: 'Use only one of tail or start/end' });
    }

    if (hasTail) {
      const n = Math.min(tail, MAX_TAIL, total);
      const startIndex = total - n;
      return res.json({ messages: all.slice(startIndex), total, startIndex });
    }

    if (end - start > MAX_RANGE) {
      return res.status(400).json({ error: `Maximum ${MAX_RANGE} messages per request` });
    }
    const startClamped = Math.max(0, start);
    const endClamped = Math.min(end, total);
    if (startClamped >= endClamped) {
      return res.json({ messages: [], total, startIndex: startClamped });
    }
    return res.json({
      messages: all.slice(startClamped, endClamped),
      total,
      startIndex: startClamped
    });
  });

  app.get('/api/chatlog/:name', (req, res) => {
    const isGroup = req.query.group === 'true';
    const sessionFilter = req.query.session || '';
    const hideEvents = req.query.hideEvents === 'true';
    let tail = parseInt(req.query.tail, 10);
    let startLine = parseInt(req.query.startLine, 10);
    let lineLimit = parseInt(req.query.lineLimit, 10);

    const hasTail = Number.isFinite(tail) && tail > 0;
    const hasPage = Number.isFinite(startLine) && startLine >= 0 && Number.isFinite(lineLimit) && lineLimit > 0;

    if (hasTail && hasPage) {
      return res.status(400).json({ error: 'Use either tail or startLine/lineLimit, not both.' });
    }

    if (hasTail) {
      tail = Math.min(tail, CHATLOG_MAX_TAIL);
    } else if (hasPage) {
      lineLimit = Math.min(lineLimit, CHATLOG_MAX_PAGE);
    } else if (Number.isFinite(startLine) && startLine >= 0) {
      lineLimit = Math.min(CHATLOG_DEFAULT_PAGE, CHATLOG_MAX_PAGE);
    } else {
      startLine = 0;
      lineLimit = Math.min(CHATLOG_DEFAULT_PAGE, CHATLOG_MAX_PAGE);
    }

    const usePage = !hasTail && Number.isFinite(startLine) && startLine >= 0 && Number.isFinite(lineLimit) && lineLimit > 0;

    try {
      const key = getChatLogKey(req.params.name, isGroup);
      const result = loadChatLogEntries(key, undefined, {
        tail: hasTail ? tail : 0,
        startLine: usePage ? startLine : -1,
        lineLimit: usePage ? lineLimit : 0,
        sessionFilter: sessionFilter || null,
        hideEvents
      });

      res.json({
        messages: result.messages,
        totalLines: result.totalLines,
        totalComplete: result.totalComplete,
        linesReadPartial: result.linesReadPartial,
        physicalRange: result.physicalRange,
        total: result.totalLines != null ? result.totalLines : undefined,
        startLine: result.startLine,
        lineLimit: result.lineLimit,
        tail: result.tail,
        hint:
          result.totalLines != null && result.totalLines > (result.messages?.length || 0)
            ? 'Large log: use ?tail=… for recent lines, or ?startLine=&lineLimit= to page by physical lines. append countTotal=false when paging after the first request. hideEvents only filters the returned rows; ranges are still physical lines.'
            : undefined
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to read chat log', detail: err.message });
    }
  });

  app.get('/api/chatlog/:name/sessions', (req, res) => {
    const isGroup = req.query.group === 'true';

    try {
      const key = getChatLogKey(req.params.name, isGroup);
      const sessions = listChatLogSessions(key);
      res.json({ sessions });
    } catch (err) {
      res.status(500).json({ error: 'Failed to read sessions', detail: err.message });
    }
  });

  app.get('/api/chatlog/:name/session/:sessionId', (req, res) => {
    const isGroup = req.query.group === 'true';
    const hideEvents = req.query.hideEvents === 'true';

    try {
      const key = getChatLogKey(req.params.name, isGroup);
      const result = loadChatLogSession(key, req.params.sessionId, undefined, { hideEvents });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: 'Failed to read session', detail: err.message });
    }
  });

  app.get('/api/chatlog-search', (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) return res.status(400).json({ error: 'q is required' });
    const name = req.query.name ? String(req.query.name) : null;
    const isGroup = req.query.group === 'true';
    const limit = parseInt(req.query.limit, 10);

    try {
      const conversationKey = name ? getChatLogKey(name, isGroup) : null;
      const result = searchChatLog(q, {
        conversationKey,
        limit: Number.isFinite(limit) ? limit : 200
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: 'Search failed', detail: err.message });
    }
  });

  app.get('/api/chatlog', (req, res) => {
    try {
      res.json({ logs: listChatLogConversations() });
    } catch (err) {
      res.status(500).json({ error: 'Failed to read chat logs', detail: err.message });
    }
  });

  function handleAppendMessages(req, res) {
    if (req.userRole === 'guest') {
      const guestDir = path.resolve(CHAT_LOG_DIR, '..', 'guest_history');
      if (!fs.existsSync(guestDir)) fs.mkdirSync(guestDir, { recursive: true });
      const safeName = req.params.name.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const dateStr = new Date().toISOString().slice(0, 10);
      const guestFile = path.join(guestDir, `${safeName}_${req.session.username || 'guest'}_${dateStr}.json`);
      const body = req.body || {};
      const incoming = Array.isArray(body.messages) ? body.messages : [];
      let existing = [];
      try {
        existing = JSON.parse(fs.readFileSync(guestFile, 'utf-8'));
      } catch (_e) { /* new guest file */ }
      if (!Array.isArray(existing)) existing = [];
      try {
        fs.writeFileSync(guestFile, JSON.stringify(existing.concat(incoming), null, 2));
      } catch (_e) { /* best effort */ }
      return res.json({ success: true, appended: incoming.length });
    }

    const body = req.body || {};
    const incoming = Array.isArray(body.messages)
      ? body.messages
      : body.message
        ? [body.message]
        : [];
    if (incoming.length === 0) {
      return res.status(400).json({ error: 'messages array is required' });
    }

    const name = req.params.name;
    const key = historyConversationKey(name);
    const before = countChatMessages(key);
    appendToCompanionHistory(name, incoming);
    const after = countChatMessages(key);
    res.json({
      success: true,
      appended: Math.max(0, after - before),
      total: after
    });
  }

  app.post('/api/history/:name/messages', handleAppendMessages);
  app.post('/api/history/:name/messages/beacon', handleAppendMessages);

  app.post('/api/history/:name/truncate', (req, res) => {
    if (req.userRole === 'guest') {
      return res.status(403).json({ error: 'Not available in guest mode' });
    }
    const name = req.params.name;
    const fromIndex = Number.parseInt(req.body?.fromIndex, 10);
    if (!Number.isFinite(fromIndex) || fromIndex < 0) {
      return res.status(400).json({ error: 'fromIndex is required' });
    }
    const key = historyConversationKey(name);
    const total = countChatMessages(key);
    if (fromIndex >= total) {
      return res.status(400).json({ error: 'fromIndex out of range' });
    }
    // truncate_guard_v1: removing more than one message needs the count the user saw and approved.
    // A client that sends no count, or a different one, is out of date or out of sync — refuse and remove nothing.
    const removing = total - fromIndex;
    const confirmRemove = Number.parseInt(req.body?.confirmRemove, 10);
    if (removing > 1 && confirmRemove !== removing) {
      console.warn(`🛑 truncate_guard_v1: refused to remove ${removing} message(s) from ${name} (client confirmed ${Number.isFinite(confirmRemove) ? confirmRemove : 'nothing'})`);
      return res.status(409).json({
        error: `This would remove ${removing} messages, and that count was not confirmed. Nothing was removed. Reload the page and try again.`,
        code: 'confirm_required',
        removing
      });
    }
    // truncate_log_v1: write every removed message to the permanent log BEFORE the delete.
    // The logger further down reads the store after it has already been cut, so it can only write a count.
    const doomed = getChatHistory(name).slice(fromIndex);
    const truncationId = `trunc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    doomed.forEach((rm, offset) => {
      if (!rm) return;
      try {
        logChatEvent(name, 'message_rerolled', {
          originalSender: rm.sender,
          originalText: rm.text,
          originalTimestamp: rm.timestamp,
          originalMsgId: rm.msgId || null,
          removedAtIndex: fromIndex + offset,
          removedCount: doomed.length,
          truncationId,
          original: rm
        });
      } catch (err) {
        console.error(`❌ truncate_log_v1: could not log removed message ${fromIndex + offset} for ${name}:`, err.message);
      }
    });
    console.log(`🧾 truncate_log_v1: ${name} — logged ${doomed.length} message(s) before removing them (${truncationId})`);
    if (!truncateChatMessagesFromIndex(key, fromIndex)) {
      return res.status(400).json({ error: 'Truncate failed' });
    }
    appendToChatLog(name, getChatHistory(name), false);
    broadcastHistoryUpdated(name, countChatMessages(key));
    res.json({ success: true, total: countChatMessages(key) });
  });

  // restore_v1: this chat's multi-message removals (rerolls from mid-history), newest first.
  app.get('/api/history/:name/removed', (req, res) => {
    if (req.userRole === 'guest') {
      return res.status(403).json({ error: 'Not available in guest mode' });
    }
    try {
      res.json({ removals: listChatTruncations(historyConversationKey(req.params.name)) });
    } catch (err) {
      console.error(`❌ restore_v1: could not list removals for ${req.params.name}:`, err.message);
      res.status(500).json({ error: 'Could not list removed messages' });
    }
  });

  // restore_v1: put one removal's messages back where they were. Restore never deletes —
  // whatever was written after the removal stays, right after the restored block.
  app.post('/api/history/:name/restore', (req, res) => {
    if (req.userRole === 'guest') {
      return res.status(403).json({ error: 'Not available in guest mode' });
    }
    const name = req.params.name;
    const key = historyConversationKey(name);
    const truncationId = typeof req.body?.truncationId === 'string' ? req.body.truncationId : '';
    try {
      const entry = listChatTruncations(key, undefined, 100).find(t => t.truncationId === truncationId);
      if (!entry) {
        return res.status(404).json({ error: 'That removal is not on record for this chat.' });
      }
      if (entry.restored) {
        return res.status(409).json({ error: 'Those messages were already restored.' });
      }
      const removed = loadChatTruncation(key, truncationId);
      const current = getChatHistory(name);
      const liveIds = new Set(current.map(m => m && m.msgId).filter(Boolean));
      const toInsert = removed.map(r => r.message).filter(m => m && !(m.msgId && liveIds.has(m.msgId)));
      if (toInsert.length === 0) {
        return res.status(409).json({ error: 'Those messages are already in this chat.' });
      }
      const wanted = Number.isInteger(removed[0].index) ? removed[0].index : current.length;
      const atIndex = Math.max(0, Math.min(wanted, current.length));
      insertChatMessagesAtIndex(key, atIndex, toInsert);
      const total = countChatMessages(key);
      logChatEvent(name, 'messages_restored', {
        truncationId,
        restoredCount: toInsert.length,
        atIndex,
        alreadyPresent: removed.length - toInsert.length
      });
      // The restored messages are already in the permanent log as their original rows. Move the
      // log's counter to the new length so the tail of the chat is not written again as new messages.
      setChatLogHighWater(getChatLogKey(name), total);
      broadcastHistoryUpdated(name, total);
      console.log(`♻️ restore_v1: ${name} — restored ${toInsert.length} message(s) at index ${atIndex} (${truncationId})`);
      res.json({ success: true, restored: toInsert.length, atIndex, total });
    } catch (err) {
      console.error(`❌ restore_v1: restore failed for ${name}:`, err.message);
      res.status(500).json({ error: 'Restore failed — nothing was changed.' });
    }
  });

  app.put('/api/history/:name', (req, res) => {
    // Guest mode: save to guest history file (only writer — no server-side race)
    if (req.userRole === 'guest') {
      const guestDir = path.resolve(CHAT_LOG_DIR, '..', 'guest_history');
      if (!fs.existsSync(guestDir)) fs.mkdirSync(guestDir, { recursive: true });
      const safeName = req.params.name.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const dateStr = new Date().toISOString().slice(0, 10);
      const guestFile = path.join(guestDir, `${safeName}_${req.session.username || 'guest'}_${dateStr}.json`);
      const body = req.body || {};
      const incoming = Array.isArray(body.messages) ? body.messages : [];
      try { fs.writeFileSync(guestFile, JSON.stringify(incoming, null, 2)); } catch(e) {}
      return res.json({ success: true });
    }
    const body = req.body || {};
    const incoming = Array.isArray(body.messages) ? body.messages : [];
    const parsedStartIndex = Number.parseInt(body.startIndex, 10);
    const startIndex = Number.isFinite(parsedStartIndex) ? Math.max(0, parsedStartIndex) : 0;
    const existing = getChatHistory(req.params.name);
    let nextMessages;
    if (startIndex > 0) {
      const prefix = existing.slice(0, Math.min(startIndex, existing.length));
      nextMessages = prefix.concat(incoming);
    } else {
      nextMessages = incoming;
    }
    const saved = saveChatHistory(req.params.name, nextMessages);
    if (!saved) {
      console.warn(`⚠️ history save rejected for ${req.params.name}: attempted ${nextMessages.length}, existing ${existing.length}`);
      return res.status(409).json({
        error: 'history_shrink_blocked',
        message: 'Save blocked to prevent data loss. Please reload history and retry.',
        companion: req.params.name,
        existingCount: existing.length,
        attemptedCount: nextMessages.length,
        startIndex
      });
    }
    res.json({ success: true });
  });

  app.post('/api/history/:name/beacon', (req, res) => {
    // Guest mode: save to guest history file
    if (req.userRole === 'guest') {
      const guestDir = path.resolve(CHAT_LOG_DIR, '..', 'guest_history');
      if (!fs.existsSync(guestDir)) fs.mkdirSync(guestDir, { recursive: true });
      const safeName = req.params.name.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const dateStr = new Date().toISOString().slice(0, 10);
      const guestFile = path.join(guestDir, `${safeName}_${req.session.username || 'guest'}_${dateStr}.json`);
      const body = req.body || {};
      const incoming = Array.isArray(body.messages) ? body.messages : [];
      try { fs.writeFileSync(guestFile, JSON.stringify(incoming, null, 2)); } catch(e) {}
      return res.json({ success: true });
    }
    const body = req.body || {};
    const incoming = Array.isArray(body.messages) ? body.messages : [];
    const parsedStartIndex = Number.parseInt(body.startIndex, 10);
    const startIndex = Number.isFinite(parsedStartIndex) ? Math.max(0, parsedStartIndex) : 0;
    const existing = getChatHistory(req.params.name);
    let nextMessages;
    if (startIndex > 0) {
      const prefix = existing.slice(0, Math.min(startIndex, existing.length));
      nextMessages = prefix.concat(incoming);
    } else {
      nextMessages = incoming;
    }
    const saved = saveChatHistory(req.params.name, nextMessages);
    if (!saved) {
      console.warn(`⚠️ beacon history save rejected for ${req.params.name}: attempted ${nextMessages.length}, existing ${existing.length}`);
      return res.status(409).json({
        error: 'history_shrink_blocked',
        message: 'Save blocked to prevent data loss. Please reload history and retry.',
        companion: req.params.name,
        existingCount: existing.length,
        attemptedCount: nextMessages.length,
        startIndex
      });
    }
    res.json({ success: true });
  });

  app.delete('/api/history/:name', (req, res) => {
    startNewChatLogSession(req.params.name);
    saveChatHistory(req.params.name, [], { force: true });
    res.json({ success: true });
  });

  app.delete('/api/history/:name/message', (req, res) => {
    const name = req.params.name;
    const index = Number.parseInt(req.body?.index, 10);
    const messages = getChatHistory(name);
    if (!Number.isFinite(index) || index < 0 || index >= messages.length) {
      return res.status(400).json({ error: 'Invalid index' });
    }
    const deleted = messages[index];
    logChatEvent(name, 'message_deleted', {
      originalSender: deleted.sender,
      originalText: deleted.text,
      originalTimestamp: deleted.timestamp,
      deletedAtIndex: index
    });
    const key = historyConversationKey(name);
    if (!deleteChatMessageAtIndex(key, index)) {
      return res.status(500).json({ error: 'Delete failed' });
    }
    appendToChatLog(name, getChatHistory(name), false);
    broadcastHistoryUpdated(name, countChatMessages(key));
    res.json({ success: true, total: countChatMessages(key) });
  });

  // All favorited messages across the full conversation, each with its absolute
  // index so the client can unfavorite without loading the whole history.
  app.get('/api/history/:name/favorites', (req, res) => {
    const messages = getChatHistory(req.params.name);
    const favorites = [];
    messages.forEach((m, i) => {
      if (m && m.favorited) favorites.push({ ...m, index: i });
    });
    res.json({ favorites, total: messages.length });
  });

  // Favorite counts per conversation key — feeds the heart badges without
  // needing every companion's history loaded client-side.
  app.get('/api/favorites/counts', (req, res) => {
    res.json({ counts: countFavoritedByConversation() });
  });

  app.put('/api/history/:name/message', (req, res) => {
    const name = req.params.name;
    let index = Number.parseInt(req.body?.index, 10);
    const text = typeof req.body?.text === 'string' ? req.body.text : null;
    const favorited = typeof req.body?.favorited === 'boolean' ? req.body.favorited : undefined;
    const messages = getChatHistory(name);
    // The reroll save addresses the new row by msgId. A stale index is corrected the same way.
    const bodyMsgId = typeof req.body?.msgId === 'string' ? req.body.msgId : null;
    if (bodyMsgId) {
      const byId = messages.findIndex(m => m && m.msgId === bodyMsgId);
      if (byId === -1) {
        return res.status(404).json({ error: 'msgId not found', msgId: bodyMsgId });
      }
      if (Number.isFinite(index) && index !== byId) {
        console.warn(`🧾 edit: stale index ${index} corrected to ${byId} via msgId ${bodyMsgId} (${name})`);
      }
      index = byId;
    }
    if (!Number.isFinite(index) || index < 0 || index >= messages.length) {
      return res.status(400).json({ error: 'Invalid index' });
    }
    // reroll_alts_v1: a companion message can carry every reroll it has had.
    //   alts     — array of strings, the full set (the live one included)
    //   altIndex — which of them is showing; the server swaps text to match, no edit log
    const alts = Array.isArray(req.body?.alts)
      ? req.body.alts.filter(a => typeof a === 'string' && a.trim()).slice(0, 12).map(a => a.slice(0, 20000))
      : null;
    const altIndex = Number.isInteger(req.body?.altIndex) ? req.body.altIndex : null;
    if (text == null && favorited === undefined && !alts && altIndex == null) {
      return res.status(400).json({ error: 'text, favorited, alts or altIndex is required' });
    }
    const original = messages[index];
    const patch = {};
    if (text != null) {
      logChatEvent(name, 'message_edited', {
        originalSender: original.sender,
        originalText: original.text,
        newText: text,
        originalTimestamp: original.timestamp,
        editedAtIndex: index
      });
      patch.text = text;
      patch.gifs = {};
    }
    if (favorited !== undefined) {
      patch.favorited = favorited;
    }
    if (alts) patch.alts = alts;
    const liveAlts = patch.alts || (Array.isArray(original.alts) ? original.alts : null);
    let flippedTo = null;
    if (altIndex != null && liveAlts && altIndex >= 0 && altIndex < liveAlts.length) {
      patch.altIndex = altIndex;
      if (text == null) { patch.text = liveAlts[altIndex]; patch.gifs = {}; flippedTo = liveAlts[altIndex]; }
    }
    // reroll_sync_v1: only the LAST companion line can still be in Tanevan's buffer as "the last assistant line".
    // Flipping an older message leaves Tanevan alone — that line has long since been summarized.
    let lastCompanionIdx = -1;
    for (let k = messages.length - 1; k >= 0; k--) { if (messages[k] && messages[k].sender !== 'user' && !String(messages[k].text || '').startsWith('__IMAGE__')) { lastCompanionIdx = k; break; } }
    const showingNow = flippedTo != null ? flippedTo : (text != null ? text : null);
    const syncTanevan = showingNow != null && index === lastCompanionIdx && typeof replaceLastTanevanAssistant === 'function';
    // a hand edit of the showing alternate replaces it in the set, so flipping away and back keeps the edit
    if (text != null && liveAlts && Number.isInteger(original.altIndex) && original.altIndex >= 0 && original.altIndex < liveAlts.length) {
      const edited = liveAlts.slice(); edited[original.altIndex] = text; patch.alts = edited;
    }
    const key = historyConversationKey(name);
    if (!updateChatMessageAtIndex(key, index, patch)) {
      return res.status(500).json({ error: 'Edit failed' });
    }
    broadcastHistoryUpdated(name, countChatMessages(key));
    if (syncTanevan) replaceLastTanevanAssistant(name, showingNow, original.timestamp);
    res.json({ success: true });
  });
}

module.exports = registerHistoryChatRoutes;
