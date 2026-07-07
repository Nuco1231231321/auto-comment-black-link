const ARK_API_ENDPOINT = 'https://ark.cn-beijing.volces.com/api/v3/chat/completions';
const ARK_MODEL_ID = 'deepseek-v4-flash-260425';
const ARK_API_KEY = '3a4b60e4-f692-4210-b26e-a03c636fc804';

chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
});

function extractAiText(data) {
  if (!data || typeof data !== 'object') return '';

  const firstChoice = Array.isArray(data.choices) ? data.choices[0] : null;
  const message = firstChoice && firstChoice.message;
  if (typeof message?.content === 'string') {
    return message.content.trim();
  }

  if (Array.isArray(message?.content)) {
    return message.content
      .map((item) => (typeof item?.text === 'string' ? item.text : ''))
      .join('')
      .trim();
  }

  if (typeof data.output_text === 'string') {
    return data.output_text.trim();
  }

  return '';
}

async function generatePromotionCopy(payload) {
  const response = await fetch(ARK_API_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ARK_API_KEY}`
    },
    body: JSON.stringify({
      model: ARK_MODEL_ID,
      messages: [
        { role: 'system', content: payload.skillTemplate },
        { role: 'user', content: payload.userPrompt }
      ],
      thinking: {
        type: 'disabled'
      }
    })
  });

  const rawText = await response.text();
  let data = null;

  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch (_) {
    data = null;
  }

  if (!response.ok) {
    const errorMessage =
      data?.error?.message ||
      data?.message ||
      rawText ||
      `请求失败，状态码 ${response.status}`;
    throw new Error(errorMessage);
  }

  const text = extractAiText(data);
  if (!text) {
    throw new Error('AI 接口返回成功，但没有可用的文案内容。');
  }

  return text;
}

async function persistBatchReport(message) {
  const { batchId, urlIndex, url: pageUrl = '', result, aiContent, errorMessage } = message;
  const data = await chrome.storage.local.get(['batchResults', 'batchReportedUrls']);
  const results = Array.isArray(data.batchResults) ? data.batchResults : [];
  const entry = {
    batchId,
    urlIndex,
    url: pageUrl,
    result,
    aiContent,
    errorMessage,
    timestamp: Date.now()
  };

  const existingIndex = results.findIndex((item) => item.batchId === batchId && item.urlIndex === urlIndex);
  if (existingIndex >= 0) {
    results[existingIndex] = { ...results[existingIndex], ...entry };
  } else {
    results.push(entry);
  }
  if (results.length > 100) results.shift();

  let reported = data.batchReportedUrls || [];
  if (!Array.isArray(reported)) reported = [];
  const urlKey = `${batchId}:${urlIndex}`;
  if (!reported.includes(urlKey)) {
    reported.push(urlKey);
    if (reported.length > 500) reported.shift();
  }

  await chrome.storage.local.set({ batchResults: results, batchReportedUrls: reported });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'OPEN_BATCH_PAGE') {
    const batchUrl = chrome.runtime.getURL(message.autoStart ? 'batch.html?autostart=1' : 'batch.html');
    chrome.tabs.create({ url: batchUrl }, (tab) => {
      if (chrome.runtime.lastError) {
        sendResponse({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      sendResponse({ ok: true, tabId: tab?.id || null });
    });
    return true;
  }

  if (message?.type === 'GENERATE_PROMOTION_COPY') {
    generatePromotionCopy(message.payload || {})
      .then((text) => sendResponse({ ok: true, text }))
      .catch((error) => sendResponse({ ok: false, error: error.message || String(error) }));
    return true;
  }

  if (message?.type === 'BATCH_HANDLE_CONFIRM') {
    (async () => {
      try {
        await persistBatchReport({
          batchId: message.batchId,
          urlIndex: message.urlIndex,
          url: message.url || '',
          result: message.result || 'success',
          aiContent: message.aiContent || null,
          errorMessage: message.errorMessage || null
        });

        await chrome.runtime.sendMessage({
          type: 'BATCH_CONFIRMED',
          urlIndex: message.urlIndex,
          result: message.result || 'success',
          aiContent: message.aiContent || null,
          errorMessage: message.errorMessage || null
        }).catch(() => {});

        sendResponse({ ok: true });
      } catch (error) {
        sendResponse({ ok: false, error: String(error) });
      }
    })();
    return true;
  }

  if (message?.type === 'BATCH_REPORT_RESULT') {
    (async () => {
      try {
        await persistBatchReport(message);
        sendResponse({ ok: true });
      } catch (error) {
        sendResponse({ ok: false, error: String(error) });
      }
    })();
    return true;
  }

  return false;
});
