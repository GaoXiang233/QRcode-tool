(function() {
    'use strict';

    const DEBUG = true;
    
    function dbgLog(message, type = 'info') {
        if (DEBUG && typeof window.debugLog === 'function') {
            window.debugLog('[options.js] ' + message, type);
        } else {
            if (type === 'error') {
                console.error('[options.js]', message);
            } else if (type === 'warning') {
                console.warn('[options.js]', message);
            } else {
                console.log('[options.js]', message);
            }
        }
    }

    dbgLog('开始执行 options.js', 'info');

    let qrCodeInstance = null;
    let currentScanResult = '';

    try {
        dbgLog('正在检查依赖库...', 'info');
        
        if (typeof QRCode === 'undefined') {
            dbgLog('QRCode 库未定义!', 'error');
            if (typeof window.showToast === 'function') {
                window.showToast('错误: QRCode 库未加载', 'error');
            }
        } else {
            dbgLog('QRCode 库已加载 ✓', 'info');
        }

        if (typeof jsQR === 'undefined') {
            dbgLog('jsQR 库未定义! 扫码功能将不可用', 'warning');
        } else {
            dbgLog('jsQR 库已加载 ✓', 'info');
        }

        dbgLog('正在获取 DOM 元素...', 'info');

        const DOM = {
            themeToggle: document.getElementById('themeToggle'),
            tabBtns: document.querySelectorAll('.tab-btn'),
            tabContents: document.querySelectorAll('.tab-content'),
            
            qrText: document.getElementById('qrText'),
            generateBtn: document.getElementById('generateBtn'),
            fgColor: document.getElementById('fgColor'),
            bgColor: document.getElementById('bgColor'),
            fgColorHex: document.getElementById('fgColorHex'),
            bgColorHex: document.getElementById('bgColorHex'),
            resetColors: document.getElementById('resetColors'),
            optionsSizeSlider: document.getElementById('optionsSizeSlider'),
            optionsSizeValue: document.getElementById('optionsSizeValue'),
            optionsQrcodeContainer: document.getElementById('optionsQrcodeContainer'),
            optionsCopyBtn: document.getElementById('optionsCopyBtn'),
            optionsDownloadBtn: document.getElementById('optionsDownloadBtn'),
            
            quickActions: document.querySelectorAll('.quick-action'),
            
            uploadZone: document.getElementById('uploadZone'),
            fileInput: document.getElementById('fileInput'),
            scanPreview: document.getElementById('scanPreview'),
            previewImage: document.getElementById('previewImage'),
            scanResult: document.getElementById('scanResult'),
            scanError: document.getElementById('scanError'),
            scanErrorText: document.getElementById('scanErrorText'),
            copyScanResult: document.getElementById('copyScanResult'),
            generateFromResult: document.getElementById('generateFromResult'),
            
            historyEmpty: document.getElementById('historyEmpty'),
            historyList: document.getElementById('historyList'),
            clearHistory: document.getElementById('clearHistory'),
            
            darkModeToggle: document.getElementById('darkModeToggle'),
            systemThemeToggle: document.getElementById('systemThemeToggle'),
            saveHistoryToggle: document.getElementById('saveHistoryToggle'),
            
            toast: document.getElementById('toast')
        };

        dbgLog('DOM 元素获取完成', 'info');
        dbgLog(`tabBtns: ${DOM.tabBtns.length}, tabContents: ${DOM.tabContents.length}`, 'info');
        dbgLog(`quickActions: ${DOM.quickActions.length}`, 'info');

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
                chrome.storage.local.get(['theme', 'systemTheme'], function(result) {
                    dbgLog(`chrome.storage.local.get 返回: ${JSON.stringify(result)}`, 'info');
                    
                    if (result.systemTheme) {
                        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                        dbgLog(`系统主题: ${prefersDark ? '深色' : '浅色'}`, 'info');
                        setTheme(prefersDark ? 'dark' : 'light');
                        if (DOM.systemThemeToggle) {
                            DOM.systemThemeToggle.classList.add('active');
                        }
                    } else {
                        const theme = result.theme || 'light';
                        dbgLog(`使用存储的主题: ${theme}`, 'info');
                        setTheme(theme);
                    }
                });

                window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(e) {
                    dbgLog(`系统主题变化: ${e.matches ? '深色' : '浅色'}`, 'info');
                    chrome.storage.local.get(['systemTheme'], function(result) {
                        if (result.systemTheme) {
                            setTheme(e.matches ? 'dark' : 'light');
                        }
                    });
                });
            } catch (e) {
                dbgLog(`initTheme 错误: ${e.message}`, 'error');
                dbgLog(`initTheme 堆栈: ${e.stack}`, 'error');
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
                
                if (DOM.darkModeToggle) {
                    if (theme === 'dark') {
                        DOM.darkModeToggle.classList.add('active');
                    } else {
                        DOM.darkModeToggle.classList.remove('active');
                    }
                }
            } catch (e) {
                dbgLog(`setTheme 错误: ${e.message}`, 'error');
            }
        }

        function toggleTheme() {
            dbgLog('toggleTheme()', 'info');
            
            const isDark = document.body.classList.contains('theme-dark');
            setTheme(isDark ? 'light' : 'dark');
            chrome.storage.local.set({ systemTheme: false });
            if (DOM.systemThemeToggle) {
                DOM.systemThemeToggle.classList.remove('active');
            }
        }

        function switchTab(tabName) {
            dbgLog(`switchTab(${tabName})`, 'info');
            
            try {
                DOM.tabBtns.forEach(btn => {
                    if (btn.dataset.tab === tabName) {
                        btn.classList.add('active');
                    } else {
                        btn.classList.remove('active');
                    }
                });

                DOM.tabContents.forEach(content => {
                    if (content.id === 'tab-' + tabName) {
                        content.classList.add('active');
                    } else {
                        content.classList.remove('active');
                    }
                });
            } catch (e) {
                dbgLog(`switchTab 错误: ${e.message}`, 'error');
            }
        }

        function generateQRCode() {
            dbgLog('generateQRCode() 开始执行', 'info');
            
            try {
                const text = DOM.qrText ? DOM.qrText.value.trim() : '';
                dbgLog(`输入文本长度: ${text.length}`, 'info');
                
                if (!text) {
                    showToast('请输入要生成二维码的内容', 'error');
                    return;
                }

                if (typeof QRCode === 'undefined') {
                    dbgLog('QRCode 库未加载，无法生成二维码!', 'error');
                    showToast('错误: QRCode 库未加载', 'error');
                    return;
                }

                const size = parseInt(DOM.optionsSizeSlider ? DOM.optionsSizeSlider.value : 256);
                const colorDark = DOM.fgColor ? DOM.fgColor.value : '#000000';
                const colorLight = DOM.bgColor ? DOM.bgColor.value : '#ffffff';

                dbgLog(`尺寸: ${size}, 前景色: ${colorDark}, 背景色: ${colorLight}`, 'info');

                const container = DOM.optionsQrcodeContainer;
                if (!container) {
                    dbgLog('optionsQrcodeContainer 元素未找到!', 'error');
                    showToast('错误: 无法找到二维码容器', 'error');
                    return;
                }
                
                container.innerHTML = '';

                dbgLog('正在创建 QRCode 实例...', 'info');
                qrCodeInstance = new QRCode(container, {
                    text: text,
                    width: size,
                    height: size,
                    colorDark: colorDark,
                    colorLight: colorLight,
                    correctLevel: QRCode.CorrectLevel.H
                });

                dbgLog('QRCode 实例创建成功', 'info');

                if (DOM.optionsCopyBtn) DOM.optionsCopyBtn.disabled = false;
                if (DOM.optionsDownloadBtn) DOM.optionsDownloadBtn.disabled = false;

                saveToHistory(text, 'custom', size, colorDark, colorLight);
                showToast('二维码已生成');
            } catch (e) {
                dbgLog(`generateQRCode 错误: ${e.message}`, 'error');
                dbgLog(`generateQRCode 堆栈: ${e.stack}`, 'error');
                showToast('生成二维码失败: ' + e.message, 'error');
            }
        }

        function saveToHistory(text, type, size, colorDark, colorLight) {
            dbgLog(`saveToHistory() 开始执行`, 'info');
            
            try {
                chrome.storage.local.get(['saveHistory', 'history', 'maxHistory'], function(result) {
                    dbgLog(`storage.get 返回: saveHistory=${result.saveHistory}, maxHistory=${result.maxHistory}`, 'info');
                    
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
                        type: type,
                        timestamp: Date.now(),
                        size: size || 256,
                        colorDark: colorDark || '#000000',
                        colorLight: colorLight || '#ffffff'
                    };
                    
                    dbgLog(`添加历史记录项: ${JSON.stringify(item).substring(0, 100)}...`, 'info');
                    
                    history.unshift(item);
                    
                    if (history.length > maxHistory) {
                        dbgLog(`历史记录数超过限制(${maxHistory})，截断`, 'info');
                        history = history.slice(0, maxHistory);
                    }
                    
                    chrome.storage.local.set({ history: history }, function() {
                        if (chrome.runtime.lastError) {
                            dbgLog(`storage.set 错误: ${chrome.runtime.lastError.message}`, 'error');
                        } else {
                            dbgLog('历史记录已保存', 'info');
                            renderHistory();
                        }
                    });
                });
            } catch (e) {
                dbgLog(`saveToHistory 错误: ${e.message}`, 'error');
            }
        }

        function copyOptionsQRCode() {
            dbgLog('copyOptionsQRCode() 开始执行', 'info');
            
            try {
                const container = DOM.optionsQrcodeContainer;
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
                        textArea.value = DOM.qrText ? DOM.qrText.value : '';
                        document.body.appendChild(textArea);
                        textArea.select();
                        const success = document.execCommand('copy');
                        document.body.removeChild(textArea);
                        
                        dbgLog(`document.execCommand('copy') 结果: ${success}`, 'info');
                        showToast('内容已复制到剪贴板');
                    }
                });
            } catch (e) {
                dbgLog(`copyOptionsQRCode 错误: ${e.message}`, 'error');
                showToast('复制失败: ' + e.message, 'error');
            }
        }

        function downloadOptionsQRCode() {
            dbgLog('downloadOptionsQRCode() 开始执行', 'info');
            
            try {
                const container = DOM.optionsQrcodeContainer;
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
                dbgLog(`downloadOptionsQRCode 错误: ${e.message}`, 'error');
                showToast('下载失败: ' + e.message, 'error');
            }
        }

        function updateColorHex(colorInput, hexElement) {
            if (colorInput && hexElement) {
                hexElement.textContent = colorInput.value;
                dbgLog(`颜色更新: ${colorInput.value}`, 'info');
            }
        }

        function resetColorsToDefault() {
            dbgLog('resetColorsToDefault()', 'info');
            
            if (DOM.fgColor) DOM.fgColor.value = '#000000';
            if (DOM.bgColor) DOM.bgColor.value = '#ffffff';
            if (DOM.fgColorHex) DOM.fgColorHex.textContent = '#000000';
            if (DOM.bgColorHex) DOM.bgColorHex.textContent = '#ffffff';
        }

        function handleQuickAction(text) {
            dbgLog(`handleQuickAction: "${text}"`, 'info');
            
            if (DOM.qrText) {
                DOM.qrText.value = text;
                DOM.qrText.focus();
            }
        }

        function handleFileUpload(file) {
            dbgLog('handleFileUpload() 开始执行', 'info');
            
            try {
                if (!file) {
                    dbgLog('file 为空!', 'error');
                    showToast('请选择图片文件', 'error');
                    return;
                }
                
                dbgLog(`文件: ${file.name}, 类型: ${file.type}, 大小: ${file.size} bytes`, 'info');
                
                if (!file.type.startsWith('image/')) {
                    dbgLog(`不支持的文件类型: ${file.type}`, 'error');
                    showToast('请选择图片文件', 'error');
                    return;
                }

                if (typeof jsQR === 'undefined') {
                    dbgLog('jsQR 库未加载!', 'error');
                    showToast('错误: 扫码库未加载，请刷新页面重试', 'error');
                    return;
                }

                const reader = new FileReader();
                
                reader.onload = function(e) {
                    dbgLog('FileReader.onload 触发', 'info');
                    
                    const img = new Image();
                    img.onload = function() {
                        dbgLog(`图片加载完成，尺寸: ${img.width}x${img.height}`, 'info');
                        
                        if (DOM.previewImage) {
                            DOM.previewImage.src = e.target.result;
                        }
                        
                        try {
                            const canvas = document.createElement('canvas');
                            const ctx = canvas.getContext('2d');
                            canvas.width = img.width;
                            canvas.height = img.height;
                            ctx.drawImage(img, 0, 0);
                            
                            dbgLog('正在获取 ImageData...', 'info');
                            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                            dbgLog(`ImageData 获取成功，尺寸: ${imageData.width}x${imageData.height}`, 'info');
                            
                            dbgLog('正在调用 jsQR 识别二维码...', 'info');
                            const code = jsQR(imageData.data, imageData.width, imageData.height, {
                                inversionAttempts: 'dontInvert'
                            });

                            if (code) {
                                dbgLog(`二维码识别成功! 数据长度: ${code.data.length}`, 'info');
                                dbgLog(`识别数据: ${code.data.substring(0, 100)}${code.data.length > 100 ? '...' : ''}`, 'info');
                                
                                currentScanResult = code.data;
                                if (DOM.scanResult) DOM.scanResult.textContent = code.data;
                                if (DOM.scanPreview) DOM.scanPreview.classList.add('show');
                                if (DOM.scanError) DOM.scanError.classList.remove('show');
                                showToast('识别成功');
                            } else {
                                dbgLog('第一次识别失败，尝试反转颜色...', 'warning');
                                
                                const codeInverted = jsQR(imageData.data, imageData.width, imageData.height, {
                                    inversionAttempts: 'onlyInvert'
                                });
                                
                                if (codeInverted) {
                                    dbgLog('反转颜色后识别成功!', 'info');
                                    
                                    currentScanResult = codeInverted.data;
                                    if (DOM.scanResult) DOM.scanResult.textContent = codeInverted.data;
                                    if (DOM.scanPreview) DOM.scanPreview.classList.add('show');
                                    if (DOM.scanError) DOM.scanError.classList.remove('show');
                                    showToast('识别成功');
                                } else {
                                    dbgLog('所有识别尝试都失败了', 'error');
                                    
                                    if (DOM.scanErrorText) DOM.scanErrorText.textContent = '未能识别二维码，请尝试其他图片';
                                    if (DOM.scanError) DOM.scanError.classList.add('show');
                                    if (DOM.scanPreview) DOM.scanPreview.classList.remove('show');
                                    showToast('识别失败', 'error');
                                }
                            }
                        } catch (e) {
                            dbgLog(`图片处理错误: ${e.message}`, 'error');
                            dbgLog(`图片处理堆栈: ${e.stack}`, 'error');
                            showToast('图片处理失败: ' + e.message, 'error');
                        }
                    };
                    img.onerror = function() {
                        dbgLog('图片加载失败!', 'error');
                        showToast('图片加载失败', 'error');
                    };
                    img.src = e.target.result;
                };
                
                reader.onerror = function() {
                    dbgLog('FileReader 错误!', 'error');
                    showToast('文件读取失败', 'error');
                };
                
                dbgLog('正在调用 FileReader.readAsDataURL...', 'info');
                reader.readAsDataURL(file);
            } catch (e) {
                dbgLog(`handleFileUpload 错误: ${e.message}`, 'error');
                showToast('处理失败: ' + e.message, 'error');
            }
        }

        function copyScanResultData() {
            dbgLog('copyScanResultData() 开始执行', 'info');
            
            try {
                if (!currentScanResult) {
                    showToast('没有可复制的内容', 'error');
                    return;
                }

                dbgLog(`要复制的内容长度: ${currentScanResult.length}`, 'info');

                navigator.clipboard.writeText(currentScanResult).then(function() {
                    dbgLog('navigator.clipboard.writeText 成功', 'info');
                    showToast('内容已复制到剪贴板');
                }).catch(function(err) {
                    dbgLog(`navigator.clipboard.writeText 失败: ${err.message}`, 'warning');
                    dbgLog('尝试使用备选方案...', 'info');
                    
                    const textArea = document.createElement('textarea');
                    textArea.value = currentScanResult;
                    document.body.appendChild(textArea);
                    textArea.select();
                    const success = document.execCommand('copy');
                    document.body.removeChild(textArea);
                    
                    dbgLog(`document.execCommand('copy') 结果: ${success}`, 'info');
                    showToast('内容已复制到剪贴板');
                });
            } catch (e) {
                dbgLog(`copyScanResultData 错误: ${e.message}`, 'error');
                showToast('复制失败: ' + e.message, 'error');
            }
        }

        function generateFromScanResult() {
            dbgLog('generateFromScanResult() 开始执行', 'info');
            
            try {
                if (!currentScanResult) {
                    showToast('没有可生成的内容', 'error');
                    return;
                }

                dbgLog(`要生成的内容: ${currentScanResult.substring(0, 100)}...`, 'info');

                if (DOM.qrText) DOM.qrText.value = currentScanResult;
                switchTab('generate');
                generateQRCode();
            } catch (e) {
                dbgLog(`generateFromScanResult 错误: ${e.message}`, 'error');
                showToast('生成失败: ' + e.message, 'error');
            }
        }

        function renderHistory() {
            dbgLog('renderHistory() 开始执行', 'info');
            
            try {
                chrome.storage.local.get(['history'], function(result) {
                    const history = result.history || [];
                    dbgLog(`历史记录数: ${history.length}`, 'info');
                    
                    if (!DOM.historyEmpty || !DOM.historyList) {
                        dbgLog('historyEmpty 或 historyList 元素未找到!', 'error');
                        return;
                    }
                    
                    if (history.length === 0) {
                        DOM.historyEmpty.style.display = 'flex';
                        DOM.historyList.style.display = 'none';
                        dbgLog('显示空状态', 'info');
                        return;
                    }

                    DOM.historyEmpty.style.display = 'none';
                    DOM.historyList.style.display = 'grid';
                    DOM.historyList.innerHTML = '';

                    history.forEach(function(item, index) {
                        const div = document.createElement('div');
                        div.className = 'history-item';
                        div.innerHTML = `
                            <div class="history-item-qrcode" id="history-qr-${index}"></div>
                            <div class="history-item-content">
                                <div class="history-item-text">${escapeHtml(item.text)}</div>
                                <div class="history-item-time">${formatTime(item.timestamp)}</div>
                                <span class="history-item-type">${item.type === 'page' ? '页面' : '自定义'}</span>
                            </div>
                            <div class="history-item-actions">
                                <button class="use-item-btn" data-index="${index}">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <polygon points="5 3 19 12 5 21 5 3"></polygon>
                                    </svg>
                                    使用
                                </button>
                                <button class="delete-item-btn" data-index="${index}">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                    </svg>
                                    删除
                                </button>
                            </div>
                        `;
                        DOM.historyList.appendChild(div);

                        setTimeout(function() {
                            const qrContainer = document.getElementById('history-qr-' + index);
                            if (qrContainer && typeof QRCode !== 'undefined') {
                                try {
                                    new QRCode(qrContainer, {
                                        text: item.text,
                                        width: 64,
                                        height: 64,
                                        colorDark: item.colorDark || '#000000',
                                        colorLight: item.colorLight || '#ffffff',
                                        correctLevel: QRCode.CorrectLevel.L
                                    });
                                } catch (e) {
                                    dbgLog(`历史项 ${index} 二维码生成失败: ${e.message}`, 'error');
                                }
                            }
                        }, 0);
                    });

                    document.querySelectorAll('.use-item-btn').forEach(function(btn) {
                        btn.addEventListener('click', function() {
                            const index = parseInt(this.dataset.index);
                            dbgLog(`使用历史项: ${index}`, 'info');
                            
                            const item = history[index];
                            if (DOM.qrText) DOM.qrText.value = item.text;
                            if (DOM.optionsSizeSlider) {
                                DOM.optionsSizeSlider.value = item.size || 256;
                            }
                            if (DOM.optionsSizeValue) {
                                DOM.optionsSizeValue.textContent = (item.size || 256) + 'px';
                            }
                            if (DOM.fgColor && item.colorDark) DOM.fgColor.value = item.colorDark;
                            if (DOM.bgColor && item.colorLight) DOM.bgColor.value = item.colorLight;
                            if (DOM.fgColorHex && item.colorDark) DOM.fgColorHex.textContent = item.colorDark;
                            if (DOM.bgColorHex && item.colorLight) DOM.bgColorHex.textContent = item.colorLight;
                            switchTab('generate');
                            generateQRCode();
                        });
                    });

                    document.querySelectorAll('.delete-item-btn').forEach(function(btn) {
                        btn.addEventListener('click', function() {
                            const index = parseInt(this.dataset.index);
                            dbgLog(`删除历史项: ${index}`, 'info');
                            deleteHistoryItem(index);
                        });
                    });
                });
            } catch (e) {
                dbgLog(`renderHistory 错误: ${e.message}`, 'error');
            }
        }

        function deleteHistoryItem(index) {
            dbgLog(`deleteHistoryItem(${index})`, 'info');
            
            try {
                chrome.storage.local.get(['history'], function(result) {
                    let history = result.history || [];
                    history.splice(index, 1);
                    chrome.storage.local.set({ history: history }, function() {
                        if (chrome.runtime.lastError) {
                            dbgLog(`storage.set 错误: ${chrome.runtime.lastError.message}`, 'error');
                        } else {
                            dbgLog('历史项已删除', 'info');
                            renderHistory();
                            showToast('已删除');
                        }
                    });
                });
            } catch (e) {
                dbgLog(`deleteHistoryItem 错误: ${e.message}`, 'error');
            }
        }

        function clearAllHistory() {
            dbgLog('clearAllHistory()', 'info');
            
            try {
                if (confirm('确定要清空所有历史记录吗？')) {
                    chrome.storage.local.set({ history: [] }, function() {
                        if (chrome.runtime.lastError) {
                            dbgLog(`storage.set 错误: ${chrome.runtime.lastError.message}`, 'error');
                        } else {
                            dbgLog('所有历史记录已清空', 'info');
                            renderHistory();
                            showToast('历史记录已清空');
                        }
                    });
                }
            } catch (e) {
                dbgLog(`clearAllHistory 错误: ${e.message}`, 'error');
            }
        }

        function escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }

        function formatTime(timestamp) {
            const date = new Date(timestamp);
            const now = new Date();
            const diff = now - date;
            
            if (diff < 60000) return '刚刚';
            if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
            if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前';
            if (diff < 604800000) return Math.floor(diff / 86400000) + ' 天前';
            
            return date.toLocaleDateString('zh-CN', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        }

        function toggleElement(element) {
            if (!element) return;
            
            element.classList.toggle('active');
            const isActive = element.classList.contains('active');
            
            dbgLog(`toggleElement: isActive=${isActive}`, 'info');
            
            if (element === DOM.darkModeToggle) {
                setTheme(isActive ? 'dark' : 'light');
                chrome.storage.local.set({ systemTheme: false });
                if (DOM.systemThemeToggle) {
                    DOM.systemThemeToggle.classList.remove('active');
                }
            } else if (element === DOM.systemThemeToggle) {
                chrome.storage.local.set({ systemTheme: isActive });
                if (isActive) {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                    setTheme(prefersDark ? 'dark' : 'light');
                }
            } else if (element === DOM.saveHistoryToggle) {
                chrome.storage.local.set({ saveHistory: isActive });
            }
        }

        dbgLog('正在绑定事件监听器...', 'info');

        if (DOM.themeToggle) {
            DOM.themeToggle.addEventListener('click', toggleTheme);
            dbgLog('themeToggle 事件绑定成功', 'info');
        } else {
            dbgLog('themeToggle 元素未找到', 'warning');
        }

        if (DOM.tabBtns && DOM.tabBtns.length > 0) {
            DOM.tabBtns.forEach(btn => {
                btn.addEventListener('click', function() {
                    switchTab(this.dataset.tab);
                });
            });
            dbgLog(`tabBtns 事件绑定成功 (${DOM.tabBtns.length} 个)`, 'info');
        } else {
            dbgLog('tabBtns 为空', 'warning');
        }

        if (DOM.generateBtn) {
            DOM.generateBtn.addEventListener('click', generateQRCode);
            dbgLog('generateBtn 事件绑定成功', 'info');
        } else {
            dbgLog('generateBtn 元素未找到', 'warning');
        }

        if (DOM.optionsCopyBtn) {
            DOM.optionsCopyBtn.addEventListener('click', copyOptionsQRCode);
            dbgLog('optionsCopyBtn 事件绑定成功', 'info');
        }

        if (DOM.optionsDownloadBtn) {
            DOM.optionsDownloadBtn.addEventListener('click', downloadOptionsQRCode);
            dbgLog('optionsDownloadBtn 事件绑定成功', 'info');
        }

        if (DOM.fgColor) {
            DOM.fgColor.addEventListener('input', function() {
                updateColorHex(this, DOM.fgColorHex);
            });
            dbgLog('fgColor 事件绑定成功', 'info');
        }

        if (DOM.bgColor) {
            DOM.bgColor.addEventListener('input', function() {
                updateColorHex(this, DOM.bgColorHex);
            });
            dbgLog('bgColor 事件绑定成功', 'info');
        }

        if (DOM.resetColors) {
            DOM.resetColors.addEventListener('click', resetColorsToDefault);
            dbgLog('resetColors 事件绑定成功', 'info');
        }

        if (DOM.optionsSizeSlider) {
            DOM.optionsSizeSlider.addEventListener('input', function() {
                if (DOM.optionsSizeValue) {
                    DOM.optionsSizeValue.textContent = this.value + 'px';
                }
            });
            dbgLog('optionsSizeSlider 事件绑定成功', 'info');
        }

        if (DOM.quickActions && DOM.quickActions.length > 0) {
            DOM.quickActions.forEach(btn => {
                btn.addEventListener('click', function() {
                    handleQuickAction(this.dataset.text);
                });
            });
            dbgLog(`quickActions 事件绑定成功 (${DOM.quickActions.length} 个)`, 'info');
        }

        if (DOM.uploadZone) {
            DOM.uploadZone.addEventListener('click', function() {
                dbgLog('uploadZone.click 触发', 'info');
                if (DOM.fileInput) {
                    DOM.fileInput.click();
                }
            });

            DOM.uploadZone.addEventListener('dragover', function(e) {
                e.preventDefault();
                this.classList.add('dragover');
            });

            DOM.uploadZone.addEventListener('dragleave', function(e) {
                e.preventDefault();
                this.classList.remove('dragover');
            });

            DOM.uploadZone.addEventListener('drop', function(e) {
                e.preventDefault();
                this.classList.remove('dragover');
                const files = e.dataTransfer.files;
                dbgLog(`uploadZone.drop 触发，文件数: ${files.length}`, 'info');
                if (files.length > 0) {
                    handleFileUpload(files[0]);
                }
            });
            dbgLog('uploadZone 事件绑定成功', 'info');
        }

        if (DOM.fileInput) {
            DOM.fileInput.addEventListener('change', function(e) {
                dbgLog(`fileInput.change 触发，文件数: ${this.files.length}`, 'info');
                if (this.files.length > 0) {
                    handleFileUpload(this.files[0]);
                }
            });
            dbgLog('fileInput 事件绑定成功', 'info');
        }

        if (DOM.copyScanResult) {
            DOM.copyScanResult.addEventListener('click', copyScanResultData);
            dbgLog('copyScanResult 事件绑定成功', 'info');
        }

        if (DOM.generateFromResult) {
            DOM.generateFromResult.addEventListener('click', generateFromScanResult);
            dbgLog('generateFromResult 事件绑定成功', 'info');
        }

        if (DOM.clearHistory) {
            DOM.clearHistory.addEventListener('click', clearAllHistory);
            dbgLog('clearHistory 事件绑定成功', 'info');
        }

        if (DOM.darkModeToggle) {
            DOM.darkModeToggle.addEventListener('click', function() {
                toggleElement(this);
            });
            dbgLog('darkModeToggle 事件绑定成功', 'info');
        }

        if (DOM.systemThemeToggle) {
            DOM.systemThemeToggle.addEventListener('click', function() {
                toggleElement(this);
            });
            dbgLog('systemThemeToggle 事件绑定成功', 'info');
        }

        if (DOM.saveHistoryToggle) {
            DOM.saveHistoryToggle.addEventListener('click', function() {
                toggleElement(this);
            });
            dbgLog('saveHistoryToggle 事件绑定成功', 'info');
        }

        dbgLog('所有事件监听器绑定完成', 'info');

        document.addEventListener('DOMContentLoaded', function() {
            dbgLog('DOMContentLoaded 事件触发', 'info');
            
            try {
                initTheme();
                renderHistory();
                
                chrome.storage.local.get(['saveHistory'], function(result) {
                    dbgLog(`saveHistory 设置: ${result.saveHistory}`, 'info');
                    if (result.saveHistory === false && DOM.saveHistoryToggle) {
                        DOM.saveHistoryToggle.classList.remove('active');
                    }
                });
            } catch (e) {
                dbgLog(`DOMContentLoaded 错误: ${e.message}`, 'error');
                dbgLog(`DOMContentLoaded 堆栈: ${e.stack}`, 'error');
            }
        });

        if (document.readyState === 'complete' || document.readyState === 'interactive') {
            dbgLog(`document.readyState = ${document.readyState}，立即执行初始化`, 'info');
            initTheme();
            renderHistory();
        }

        dbgLog('options.js 执行完成', 'info');

    } catch (e) {
        dbgLog(`options.js 全局错误: ${e.message}`, 'error');
        dbgLog(`options.js 全局堆栈: ${e.stack}`, 'error');
        
        if (typeof window.showDebugPanel === 'function') {
            window.showDebugPanel();
        }
    }
})();
