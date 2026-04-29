(function() {
    'use strict';

    const DEBUG = true;
    
    function dbgLog(message, type = 'info') {
        if (DEBUG) {
            const timestamp = new Date().toISOString();
            const prefix = `[popup.js] [${type.toUpperCase()}]`;
            
            if (type === 'error') {
                console.error(prefix, message);
            } else if (type === 'warning') {
                console.warn(prefix, message);
            } else {
                console.log(prefix, message);
            }
        }
    }

    dbgLog('开始执行 popup.js', 'info');

    let qrCodeInstance = null;
    let currentQrData = '';
    let currentQrSize = 256;

    try {
        dbgLog('正在检查依赖库...', 'info');
        
        if (typeof QRCode === 'undefined') {
            dbgLog('QRCode 库未定义!', 'error');
        } else {
            dbgLog('QRCode 库已加载 ✓', 'info');
        }

        dbgLog('正在获取 DOM 元素...', 'info');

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

        dbgLog('DOM 元素获取完成', 'info');
        dbgLog(`themeToggle: ${DOM.themeToggle ? '存在' : '不存在'}`, 'info');
        dbgLog(`qrcodeContainer: ${DOM.qrcodeContainer ? '存在' : '不存在'}`, 'info');

        function showToast(message, type = 'success') {
            dbgLog(`showToast: "${message}" (type: ${type})`, 'info');
            
            const toast = DOM.toast;
            if (!toast) {
                dbgLog('toast 元素未找到!', 'error');
                return;
            }
            
            toast.textContent = message;
            toast.className = 'toast ' + type;
            toast.classList.add('show');
            
            setTimeout(() => {
                toast.classList.remove('show');
            }, 2000);
        }

        function initTheme() {
            dbgLog('initTheme() 开始执行', 'info');
            
            try {
                chrome.storage.local.get(['theme'], function(result) {
                    if (chrome.runtime.lastError) {
                        dbgLog(`chrome.storage.local.get 错误: ${chrome.runtime.lastError.message}`, 'error');
                    }
                    
                    const theme = result.theme || 'light';
                    dbgLog(`使用主题: ${theme}`, 'info');
                    setTheme(theme);
                });
            } catch (e) {
                dbgLog(`initTheme 错误: ${e.message}`, 'error');
            }
        }

        function setTheme(theme) {
            dbgLog(`setTheme(${theme})`, 'info');
            
            try {
                document.body.classList.remove('theme-light', 'theme-dark');
                document.body.classList.add('theme-' + theme);
                chrome.storage.local.set({ theme: theme }, function() {
                    if (chrome.runtime.lastError) {
                        dbgLog(`chrome.storage.local.set 错误: ${chrome.runtime.lastError.message}`, 'error');
                    } else {
                        dbgLog('主题已保存到 storage', 'info');
                    }
                });
            } catch (e) {
                dbgLog(`setTheme 错误: ${e.message}`, 'error');
            }
        }

        function toggleTheme() {
            dbgLog('toggleTheme()', 'info');
            
            const isDark = document.body.classList.contains('theme-dark');
            setTheme(isDark ? 'light' : 'dark');
        }

        function getCurrentTab() {
            dbgLog('getCurrentTab() 开始执行', 'info');
            
            return new Promise((resolve, reject) => {
                try {
                    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
                        if (chrome.runtime.lastError) {
                            dbgLog(`chrome.tabs.query 错误: ${chrome.runtime.lastError.message}`, 'error');
                            reject(chrome.runtime.lastError);
                            return;
                        }
                        
                        dbgLog(`chrome.tabs.query 返回 ${tabs ? tabs.length : 0} 个标签`, 'info');
                        
                        if (tabs && tabs[0]) {
                            dbgLog(`标签页: id=${tabs[0].id}, url=${tabs[0].url?.substring(0, 50)}...`, 'info');
                            resolve(tabs[0]);
                        } else {
                            dbgLog('未找到活动标签页!', 'error');
                            reject(new Error('No active tab found'));
                        }
                    });
                } catch (e) {
                    dbgLog(`getCurrentTab 错误: ${e.message}`, 'error');
                    reject(e);
                }
            });
        }

        function generateQRCode(url, title, size) {
            dbgLog(`generateQRCode() 开始执行`, 'info');
            dbgLog(`url: ${url?.substring(0, 50)}...`, 'info');
            dbgLog(`size: ${size}`, 'info');
            
            try {
                if (typeof QRCode === 'undefined') {
                    dbgLog('QRCode 库未定义，无法生成二维码!', 'error');
                    showToast('错误: QRCode 库未加载', 'error');
                    return;
                }

                const container = DOM.qrcodeContainer;
                if (!container) {
                    dbgLog('qrcodeContainer 元素未找到!', 'error');
                    showToast('错误: 无法找到二维码容器', 'error');
                    return;
                }
                
                container.innerHTML = '';
                
                dbgLog('正在创建 QRCode 实例...', 'info');
                qrCodeInstance = new QRCode(container, {
                    text: url,
                    width: size,
                    height: size,
                    colorDark: '#000000',
                    colorLight: '#ffffff',
                    correctLevel: QRCode.CorrectLevel.H
                });

                dbgLog('QRCode 实例创建成功', 'info');

                currentQrData = url;
                currentQrSize = size;

                if (DOM.copyBtn) DOM.copyBtn.disabled = false;
                if (DOM.downloadBtn) DOM.downloadBtn.disabled = false;

                const placeholder = DOM.qrcodeWrapper?.querySelector('.qrcode-placeholder');
                if (placeholder) {
                    placeholder.style.display = 'none';
                }
                if (container) container.style.display = 'flex';
                
            } catch (e) {
                dbgLog(`generateQRCode 错误: ${e.message}`, 'error');
                dbgLog(`generateQRCode 堆栈: ${e.stack}`, 'error');
                showToast('生成二维码失败: ' + e.message, 'error');
            }
        }

        async function init() {
            dbgLog('init() 开始执行', 'info');
            
            try {
                const tab = await getCurrentTab();
                const url = tab.url || 'https://example.com';
                const title = tab.title || '未知页面';

                if (DOM.pageTitle) DOM.pageTitle.textContent = title;
                if (DOM.pageUrl) DOM.pageUrl.textContent = url;

                chrome.storage.local.get(['defaultQrSize'], function(result) {
                    if (chrome.runtime.lastError) {
                        dbgLog(`chrome.storage.local.get 错误: ${chrome.runtime.lastError.message}`, 'error');
                    }
                    
                    const size = result.defaultQrSize || 256;
                    dbgLog(`使用二维码尺寸: ${size}`, 'info');
                    
                    if (DOM.sizeSlider) DOM.sizeSlider.value = size;
                    if (DOM.sizeValue) DOM.sizeValue.textContent = size + 'px';
                    generateQRCode(url, title, size);
                });

                saveToHistory(url, title, 'page');
                
            } catch (error) {
                dbgLog(`init 错误: ${error.message}`, 'error');
                dbgLog(`init 堆栈: ${error.stack}`, 'error');
                
                if (DOM.pageTitle) DOM.pageTitle.textContent = '无法获取页面信息';
                if (DOM.pageUrl) DOM.pageUrl.textContent = error.message;
                showToast('初始化失败: ' + error.message, 'error');
            }
        }

        function saveToHistory(text, title, type) {
            dbgLog(`saveToHistory() 开始执行`, 'info');
            dbgLog(`text: ${text?.substring(0, 50)}...`, 'info');
            
            try {
                chrome.storage.local.get(['saveHistory', 'history', 'maxHistory'], function(result) {
                    if (chrome.runtime.lastError) {
                        dbgLog(`chrome.storage.local.get 错误: ${chrome.runtime.lastError.message}`, 'error');
                    }
                    
                    if (result.saveHistory === false) {
                        dbgLog('历史记录保存已禁用', 'info');
                        return;
                    }
                    
                    const maxHistory = result.maxHistory || 50;
                    let history = result.history || [];
                    
                    dbgLog(`当前历史记录数: ${history.length}`, 'info');
                    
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
                    
                    dbgLog(`添加历史记录项: ${JSON.stringify(item).substring(0, 100)}...`, 'info');
                    
                    history.unshift(item);
                    
                    if (history.length > maxHistory) {
                        dbgLog(`历史记录数超过限制(${maxHistory})，截断`, 'info');
                        history = history.slice(0, maxHistory);
                    }
                    
                    chrome.storage.local.set({ history: history }, function() {
                        if (chrome.runtime.lastError) {
                            dbgLog(`chrome.storage.local.set 错误: ${chrome.runtime.lastError.message}`, 'error');
                        } else {
                            dbgLog('历史记录已保存', 'info');
                        }
                    });
                });
            } catch (e) {
                dbgLog(`saveToHistory 错误: ${e.message}`, 'error');
            }
        }

        async function copyQRCode() {
            dbgLog('copyQRCode() 开始执行', 'info');
            
            try {
                const container = DOM.qrcodeContainer;
                if (!container) {
                    showToast('未找到二维码容器', 'error');
                    return;
                }
                
                const canvas = container.querySelector('canvas');
                if (!canvas) {
                    dbgLog('canvas 元素未找到!', 'error');
                    showToast('未找到二维码', 'error');
                    return;
                }

                dbgLog(`canvas 尺寸: ${canvas.width}x${canvas.height}`, 'info');

                try {
                    canvas.toBlob(async function(blob) {
                        dbgLog(`canvas.toBlob 返回 blob: ${blob ? 'success' : 'null'}`, 'info');
                        
                        try {
                            await navigator.clipboard.write([
                                new ClipboardItem({
                                    'image/png': blob
                                })
                            ]);
                            dbgLog('navigator.clipboard.write 成功', 'info');
                            showToast('二维码已复制到剪贴板');
                        } catch (err) {
                            dbgLog(`navigator.clipboard.write 失败: ${err.message}`, 'warning');
                            dbgLog('尝试使用备选方案...', 'info');
                            
                            const textArea = document.createElement('textarea');
                            textArea.value = currentQrData;
                            document.body.appendChild(textArea);
                            textArea.select();
                            const success = document.execCommand('copy');
                            document.body.removeChild(textArea);
                            
                            dbgLog(`document.execCommand('copy') 结果: ${success}`, 'info');
                            showToast('内容已复制到剪贴板');
                        }
                    });
                } catch (error) {
                    dbgLog(`copyQRCode 内部错误: ${error.message}`, 'error');
                    showToast('复制失败: ' + error.message, 'error');
                }
            } catch (error) {
                dbgLog(`copyQRCode 错误: ${error.message}`, 'error');
                showToast('复制失败: ' + error.message, 'error');
            }
        }

        function downloadQRCode() {
            dbgLog('downloadQRCode() 开始执行', 'info');
            
            try {
                const container = DOM.qrcodeContainer;
                if (!container) {
                    showToast('未找到二维码容器', 'error');
                    return;
                }
                
                const canvas = container.querySelector('canvas');
                if (!canvas) {
                    dbgLog('canvas 元素未找到!', 'error');
                    showToast('未找到二维码', 'error');
                    return;
                }

                const link = document.createElement('a');
                link.download = 'qrcode-' + Date.now() + '.png';
                link.href = canvas.toDataURL('image/png');
                dbgLog(`下载链接创建成功，href 长度: ${link.href.length}`, 'info');
                link.click();
                showToast('二维码已下载');
            } catch (e) {
                dbgLog(`downloadQRCode 错误: ${e.message}`, 'error');
                showToast('下载失败: ' + e.message, 'error');
            }
        }

        function handleSizeChange() {
            dbgLog('handleSizeChange() 开始执行', 'info');
            
            try {
                const size = parseInt(DOM.sizeSlider ? DOM.sizeSlider.value : 256);
                dbgLog(`新尺寸: ${size}`, 'info');
                
                if (DOM.sizeValue) DOM.sizeValue.textContent = size + 'px';
                
                if (currentQrData) {
                    dbgLog(`重新生成二维码`, 'info');
                    generateQRCode(currentQrData, '', size);
                }
            } catch (e) {
                dbgLog(`handleSizeChange 错误: ${e.message}`, 'error');
            }
        }

        function openOptionsPage() {
            dbgLog('openOptionsPage() 开始执行', 'info');
            
            try {
                if (chrome.runtime.openOptionsPage) {
                    dbgLog('使用 chrome.runtime.openOptionsPage', 'info');
                    chrome.runtime.openOptionsPage();
                } else {
                    dbgLog('使用 window.open 备用方案', 'info');
                    window.open(chrome.runtime.getURL('options.html'));
                }
            } catch (e) {
                dbgLog(`openOptionsPage 错误: ${e.message}`, 'error');
            }
        }

        dbgLog('正在绑定事件监听器...', 'info');

        if (DOM.themeToggle) {
            DOM.themeToggle.addEventListener('click', toggleTheme);
            dbgLog('themeToggle 事件绑定成功', 'info');
        } else {
            dbgLog('themeToggle 元素未找到', 'warning');
        }

        if (DOM.settingsBtn) {
            DOM.settingsBtn.addEventListener('click', openOptionsPage);
            dbgLog('settingsBtn 事件绑定成功', 'info');
        } else {
            dbgLog('settingsBtn 元素未找到', 'warning');
        }

        if (DOM.copyBtn) {
            DOM.copyBtn.addEventListener('click', copyQRCode);
            dbgLog('copyBtn 事件绑定成功', 'info');
        } else {
            dbgLog('copyBtn 元素未找到', 'warning');
        }

        if (DOM.downloadBtn) {
            DOM.downloadBtn.addEventListener('click', downloadQRCode);
            dbgLog('downloadBtn 事件绑定成功', 'info');
        } else {
            dbgLog('downloadBtn 元素未找到', 'warning');
        }

        if (DOM.sizeSlider) {
            DOM.sizeSlider.addEventListener('input', handleSizeChange);
            dbgLog('sizeSlider 事件绑定成功', 'info');
        } else {
            dbgLog('sizeSlider 元素未找到', 'warning');
        }

        if (DOM.openOptions) {
            DOM.openOptions.addEventListener('click', openOptionsPage);
            dbgLog('openOptions 事件绑定成功', 'info');
        } else {
            dbgLog('openOptions 元素未找到', 'warning');
        }

        dbgLog('所有事件监听器绑定完成', 'info');

        document.addEventListener('DOMContentLoaded', function() {
            dbgLog('DOMContentLoaded 事件触发', 'info');
            
            try {
                initTheme();
                init();
            } catch (e) {
                dbgLog(`DOMContentLoaded 错误: ${e.message}`, 'error');
                dbgLog(`DOMContentLoaded 堆栈: ${e.stack}`, 'error');
            }
        });

        if (document.readyState === 'complete' || document.readyState === 'interactive') {
            dbgLog(`document.readyState = ${document.readyState}，立即执行初始化`, 'info');
            initTheme();
            init();
        }

        dbgLog('popup.js 执行完成', 'info');

    } catch (e) {
        dbgLog(`popup.js 全局错误: ${e.message}`, 'error');
        dbgLog(`popup.js 全局堆栈: ${e.stack}`, 'error');
        
        console.error('[popup.js] FATAL ERROR:', e);
    }
})();
