import { SUMMARY_MODES, TAG_NAME } from '../core/constants.js';
import { buildRollupPrompt } from '../parser/protocol.js';
import { addRollup, getRollups } from './data.js';
import { buildRollupSourceItems, getSummarizableAiMessages, selectSummaryBatch } from './logic.js';

export function createSummaryRunner({ host, getSettings, onStatus, onAfterChange }) {
  let running = false;

  function isRunning() {
    return running;
  }

  function getAvailableCount() {
    return getSummarizableAiMessages(host.getChat(), getRollups(host), getSettings()).length;
  }

  async function run({ count, mode, trigger = 'manual' }) {
    if (running) {
      return { ok: false, reason: 'busy' };
    }
    const settings = getSettings();
    const resolvedMode = mode || settings?.summary?.sourceMode || SUMMARY_MODES.DIGEST;
    const chat = host.getChat();
    const rollups = getRollups(host);
    const selection = selectSummaryBatch(chat, rollups, count, settings);

    if (!selection) {
      if (trigger === 'manual') {
        onStatus?.({ type: 'warn', text: '没有可总结的未总结摘要' });
      }
      return { ok: false, reason: 'empty' };
    }

    const itemsText = buildRollupSourceItems(
      selection,
      resolvedMode,
      TAG_NAME,
      host.getNames(),
      msg => host.getPromptMessageText(msg),
    );
    if (!itemsText.trim()) {
      onStatus?.({ type: 'warn', text: '所选区间内容为空' });
      return { ok: false, reason: 'empty-text' };
    }

    const rollupPrompt = buildRollupPrompt(settings, {
      rangeLabel: selection.floorRangeLabel,
      mode: resolvedMode,
      itemsText,
    });

    running = true;
    const prefix = trigger === 'auto' ? '自动总结中' : '总结中';
    const modeLabel = resolvedMode === SUMMARY_MODES.BODY ? '正文' : '摘要';
    onStatus?.({
      type: 'busy',
      text: `${prefix} · 第 ${selection.floorRangeLabel} 层（${selection.targetCount} 条 · ${modeLabel}）`,
    });

    try {
      const resultText = await host.generateRaw({
        prompt: [{ role: 'system', content: rollupPrompt }],
        responseLength: settings.summary.maxTokens,
        trimNames: false,
      });

      const cleaned = String(resultText || '').trim();
      if (!cleaned) {
        throw new Error('模型返回为空');
      }

      const rollup = addRollup(host, {
        messageUids: selection.messageUids,
        text: cleaned,
        sourceMode: resolvedMode,
      });

      onStatus?.({
        type: 'done',
        text: `已总结第 ${rollup.floorRangeLabel} 层（${selection.targetCount} 条）`,
      });
      await onAfterChange?.();
      return { ok: true, rollup };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      onStatus?.({ type: 'error', text: `总结失败：${message}` });
      return { ok: false, reason: 'error', error };
    } finally {
      running = false;
    }
  }

  async function maybeAutoRun() {
    if (running) return null;
    const settings = getSettings();
    if (!settings?.enabled || !settings?.summary?.autoEnabled) return null;
    const available = getAvailableCount();
    if (available < settings.summary.autoTriggerCount) return null;
    return run({
      count: available,
      mode: settings.summary.sourceMode || SUMMARY_MODES.DIGEST,
      trigger: 'auto',
    });
  }

  return { run, maybeAutoRun, isRunning, getAvailableCount };
}
