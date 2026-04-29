chrome.runtime.onInstalled.addListener(function() {
    chrome.contextMenus.create({
        id: 'generate-page-qr',
        title: '生成当前页面二维码',
        contexts: ['page']
    });

    chrome.contextMenus.create({
        id: 'generate-selection-qr',
        title: '生成选中文本二维码',
        contexts: ['selection']
    });

    chrome.contextMenus.create({
        id: 'generate-link-qr',
        title: '生成链接二维码',
        contexts: ['link']
    });

    chrome.contextMenus.create({
        id: 'generate-image-qr',
        title: '扫码解析图片中的二维码',
        contexts: ['image']
    });

    chrome.contextMenus.create({
        id: 'separator-1',
        type: 'separator',
        contexts: ['all']
    });

    chrome.contextMenus.create({
        id: 'open-options',
        title: '打开二维码工具',
        contexts: ['all']
    });
});

chrome.contextMenus.onClicked.addListener(function(info, tab) {
    switch (info.menuItemId) {
        case 'generate-page-qr':
            handlePageQR(tab);
            break;
        case 'generate-selection-qr':
            handleSelectionQR(info.selectionText);
            break;
        case 'generate-link-qr':
            handleLinkQR(info.linkUrl);
            break;
        case 'generate-image-qr':
            handleImageQR(info.srcUrl, tab);
            break;
        case 'open-options':
            chrome.runtime.openOptionsPage();
            break;
    }
});

function handlePageQR(tab) {
    if (!tab || !tab.url) return;
    
    chrome.storage.local.get(['history', 'maxHistory', 'saveHistory'], function(result) {
        if (result.saveHistory === false) return;
        
        const maxHistory = result.maxHistory || 50;
        let history = result.history || [];
        
        history = history.filter(item => item.text !== tab.url);
        
        const item = {
            text: tab.url,
            title: tab.title || '未知页面',
            type: 'page',
            timestamp: Date.now(),
            size: 256,
            colorDark: '#000000',
            colorLight: '#ffffff'
        };
        
        history.unshift(item);
        
        if (history.length > maxHistory) {
            history = history.slice(0, maxHistory);
        }
        
        chrome.storage.local.set({ history: history });
    });

    chrome.action.openPopup();
}

function handleSelectionQR(text) {
    if (!text) return;
    
    chrome.storage.local.get(['history', 'maxHistory', 'saveHistory'], function(result) {
        if (result.saveHistory === false) return;
        
        const maxHistory = result.maxHistory || 50;
        let history = result.history || [];
        
        history = history.filter(item => item.text !== text);
        
        const item = {
            text: text,
            type: 'custom',
            timestamp: Date.now(),
            size: 256,
            colorDark: '#000000',
            colorLight: '#ffffff'
        };
        
        history.unshift(item);
        
        if (history.length > maxHistory) {
            history = history.slice(0, maxHistory);
        }
        
        chrome.storage.local.set({ history: history });
    });

    chrome.runtime.openOptionsPage();
}

function handleLinkQR(url) {
    if (!url) return;
    
    chrome.storage.local.get(['history', 'maxHistory', 'saveHistory'], function(result) {
        if (result.saveHistory === false) return;
        
        const maxHistory = result.maxHistory || 50;
        let history = result.history || [];
        
        history = history.filter(item => item.text !== url);
        
        const item = {
            text: url,
            title: '链接',
            type: 'page',
            timestamp: Date.now(),
            size: 256,
            colorDark: '#000000',
            colorLight: '#ffffff'
        };
        
        history.unshift(item);
        
        if (history.length > maxHistory) {
            history = history.slice(0, maxHistory);
        }
        
        chrome.storage.local.set({ history: history });
    });

    chrome.runtime.openOptionsPage();
}

function handleImageQR(srcUrl, tab) {
    if (!srcUrl || !tab) return;
    
    chrome.storage.local.set({ pendingScanUrl: srcUrl }, function() {
        chrome.runtime.openOptionsPage();
    });
}

chrome.action.onClicked.addListener(function(tab) {
    chrome.action.openPopup();
});

chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (request.action === 'getPendingScanUrl') {
        chrome.storage.local.get(['pendingScanUrl'], function(result) {
            sendResponse({ url: result.pendingScanUrl });
            chrome.storage.local.remove('pendingScanUrl');
        });
        return true;
    }
    
    if (request.action === 'saveToHistory') {
        chrome.storage.local.get(['history', 'maxHistory', 'saveHistory'], function(result) {
            if (result.saveHistory === false) {
                sendResponse({ success: false });
                return;
            }
            
            const maxHistory = result.maxHistory || 50;
            let history = result.history || [];
            
            history = history.filter(item => item.text !== request.data.text);
            
            history.unshift(request.data);
            
            if (history.length > maxHistory) {
                history = history.slice(0, maxHistory);
            }
            
            chrome.storage.local.set({ history: history }, function() {
                sendResponse({ success: true });
            });
        });
        return true;
    }
});
