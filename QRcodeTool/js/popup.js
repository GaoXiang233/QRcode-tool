(function() {
    'use strict';

    let qrCodeInstance = null;
    let currentQrData = '';
    let currentQrSize = 256;

    const DOM = {
        themeToggle: document.getElementById('themeToggle'),
        settingsBtn: document.getElementById('settingsBtn'),
        qrcodeWrapper: document.getElementById('qrcodeWrapper'),
        qrcodeContainer: document.getElementById('qrcodeContainer'),
        pageTitle: document.getElementById('pageTitle'),
        pageUrl: document.getElementById('pageUrl'),
        copyBtn: document.getElementById('copyBtn'),
        downloadBtn: document.getElementById('downloadBtn'),
        sizeSlider: document.getElementById('sizeSlider'),
        sizeValue: document.getElementById('sizeValue'),
        openOptions: document.getElementById('openOptions'),
        toast: document.getElementById('toast')
    };

    function showToast(message, type = 'success') {
        const toast = DOM.toast;
        toast.textContent = message;
        toast.className = 'toast ' + type;
        toast.classList.add('show');
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 2000);
    }

    function initTheme() {
        chrome.storage.local.get(['theme'], function(result) {
            const theme = result.theme || 'light';
            setTheme(theme);
        });
    }

    function setTheme(theme) {
        document.body.classList.remove('theme-light', 'theme-dark');
        document.body.classList.add('theme-' + theme);
        chrome.storage.local.set({ theme: theme });
    }

    function toggleTheme() {
        const isDark = document.body.classList.contains('theme-dark');
        setTheme(isDark ? 'light' : 'dark');
    }

    function getCurrentTab() {
        return new Promise((resolve, reject) => {
            chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
                if (tabs && tabs[0]) {
                    resolve(tabs[0]);
                } else {
                    reject(new Error('No active tab found'));
                }
            });
        });
    }

    function generateQRCode(url, title, size) {
        const container = DOM.qrcodeContainer;
        container.innerHTML = '';
        
        qrCodeInstance = new QRCode(container, {
            text: url,
            width: size,
            height: size,
            colorDark: '#000000',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H
        });

        currentQrData = url;
        currentQrSize = size;

        DOM.copyBtn.disabled = false;
        DOM.downloadBtn.disabled = false;

        const placeholder = DOM.qrcodeWrapper.querySelector('.qrcode-placeholder');
        if (placeholder) {
            placeholder.style.display = 'none';
        }
        container.style.display = 'flex';
    }

    async function init() {
        try {
            const tab = await getCurrentTab();
            const url = tab.url || 'https://example.com';
            const title = tab.title || '未知页面';

            DOM.pageTitle.textContent = title;
            DOM.pageUrl.textContent = url;

            chrome.storage.local.get(['defaultQrSize'], function(result) {
                const size = result.defaultQrSize || 256;
                DOM.sizeSlider.value = size;
                DOM.sizeValue.textContent = size + 'px';
                generateQRCode(url, title, size);
            });

            saveToHistory(url, title, 'page');
        } catch (error) {
            console.error('Error getting current tab:', error);
            DOM.pageTitle.textContent = '无法获取页面信息';
            DOM.pageUrl.textContent = error.message;
        }
    }

    function saveToHistory(text, title, type) {
        chrome.storage.local.get(['saveHistory', 'history', 'maxHistory'], function(result) {
            if (result.saveHistory === false) return;
            
            const maxHistory = result.maxHistory || 50;
            let history = result.history || [];
            
            history = history.filter(item => item.text !== text);
            
            const item = {
                text: text,
                title: title,
                type: type,
                timestamp: Date.now(),
                size: currentQrSize,
                colorDark: '#000000',
                colorLight: '#ffffff'
            };
            
            history.unshift(item);
            
            if (history.length > maxHistory) {
                history = history.slice(0, maxHistory);
            }
            
            chrome.storage.local.set({ history: history });
        });
    }

    async function copyQRCode() {
        const canvas = DOM.qrcodeContainer.querySelector('canvas');
        if (!canvas) {
            showToast('未找到二维码', 'error');
            return;
        }

        try {
            canvas.toBlob(async function(blob) {
                try {
                    await navigator.clipboard.write([
                        new ClipboardItem({
                            'image/png': blob
                        })
                    ]);
                    showToast('二维码已复制到剪贴板');
                } catch (err) {
                    const dataUrl = canvas.toDataURL('image/png');
                    const textArea = document.createElement('textarea');
                    textArea.value = currentQrData;
                    document.body.appendChild(textArea);
                    textArea.select();
                    document.execCommand('copy');
                    document.body.removeChild(textArea);
                    showToast('内容已复制到剪贴板');
                }
            });
        } catch (error) {
            showToast('复制失败: ' + error.message, 'error');
        }
    }

    function downloadQRCode() {
        const canvas = DOM.qrcodeContainer.querySelector('canvas');
        if (!canvas) {
            showToast('未找到二维码', 'error');
            return;
        }

        const link = document.createElement('a');
        link.download = 'qrcode-' + Date.now() + '.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
        showToast('二维码已下载');
    }

    function handleSizeChange() {
        const size = parseInt(DOM.sizeSlider.value);
        DOM.sizeValue.textContent = size + 'px';
        
        if (currentQrData) {
            generateQRCode(currentQrData, '', size);
        }
    }

    function openOptionsPage() {
        if (chrome.runtime.openOptionsPage) {
            chrome.runtime.openOptionsPage();
        } else {
            window.open(chrome.runtime.getURL('options.html'));
        }
    }

    DOM.themeToggle.addEventListener('click', toggleTheme);
    DOM.settingsBtn.addEventListener('click', openOptionsPage);
    DOM.copyBtn.addEventListener('click', copyQRCode);
    DOM.downloadBtn.addEventListener('click', downloadQRCode);
    DOM.sizeSlider.addEventListener('input', handleSizeChange);
    DOM.openOptions.addEventListener('click', openOptionsPage);

    document.addEventListener('DOMContentLoaded', function() {
        initTheme();
        init();
    });

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        initTheme();
        init();
    }
})();
