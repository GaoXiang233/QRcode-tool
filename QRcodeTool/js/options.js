(function() {
    'use strict';

    let qrCodeInstance = null;
    let currentScanResult = '';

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
        chrome.storage.local.get(['theme', 'systemTheme'], function(result) {
            if (result.systemTheme) {
                const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                setTheme(prefersDark ? 'dark' : 'light');
                if (DOM.systemThemeToggle) {
                    DOM.systemThemeToggle.classList.add('active');
                }
            } else {
                const theme = result.theme || 'light';
                setTheme(theme);
            }
        });

        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(e) {
            chrome.storage.local.get(['systemTheme'], function(result) {
                if (result.systemTheme) {
                    setTheme(e.matches ? 'dark' : 'light');
                }
            });
        });
    }

    function setTheme(theme) {
        document.body.classList.remove('theme-light', 'theme-dark');
        document.body.classList.add('theme-' + theme);
        chrome.storage.local.set({ theme: theme });
        
        if (DOM.darkModeToggle) {
            if (theme === 'dark') {
                DOM.darkModeToggle.classList.add('active');
            } else {
                DOM.darkModeToggle.classList.remove('active');
            }
        }
    }

    function toggleTheme() {
        const isDark = document.body.classList.contains('theme-dark');
        setTheme(isDark ? 'light' : 'dark');
        chrome.storage.local.set({ systemTheme: false });
        if (DOM.systemThemeToggle) {
            DOM.systemThemeToggle.classList.remove('active');
        }
    }

    function switchTab(tabName) {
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
    }

    function generateQRCode() {
        const text = DOM.qrText.value.trim();
        if (!text) {
            showToast('请输入要生成二维码的内容', 'error');
            return;
        }

        const size = parseInt(DOM.optionsSizeSlider.value);
        const colorDark = DOM.fgColor.value;
        const colorLight = DOM.bgColor.value;

        const container = DOM.optionsQrcodeContainer;
        container.innerHTML = '';

        qrCodeInstance = new QRCode(container, {
            text: text,
            width: size,
            height: size,
            colorDark: colorDark,
            colorLight: colorLight,
            correctLevel: QRCode.CorrectLevel.H
        });

        DOM.optionsCopyBtn.disabled = false;
        DOM.optionsDownloadBtn.disabled = false;

        saveToHistory(text, 'custom', size, colorDark, colorLight);
        showToast('二维码已生成');
    }

    function saveToHistory(text, type, size, colorDark, colorLight) {
        chrome.storage.local.get(['saveHistory', 'history', 'maxHistory'], function(result) {
            if (result.saveHistory === false) return;
            
            const maxHistory = result.maxHistory || 50;
            let history = result.history || [];
            
            history = history.filter(item => item.text !== text);
            
            const item = {
                text: text,
                type: type,
                timestamp: Date.now(),
                size: size || 256,
                colorDark: colorDark || '#000000',
                colorLight: colorLight || '#ffffff'
            };
            
            history.unshift(item);
            
            if (history.length > maxHistory) {
                history = history.slice(0, maxHistory);
            }
            
            chrome.storage.local.set({ history: history }, function() {
                renderHistory();
            });
        });
    }

    function copyOptionsQRCode() {
        const canvas = DOM.optionsQrcodeContainer.querySelector('canvas');
        if (!canvas) {
            showToast('未找到二维码', 'error');
            return;
        }

        canvas.toBlob(async function(blob) {
            try {
                await navigator.clipboard.write([
                    new ClipboardItem({
                        'image/png': blob
                    })
                ]);
                showToast('二维码已复制到剪贴板');
            } catch (err) {
                const textArea = document.createElement('textarea');
                textArea.value = DOM.qrText.value;
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
                showToast('内容已复制到剪贴板');
            }
        });
    }

    function downloadOptionsQRCode() {
        const canvas = DOM.optionsQrcodeContainer.querySelector('canvas');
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

    function updateColorHex(colorInput, hexElement) {
        hexElement.textContent = colorInput.value;
    }

    function resetColorsToDefault() {
        DOM.fgColor.value = '#000000';
        DOM.bgColor.value = '#ffffff';
        DOM.fgColorHex.textContent = '#000000';
        DOM.bgColorHex.textContent = '#ffffff';
    }

    function handleQuickAction(text) {
        DOM.qrText.value = text;
        DOM.qrText.focus();
    }

    function handleFileUpload(file) {
        if (!file || !file.type.startsWith('image/')) {
            showToast('请选择图片文件', 'error');
            return;
        }

        const reader = new FileReader();
        reader.onload = function(e) {
            const img = new Image();
            img.onload = function() {
                DOM.previewImage.src = e.target.result;
                
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.width = img.width;
                canvas.height = img.height;
                ctx.drawImage(img, 0, 0);
                
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imageData.data, imageData.width, imageData.height, {
                    inversionAttempts: 'dontInvert'
                });

                if (code) {
                    currentScanResult = code.data;
                    DOM.scanResult.textContent = code.data;
                    DOM.scanPreview.classList.add('show');
                    DOM.scanError.classList.remove('show');
                    showToast('识别成功');
                } else {
                    const codeInverted = jsQR(imageData.data, imageData.width, imageData.height, {
                        inversionAttempts: 'onlyInvert'
                    });
                    
                    if (codeInverted) {
                        currentScanResult = codeInverted.data;
                        DOM.scanResult.textContent = codeInverted.data;
                        DOM.scanPreview.classList.add('show');
                        DOM.scanError.classList.remove('show');
                        showToast('识别成功');
                    } else {
                        DOM.scanErrorText.textContent = '未能识别二维码，请尝试其他图片';
                        DOM.scanError.classList.add('show');
                        DOM.scanPreview.classList.remove('show');
                        showToast('识别失败', 'error');
                    }
                }
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    function copyScanResultData() {
        if (!currentScanResult) {
            showToast('没有可复制的内容', 'error');
            return;
        }

        navigator.clipboard.writeText(currentScanResult).then(function() {
            showToast('内容已复制到剪贴板');
        }).catch(function(err) {
            const textArea = document.createElement('textarea');
            textArea.value = currentScanResult;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            showToast('内容已复制到剪贴板');
        });
    }

    function generateFromScanResult() {
        if (!currentScanResult) {
            showToast('没有可生成的内容', 'error');
            return;
        }

        DOM.qrText.value = currentScanResult;
        switchTab('generate');
        generateQRCode();
    }

    function renderHistory() {
        chrome.storage.local.get(['history'], function(result) {
            const history = result.history || [];
            
            if (history.length === 0) {
                DOM.historyEmpty.style.display = 'flex';
                DOM.historyList.style.display = 'none';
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
                    if (qrContainer) {
                        new QRCode(qrContainer, {
                            text: item.text,
                            width: 64,
                            height: 64,
                            colorDark: item.colorDark || '#000000',
                            colorLight: item.colorLight || '#ffffff',
                            correctLevel: QRCode.CorrectLevel.L
                        });
                    }
                }, 0);
            });

            document.querySelectorAll('.use-item-btn').forEach(function(btn) {
                btn.addEventListener('click', function() {
                    const index = parseInt(this.dataset.index);
                    const item = history[index];
                    DOM.qrText.value = item.text;
                    DOM.optionsSizeSlider.value = item.size || 256;
                    DOM.optionsSizeValue.textContent = (item.size || 256) + 'px';
                    if (item.colorDark) DOM.fgColor.value = item.colorDark;
                    if (item.colorLight) DOM.bgColor.value = item.colorLight;
                    if (item.colorDark) DOM.fgColorHex.textContent = item.colorDark;
                    if (item.colorLight) DOM.bgColorHex.textContent = item.colorLight;
                    switchTab('generate');
                    generateQRCode();
                });
            });

            document.querySelectorAll('.delete-item-btn').forEach(function(btn) {
                btn.addEventListener('click', function() {
                    const index = parseInt(this.dataset.index);
                    deleteHistoryItem(index);
                });
            });
        });
    }

    function deleteHistoryItem(index) {
        chrome.storage.local.get(['history'], function(result) {
            let history = result.history || [];
            history.splice(index, 1);
            chrome.storage.local.set({ history: history }, function() {
                renderHistory();
                showToast('已删除');
            });
        });
    }

    function clearAllHistory() {
        if (confirm('确定要清空所有历史记录吗？')) {
            chrome.storage.local.set({ history: [] }, function() {
                renderHistory();
                showToast('历史记录已清空');
            });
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
        element.classList.toggle('active');
        const isActive = element.classList.contains('active');
        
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

    DOM.themeToggle.addEventListener('click', toggleTheme);

    DOM.tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            switchTab(this.dataset.tab);
        });
    });

    DOM.generateBtn.addEventListener('click', generateQRCode);
    DOM.optionsCopyBtn.addEventListener('click', copyOptionsQRCode);
    DOM.optionsDownloadBtn.addEventListener('click', downloadOptionsQRCode);

    DOM.fgColor.addEventListener('input', function() {
        updateColorHex(this, DOM.fgColorHex);
    });
    DOM.bgColor.addEventListener('input', function() {
        updateColorHex(this, DOM.bgColorHex);
    });
    DOM.resetColors.addEventListener('click', resetColorsToDefault);

    DOM.optionsSizeSlider.addEventListener('input', function() {
        DOM.optionsSizeValue.textContent = this.value + 'px';
    });

    DOM.quickActions.forEach(btn => {
        btn.addEventListener('click', function() {
            handleQuickAction(this.dataset.text);
        });
    });

    DOM.uploadZone.addEventListener('click', function() {
        DOM.fileInput.click();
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
        if (files.length > 0) {
            handleFileUpload(files[0]);
        }
    });

    DOM.fileInput.addEventListener('change', function(e) {
        if (this.files.length > 0) {
            handleFileUpload(this.files[0]);
        }
    });

    DOM.copyScanResult.addEventListener('click', copyScanResultData);
    DOM.generateFromResult.addEventListener('click', generateFromScanResult);

    DOM.clearHistory.addEventListener('click', clearAllHistory);

    if (DOM.darkModeToggle) {
        DOM.darkModeToggle.addEventListener('click', function() {
            toggleElement(this);
        });
    }

    if (DOM.systemThemeToggle) {
        DOM.systemThemeToggle.addEventListener('click', function() {
            toggleElement(this);
        });
    }

    if (DOM.saveHistoryToggle) {
        DOM.saveHistoryToggle.addEventListener('click', function() {
            toggleElement(this);
        });
    }

    document.addEventListener('DOMContentLoaded', function() {
        initTheme();
        renderHistory();
        
        chrome.storage.local.get(['saveHistory'], function(result) {
            if (result.saveHistory === false && DOM.saveHistoryToggle) {
                DOM.saveHistoryToggle.classList.remove('active');
            }
        });
    });

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        initTheme();
        renderHistory();
    }
})();
