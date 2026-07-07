const LEGACY_PROMPT_FIELD_VALUES_STORAGE_KEY = 'auto_fill_prompt_field_values';
const LEGACY_SKILL_TEMPLATE_STORAGE_KEY = 'qwen_skill_template';

const DEFAULT_WEBSITE_URL = 'https://crclassic.wiki/';
const DEFAULT_WEBSITE_CONTENT = 'CRClassic.wiki is a fan-made CookieRun Classic resource hub focused on redeem codes, tier lists, beginner progression, PC setup, reroll guidance, and upgrade priorities. It helps players quickly find safe, practical, up-to-date guides for account growth, team building, and score improvement without using hacks, mods, or unofficial tools.';

const WEBSITE_URL_STORAGE_KEY = 'promotion_website_url';
const WEBSITE_CONTENT_STORAGE_KEY = 'promotion_website_content';
const USER_NAME_STORAGE_KEY = 'auto_fill_user_name';
const USER_EMAIL_STORAGE_KEY = 'auto_fill_user_email';
const USER_PASSWORD_STORAGE_KEY = 'auto_fill_user_password';
const STORAGE_KEYS = [
  WEBSITE_URL_STORAGE_KEY,
  WEBSITE_CONTENT_STORAGE_KEY,
  USER_NAME_STORAGE_KEY,
  USER_EMAIL_STORAGE_KEY,
  USER_PASSWORD_STORAGE_KEY,
  LEGACY_PROMPT_FIELD_VALUES_STORAGE_KEY,
  LEGACY_SKILL_TEMPLATE_STORAGE_KEY
];

document.addEventListener('DOMContentLoaded', () => {
  const fields = {
    websiteUrl: document.getElementById('websiteUrl'),
    websiteContent: document.getElementById('websiteContent'),
    userName: document.getElementById('userName'),
    userEmail: document.getElementById('userEmail'),
    userPassword: document.getElementById('userPassword')
  };

  const saveSettingsBtn = document.getElementById('saveSettingsBtn');
  const openBatchBtn = document.getElementById('openBatchBtn');
  const exportConfigBtn = document.getElementById('exportConfigBtn');
  const importConfigBtn = document.getElementById('importConfigBtn');
  const importConfigFileInput = document.getElementById('importConfigFileInput');
  const settingsStatus = document.getElementById('settingsStatus');

  function showStatus(text, isError = false) {
    settingsStatus.textContent = text;
    settingsStatus.style.color = isError ? '#c2410c' : '#0f766e';
  }

  function pickLegacyPromptValue(values, keywords) {
    if (!values || typeof values !== 'object') return '';
    const normalizedKeywords = keywords.map((keyword) => String(keyword).toLowerCase());
    const entry = Object.entries(values).find(([key, value]) => {
      if (!value) return false;
      const normalizedKey = String(key || '').toLowerCase();
      return normalizedKeywords.some((keyword) => normalizedKey.includes(keyword));
    });
    return entry ? String(entry[1] || '').trim() : '';
  }

  function fillField(input, value) {
    if (input && typeof value === 'string') {
      input.value = value;
    }
  }

  function getTrimmedValue(input) {
    return input ? String(input.value || '').trim() : '';
  }

  function validateRequiredFields() {
    const requiredFields = [
      ['网站链接', getTrimmedValue(fields.websiteUrl)],
      ['网站介绍', getTrimmedValue(fields.websiteContent)],
      ['昵称/姓名', getTrimmedValue(fields.userName)],
      ['邮箱', getTrimmedValue(fields.userEmail)]
    ];

    const missing = requiredFields.filter(([, value]) => !value).map(([label]) => label);
    if (missing.length > 0) {
      showStatus(`请先填写：${missing.join('、')}`, true);
      return false;
    }

    return true;
  }

  function buildExportPayload(storageData = {}) {
    return {
      _version: 2,
      _exportTime: new Date().toISOString(),
      data: {
        [WEBSITE_URL_STORAGE_KEY]: getTrimmedValue(fields.websiteUrl) || storageData[WEBSITE_URL_STORAGE_KEY] || '',
        [WEBSITE_CONTENT_STORAGE_KEY]: getTrimmedValue(fields.websiteContent) || storageData[WEBSITE_CONTENT_STORAGE_KEY] || '',
        [USER_NAME_STORAGE_KEY]: getTrimmedValue(fields.userName) || storageData[USER_NAME_STORAGE_KEY] || '',
        [USER_EMAIL_STORAGE_KEY]: getTrimmedValue(fields.userEmail) || storageData[USER_EMAIL_STORAGE_KEY] || '',
        [USER_PASSWORD_STORAGE_KEY]: getTrimmedValue(fields.userPassword) || storageData[USER_PASSWORD_STORAGE_KEY] || ''
      }
    };
  }

  function collectCurrentSettings() {
    return {
      [WEBSITE_URL_STORAGE_KEY]: getTrimmedValue(fields.websiteUrl),
      [WEBSITE_CONTENT_STORAGE_KEY]: getTrimmedValue(fields.websiteContent),
      [USER_NAME_STORAGE_KEY]: getTrimmedValue(fields.userName),
      [USER_EMAIL_STORAGE_KEY]: getTrimmedValue(fields.userEmail),
      [USER_PASSWORD_STORAGE_KEY]: getTrimmedValue(fields.userPassword)
    };
  }

  function withMergedSettings(callback) {
    chrome.storage.sync.get(STORAGE_KEYS, (syncResult) => {
      if (chrome.runtime.lastError) {
        showStatus(`读取设置失败：${chrome.runtime.lastError.message}`, true);
        return;
      }

      chrome.storage.local.get(STORAGE_KEYS, (localResult) => {
        if (chrome.runtime.lastError) {
          showStatus(`读取本地设置失败：${chrome.runtime.lastError.message}`, true);
          return;
        }

        callback({
          ...(localResult || {}),
          ...(syncResult || {})
        });
      });
    });
  }

  function saveSettingsToAllStorages(data, successText) {
    chrome.storage.sync.set(data, () => {
      if (chrome.runtime.lastError) {
        showStatus(`保存失败：${chrome.runtime.lastError.message}`, true);
        return;
      }

      chrome.storage.local.set(data, () => {
        if (chrome.runtime.lastError) {
          showStatus(`保存到本地失败：${chrome.runtime.lastError.message}`, true);
          return;
        }
        showStatus(successText);
      });
    });
  }

  function loadSettings() {
    withMergedSettings((result) => {
      if (chrome.runtime.lastError) {
        showStatus(`读取设置失败：${chrome.runtime.lastError.message}`, true);
        return;
      }

      const legacyValues = result[LEGACY_PROMPT_FIELD_VALUES_STORAGE_KEY];
      fillField(
        fields.websiteUrl,
        result[WEBSITE_URL_STORAGE_KEY] ||
          pickLegacyPromptValue(legacyValues, ['website url', 'website link', 'url', '网站链接', '网址']) ||
          DEFAULT_WEBSITE_URL
      );
      fillField(
        fields.websiteContent,
        result[WEBSITE_CONTENT_STORAGE_KEY] ||
          pickLegacyPromptValue(legacyValues, ['website content', 'description', '网站内容', '网站介绍']) ||
          DEFAULT_WEBSITE_CONTENT
      );
      fillField(fields.userName, result[USER_NAME_STORAGE_KEY] || '');
      fillField(fields.userEmail, result[USER_EMAIL_STORAGE_KEY] || '');
      fillField(fields.userPassword, result[USER_PASSWORD_STORAGE_KEY] || '');
      showStatus('已加载本地设置');
    });
  }

  saveSettingsBtn.addEventListener('click', () => {
    if (!validateRequiredFields()) {
      return;
    }

    saveSettingsToAllStorages(collectCurrentSettings(), '设置已保存到 sync 和 local');
    return;

    chrome.storage.sync.set(
      {
        [WEBSITE_URL_STORAGE_KEY]: getTrimmedValue(fields.websiteUrl),
        [WEBSITE_CONTENT_STORAGE_KEY]: getTrimmedValue(fields.websiteContent),
        [USER_NAME_STORAGE_KEY]: getTrimmedValue(fields.userName),
        [USER_EMAIL_STORAGE_KEY]: getTrimmedValue(fields.userEmail),
        [USER_PASSWORD_STORAGE_KEY]: getTrimmedValue(fields.userPassword)
      },
      () => {
        if (chrome.runtime.lastError) {
          showStatus(`保存失败：${chrome.runtime.lastError.message}`, true);
          return;
        }
        showStatus('设置已保存');
      }
    );
  });

  openBatchBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: 'batch.html' });
  });

  exportConfigBtn.addEventListener('click', () => {
    withMergedSettings((result) => {
      const payload = buildExportPayload(result);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `autocomment-local-config-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      showStatus('配置已导出');
    });
    return;

    chrome.storage.sync.get(STORAGE_KEYS, (result) => {
      if (chrome.runtime.lastError) {
        showStatus(`导出失败：${chrome.runtime.lastError.message}`, true);
        return;
      }

      const payload = buildExportPayload(result);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `autocomment-local-config-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      showStatus('配置已导出');
    });
  });

  importConfigBtn.addEventListener('click', () => {
    importConfigFileInput.click();
  });

  importConfigFileInput.addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const importedData = parsed && typeof parsed.data === 'object' ? parsed.data : parsed;
        if (!importedData || typeof importedData !== 'object') {
          throw new Error('文件格式无效');
        }

        const toSave = {};
        [
          WEBSITE_URL_STORAGE_KEY,
          WEBSITE_CONTENT_STORAGE_KEY,
          USER_NAME_STORAGE_KEY,
          USER_EMAIL_STORAGE_KEY,
          USER_PASSWORD_STORAGE_KEY
        ].forEach((key) => {
          if (typeof importedData[key] !== 'undefined') {
            toSave[key] = importedData[key];
          }
        });

        saveSettingsToAllStorages(toSave, '配置已导入，页面即将刷新');
        setTimeout(() => location.reload(), 800);
        return;

        chrome.storage.sync.set(toSave, () => {
          if (chrome.runtime.lastError) {
            showStatus(`导入失败：${chrome.runtime.lastError.message}`, true);
            return;
          }
          showStatus('配置已导入，页面即将刷新');
          setTimeout(() => location.reload(), 800);
        });
      } catch (error) {
        showStatus(`导入失败：${error.message || error}`, true);
      }
    };
    reader.readAsText(file);
    importConfigFileInput.value = '';
  });

  loadSettings();
});
