// Check if Chrome extension APIs are available
function isChromeExtension() {
    return typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
}

// Notification System
function showNotification(message, type = 'success') {
    const notification = document.getElementById('notification');
    if (!notification) return;
    
    notification.textContent = message;
    notification.className = `notification ${type}`;
    notification.style.display = 'block';
    
    // Auto-hide after 3 seconds
    setTimeout(() => {
        notification.style.display = 'none';
    }, 3000);
}

// Utility Functions
function formatUrl(url) {
    url = url.trim();
    if (!/^https?:\/\//i.test(url)) {
        url = 'http://' + url;
    }
    return url;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function getUrls() {
    return document.getElementById('urlBox').value.split('\n')
        .map(u => u.trim())
        .filter(u => u);
}

function extractUrls(text) {
    // Regex pattern to match URLs starting with http:// or https://
    // Matches: http:// or https:// followed by non-whitespace characters
    // More permissive pattern that includes common URL characters
    const urlPattern = /https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi;
    const matches = text.match(urlPattern) || [];
    
    // Clean up URLs: remove trailing punctuation and trim
    const cleanedUrls = matches.map(url => {
        // Trim whitespace
        url = url.trim();
        
        // Remove trailing punctuation that's not part of URLs
        // Remove: .,;:!?) ] } but keep URL-valid characters like / ? = & # - _ ~ ( )
        // Note: parentheses can be valid in URLs, but trailing ones are usually punctuation
        url = url.replace(/[.,;:!?)\]}]+$/, '');
        
        // Trim again after removing punctuation
        return url.trim();
    }).filter(url => {
        // Filter out empty URLs and ensure they look valid (contain a domain)
        return url && url.length > 0 && url.match(/^https?:\/\/.+\..+/i);
    });
    
    // Return all URLs in order (duplicates preserved - use "Remove Duplicates" button separately)
    return cleanedUrls;
}

function updateUrlCount() {
    const urls = getUrls();
    const count = urls.length;
    document.getElementById('urlCount').textContent = `${count} URL${count !== 1 ? 's' : ''}`;
}

function saveState() {
    if (!isChromeExtension()) {
        console.warn('Chrome extension APIs not available, using localStorage fallback');
        const state = {
            urls: document.getElementById('urlBox').value,
            delay: document.getElementById('delayTime').value,
            theme: document.body.classList.contains('light') ? 'light' : 'dark'
        };
        localStorage.setItem('extensionState', JSON.stringify(state));
        return;
    }
    
    const state = {
        urls: document.getElementById('urlBox').value,
        delay: document.getElementById('delayTime').value,
        theme: document.body.classList.contains('light') ? 'light' : 'dark'
    };
    chrome.storage.local.set({ state });
}

function loadState() {
    if (!isChromeExtension()) {
        console.warn('Chrome extension APIs not available, using localStorage fallback');
        const savedState = localStorage.getItem('extensionState');
        if (savedState) {
            try {
                const state = JSON.parse(savedState);
                if (state.urls) {
                    document.getElementById('urlBox').value = state.urls;
                }
                if (state.delay !== undefined) {
                    document.getElementById('delayTime').value = state.delay;
                }
                if (state.theme) {
                    document.body.classList.toggle('light', state.theme === 'light');
                    updateIcon();
                }
                updateUrlCount();
            } catch (e) {
                console.error('Error parsing saved state:', e);
            }
        }
        return;
    }
    
    chrome.storage.local.get(['state'], (result) => {
        if (result.state) {
            const state = result.state;
            if (state.urls) {
                document.getElementById('urlBox').value = state.urls;
            }
            if (state.delay !== undefined) {
                document.getElementById('delayTime').value = state.delay;
            }
            if (state.theme) {
                document.body.classList.toggle('light', state.theme === 'light');
                updateIcon();
            }
            updateUrlCount();
        }
    });
}

// System theme detection
function detectSystemTheme() {
    if (!isChromeExtension()) {
        // Fallback: check localStorage
        const savedState = localStorage.getItem('extensionState');
        if (!savedState) {
            if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
                document.body.classList.add('light');
                updateIcon();
            }
        }
        return;
    }
    
    chrome.storage.local.get(['state'], (result) => {
        // Only auto-detect if user hasn't manually set a preference
        if (!result.state || !result.state.theme) {
            if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
                document.body.classList.add('light');
                updateIcon();
            }
        }
    });
}

// Theme Management
const toggleBtn = document.getElementById('toggleMode');
const body = document.body;

function updateIcon() {
    const logoImage = document.getElementById('logoImage');
    const openLink = document.getElementById('openInNewTabLink');
    const reviewLink = document.querySelector('.review-link');
    if (body.classList.contains('light')) {
        toggleBtn.textContent = '🌙';
        if (logoImage) {
            logoImage.src = 'icons/logo-light.png';
        }
        if (openLink) {
            openLink.style.color = '#00272B';
        }
        if (reviewLink) {
            reviewLink.style.color = '#00272B';
        }
    } else {
        toggleBtn.textContent = '☀️';
        if (logoImage) {
            logoImage.src = 'icons/logo-dark.png';
        }
        if (openLink) {
            openLink.style.color = '';
        }
        if (reviewLink) {
            reviewLink.style.color = '';
        }
    }
}

toggleBtn.addEventListener('click', () => {
    body.classList.toggle('light');
    updateIcon();
    saveState();
});

// Watch for system theme changes
if (window.matchMedia) {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: light)');
    mediaQuery.addEventListener('change', (e) => {
        // Only auto-switch if user hasn't manually set a preference
        if (!isChromeExtension()) {
            const savedState = localStorage.getItem('extensionState');
            if (!savedState) {
                body.classList.toggle('light', e.matches);
                updateIcon();
                saveState();
            }
            return;
        }
        
        chrome.storage.local.get(['state'], (result) => {
            if (!result.state || !result.state.theme) {
                body.classList.toggle('light', e.matches);
                updateIcon();
                saveState();
            }
        });
    });
}

// Function to check if textarea content has changed from original list content
function checkForChanges() {
    const select = document.getElementById('listsSelect');
    const saveBtn = document.getElementById('saveListBtn');
    const textarea = document.getElementById('urlBox');
    
    if (!select || !saveBtn || !textarea) return;
    
    const selectedList = select.value;
    const currentContent = textarea.value;
    
    // Show save button if a list is selected and content has changed
    if (selectedList && lists[selectedList]) {
        if (currentContent !== originalListContent) {
            saveBtn.style.display = 'inline-block';
        } else {
            saveBtn.style.display = 'none';
        }
    } else {
        saveBtn.style.display = 'none';
    }
}

function closeListMenu() {
    const menu = document.getElementById('listMenu');
    const menuBtn = document.getElementById('listMenuBtn');
    if (menu) {
        menu.style.display = 'none';
    }
    if (menuBtn) {
        menuBtn.setAttribute('aria-expanded', 'false');
    }
}

function openListMenu() {
    const menu = document.getElementById('listMenu');
    const menuBtn = document.getElementById('listMenuBtn');
    if (menu && menuBtn) {
        menu.style.display = 'block';
        menuBtn.setAttribute('aria-expanded', 'true');
    }
}

// Modal system
let modalResolve = null;

function showModal(options) {
    return new Promise((resolve) => {
        modalResolve = resolve;
        const overlay = document.getElementById('modalOverlay');
        const title = document.getElementById('modalTitle');
        const message = document.getElementById('modalMessage');
        const input = document.getElementById('modalInput');
        const confirmBtn = document.getElementById('modalConfirm');
        const cancelBtn = document.getElementById('modalCancel');
        
        title.textContent = options.title || '';
        message.textContent = options.message || '';
        message.style.display = options.message ? 'block' : 'none';
        
        if (options.type === 'prompt') {
            input.style.display = 'block';
            input.value = options.defaultValue || '';
            input.placeholder = options.placeholder || '';
            cancelBtn.style.display = 'inline-block';
            confirmBtn.textContent = 'OK';
            overlay.style.display = 'flex';
            setTimeout(() => input.focus(), 100);
        } else if (options.type === 'confirm') {
            input.style.display = 'none';
            cancelBtn.style.display = 'inline-block';
            confirmBtn.textContent = options.confirmText || 'OK';
            overlay.style.display = 'flex';
        } else {
            input.style.display = 'none';
            cancelBtn.style.display = 'none';
            confirmBtn.textContent = 'OK';
            overlay.style.display = 'flex';
        }
    });
}

function closeModal(result = null) {
    const overlay = document.getElementById('modalOverlay');
    overlay.style.display = 'none';
    if (modalResolve) {
        modalResolve(result);
        modalResolve = null;
    }
}

// Modal event listeners
document.getElementById('modalConfirm').addEventListener('click', () => {
    const input = document.getElementById('modalInput');
    if (input.style.display !== 'none') {
        const value = input.value.trim();
        if (!value) {
            showNotification('List name cannot be empty.', 'error');
            return;
        }
        closeModal(value);
    } else {
        closeModal(true);
    }
});

document.getElementById('modalCancel').addEventListener('click', () => {
    closeModal(null);
});

document.getElementById('modalOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'modalOverlay') {
        closeModal(null);
    }
});

document.getElementById('modalInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        document.getElementById('modalConfirm').click();
    } else if (e.key === 'Escape') {
        closeModal(null);
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.getElementById('modalOverlay').style.display === 'flex') {
        closeModal(null);
    }
});

function promptForListName(message, defaultValue) {
    return showModal({
        type: 'prompt',
        title: 'List Name',
        message: message,
        defaultValue: defaultValue || '',
        placeholder: 'Enter list name'
    });
}

function generateDuplicateName(baseName) {
    let index = 1;
    let candidate = `${baseName} Copy`;
    while (lists[candidate]) {
        index += 1;
        candidate = `${baseName} Copy ${index}`;
    }
    return candidate;
}

async function handleRenameList() {
    const select = document.getElementById('listsSelect');
    if (!select) {
        return;
    }
    const oldName = select.value;
    if (!oldName || !lists[oldName]) {
        showNotification('Please select a list to rename.', 'error');
        return;
    }

    const newName = await promptForListName('Enter a new name for this list:', oldName);
    if (!newName) {
        return;
    }
    if (newName === oldName) {
        closeListMenu();
        return;
    }
    if (lists[newName]) {
        showNotification('A list with this name already exists. Please choose a different name.', 'error');
        return;
    }

    lists[newName] = { ...lists[oldName], updatedAt: Date.now() };
    delete lists[oldName];

    saveLists((success) => {
        if (success) {
            populateListsSelect();
            const selectEl = document.getElementById('listsSelect');
            if (selectEl) {
                selectEl.value = newName;
                originalListContent = lists[newName].urls || '';
            }
            updateListUI();
            showNotification(`List renamed to "${newName}".`, 'success');
        }
    });
}

async function handleDuplicateList() {
    const select = document.getElementById('listsSelect');
    if (!select) {
        return;
    }
    const sourceName = select.value;
    if (!sourceName || !lists[sourceName]) {
        showNotification('Please select a list to duplicate.', 'error');
        return;
    }

    const suggestedName = generateDuplicateName(sourceName);
    const newName = await promptForListName('Enter a name for the duplicated list:', suggestedName);
    if (!newName) {
        return;
    }
    if (lists[newName]) {
        showNotification('A list with this name already exists. Please choose a different name.', 'error');
        return;
    }

    lists[newName] = { ...lists[sourceName], createdAt: Date.now(), updatedAt: Date.now() };

    saveLists((success) => {
        if (success) {
            populateListsSelect();
            const selectEl = document.getElementById('listsSelect');
            if (selectEl) {
                selectEl.value = newName;
                originalListContent = lists[newName].urls || '';
            }
            updateListUI();
            showNotification(`List "${sourceName}" duplicated as "${newName}".`, 'success');
        }
    });
}

// URL Management
document.getElementById('urlBox').addEventListener('input', () => {
    updateUrlCount();
    saveState();
    checkForChanges(); // Check if save button should be shown
});

document.getElementById('urlBox').addEventListener('paste', () => {
    setTimeout(() => {
        updateUrlCount();
        saveState();
        checkForChanges(); // Check if save button should be shown
    }, 10);
});

document.getElementById('clearBtn').addEventListener('click', () => {
    document.getElementById('urlBox').value = '';
    updateUrlCount();
    saveState();
    checkForChanges(); // Check if save button should be shown
});

// Cleanup Text - Extract URLs from pasted text
document.getElementById('cleanupText').addEventListener('click', () => {
    const text = document.getElementById('urlBox').value;
    const extractedUrls = extractUrls(text);
    
    if (extractedUrls.length > 0) {
        document.getElementById('urlBox').value = extractedUrls.join('\n');
        updateUrlCount();
        saveState();
        showNotification(`Extracted ${extractedUrls.length} URL${extractedUrls.length !== 1 ? 's' : ''} from text.`, 'success');
    } else {
        // If no URLs found, show a message
        showNotification('No URLs found in the text.', 'error');
    }
});

// Remove Duplicates
document.getElementById('removeDuplicates').addEventListener('click', () => {
    const urls = getUrls();
    const unique = [...new Set(urls)];
    document.getElementById('urlBox').value = unique.join('\n');
    updateUrlCount();
    saveState();
    const removedCount = urls.length - unique.length;
    if (removedCount > 0) {
        showNotification(`Removed ${removedCount} duplicate URL${removedCount !== 1 ? 's' : ''}.`, 'success');
    } else {
        showNotification('No duplicate URLs found.', 'success');
    }
    checkForChanges();
});

// Open All URLs
document.getElementById('openUrls').addEventListener('click', async () => {
    const urls = getUrls();
    const delaySeconds = parseFloat(document.getElementById('delayTime').value) || 0;
    const btn = document.getElementById('openUrls');
    
    if (urls.length === 0) {
        showNotification('No URLs to open.', 'error');
        return;
    }
    
    btn.disabled = true;
    btn.textContent = 'Opening...';
    
    for (const url of urls) {
        chrome.tabs.create({ url: formatUrl(url) });
        if (delaySeconds > 0) {
            await sleep(delaySeconds * 1000);
        }
    }
    
    btn.textContent = 'Opened';
    btn.classList.add('opened');
    
    setTimeout(() => {
        btn.disabled = false;
        btn.textContent = 'Open All URLs';
        btn.classList.remove('opened');
    }, 2000);
});

// Get All Open Tabs
document.getElementById('getTabs').addEventListener('click', () => {
    chrome.tabs.query({ currentWindow: true }, function(tabs) {
        const urls = tabs.map(t => t.url).join('\n');
        document.getElementById('urlBox').value = urls;
        updateUrlCount();
        saveState();
    });
});

// Delay Input
document.getElementById('delayTime').addEventListener('input', () => {
    saveState();
});

// Keyboard Shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl+Enter or Cmd+Enter: Open All URLs
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('openUrls').click();
    }
    
    // Ctrl+Delete or Cmd+Delete: Clear All
    if ((e.ctrlKey || e.metaKey) && e.key === 'Delete') {
        e.preventDefault();
        document.getElementById('clearBtn').click();
    }
});

// List Management
let lists = {};
let originalListContent = ''; // Track original content when list is loaded

function loadLists() {
    if (!isChromeExtension()) {
        console.warn('Chrome extension APIs not available, using localStorage fallback');
        try {
            const savedLists = localStorage.getItem('extensionLists');
            if (savedLists) {
                lists = JSON.parse(savedLists);
            } else {
                lists = {};
            }
        } catch (e) {
            console.error('Error loading lists from localStorage:', e);
            showNotification('Error loading lists.', 'error');
            lists = {};
        }
        populateListsSelect();
        updateListUI();
        return;
    }
    
    chrome.storage.local.get(['lists'], (result) => {
        if (chrome.runtime.lastError) {
            console.error('Error loading lists:', chrome.runtime.lastError);
            showNotification('Error loading lists.', 'error');
            lists = {};
        } else if (result.lists) {
            lists = result.lists;
        } else {
            lists = {};
        }
        populateListsSelect();
        updateListUI();
    });
}

function saveLists(callback) {
    if (!isChromeExtension()) {
        console.warn('Chrome extension APIs not available, using localStorage fallback');
        try {
            localStorage.setItem('extensionLists', JSON.stringify(lists));
            if (callback) callback(true);
        } catch (e) {
            console.error('Error saving lists to localStorage:', e);
            showNotification('Error saving list. Please try again.', 'error');
            if (callback) callback(false);
        }
        return;
    }
    
    chrome.storage.local.set({ lists }, () => {
        // Verify save was successful
        if (chrome.runtime.lastError) {
            console.error('Error saving lists:', chrome.runtime.lastError);
            showNotification('Error saving list. Please try again.', 'error');
            if (callback) callback(false);
        } else {
            if (callback) callback(true);
        }
    });
}

function populateListsSelect() {
    const select = document.getElementById('listsSelect');
    if (!select) {
        console.error('listsSelect element not found');
        return;
    }
    
    const currentValue = select.value;
    const listKeys = Object.keys(lists || {});
    
    
    // Clear existing options
    while (select.firstChild) {
        select.removeChild(select.firstChild);
    }
    
    // Add default option
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = '-- Select a list --';
    select.appendChild(defaultOption);
    
    // Add all lists
    if (listKeys.length > 0) {
        listKeys.sort().forEach(listName => {
            const option = document.createElement('option');
            option.value = listName;
            option.textContent = listName;
            select.appendChild(option);
        });
    }
    
    // Restore previous selection if it still exists
    if (currentValue && lists[currentValue]) {
        select.value = currentValue;
    }
    
    // Update input field and buttons based on selection
    updateListUI();
    
    // Log final state
}

function updateListUI() {
    const select = document.getElementById('listsSelect');
    const input = document.getElementById('listNameInput');
    const createBtn = document.getElementById('createList');
    const updateBtn = document.getElementById('updateList');
    const deleteBtn = document.getElementById('deleteList');
    const createNewListBtn = document.getElementById('createNewListBtn');
    const listManageContainer = document.getElementById('listManageContainer');
    const menuBtn = document.getElementById('listMenuBtn');
    const listMenu = document.getElementById('listMenu');
    const saveBtn = document.getElementById('saveListBtn');
    const closeBtn = document.getElementById('closeListBtn');
    
    // Safety check: make sure all elements exist
    if (!select || !input || !createBtn || !updateBtn || !deleteBtn ||
        !createNewListBtn || !listManageContainer || !menuBtn || !listMenu || !saveBtn || !closeBtn) {
        return;
    }
    
    const selectedList = select.value;
    
    if (selectedList) {
        // List is selected - show menu button and close button
        createNewListBtn.style.display = 'inline-block';
        menuBtn.style.display = 'inline-flex';
        menuBtn.disabled = false;
        closeBtn.style.display = 'inline-flex';
        
        // Hide manage container by default (will be shown when create new list is clicked)
        listManageContainer.style.display = 'none';
        input.value = selectedList;
        input.disabled = true;
        createBtn.style.display = 'none';
        updateBtn.style.display = 'inline-block';
        deleteBtn.style.display = 'inline-block';
        updateBtn.disabled = false;
        deleteBtn.disabled = false;
        
        // Check if save button should be shown
        checkForChanges();
    } else {
        // No list selected - hide menu button and close button
        createNewListBtn.style.display = 'inline-block';
        menuBtn.style.display = 'none';
        closeBtn.style.display = 'none';
        listManageContainer.style.display = 'none';
        input.value = '';
        saveBtn.style.display = 'none';
        closeListMenu();
    }
}

// Create New List button (when no list is selected) (when no list is selected)
document.getElementById('createNewListBtn').addEventListener('click', () => {
    // Show the list management UI for creating a new list
    const createNewListBtn = document.getElementById('createNewListBtn');
    const listManageContainer = document.getElementById('listManageContainer');
    const input = document.getElementById('listNameInput');
    const createBtn = document.getElementById('createList');
    const updateBtn = document.getElementById('updateList');
    const deleteBtn = document.getElementById('deleteList');
    
    if (createNewListBtn && listManageContainer && input && createBtn && updateBtn && deleteBtn) {
        createNewListBtn.style.display = 'none';
        listManageContainer.style.display = 'flex';
        
        input.disabled = false;
        input.value = '';
        input.focus();
        
        // Show Create button, hide Update and Delete buttons
        createBtn.style.display = 'inline-block';
        createBtn.disabled = false;
        updateBtn.style.display = 'none';
        deleteBtn.style.display = 'none';
    }
});

// Create List (when list name is entered)
document.getElementById('createList').addEventListener('click', () => {
    const listName = document.getElementById('listNameInput').value.trim();
    
    if (!listName) {
        showNotification('Please enter a list name.', 'error');
        return;
    }
    
    if (lists[listName]) {
        showNotification('A list with this name already exists. Please choose a different name.', 'error');
        return;
    }
    
    // Get current URLs from textarea
    const urls = document.getElementById('urlBox').value;
    
    // Create new list
    lists[listName] = {
        urls: urls,
        createdAt: Date.now(),
        updatedAt: Date.now()
    };
    
    // Save lists and update UI after successful save
    saveLists((success) => {
        if (success) {
            // Update UI after successful save
            populateListsSelect();
            
            // Select the newly created list
            const select = document.getElementById('listsSelect');
            if (select) {
                select.value = listName;
                // Update original content to match the saved list
                originalListContent = urls;
                updateListUI();
            }
            
            showNotification(`List "${listName}" created successfully!`, 'success');
        } else {
            // Remove from local lists object if save failed
            delete lists[listName];
            console.error('Failed to save list, removed from local object');
        }
    });
});

// Save List button (when textarea is edited)
document.getElementById('saveListBtn').addEventListener('click', () => {
    const select = document.getElementById('listsSelect');
    const listName = select.value;
    
    if (!listName || !lists[listName]) {
        showNotification('Please select a list to save.', 'error');
        return;
    }
    
    // Get current URLs from textarea
    const urls = document.getElementById('urlBox').value;
    
    // Update list
    lists[listName].urls = urls;
    lists[listName].updatedAt = Date.now();
    originalListContent = urls; // Update original content
    
    saveLists((success) => {
        if (success) {
            showNotification(`List "${listName}" saved successfully!`, 'success');
            checkForChanges(); // Hide save button after saving
        }
    });
});

// Update List
document.getElementById('updateList').addEventListener('click', () => {
    const select = document.getElementById('listsSelect');
    const listName = select.value;
    
    if (!listName || !lists[listName]) {
        showNotification('Please select a list to update.', 'error');
        return;
    }
    
    // Get current URLs from textarea
    const urls = document.getElementById('urlBox').value;
    
    // Update list
    lists[listName].urls = urls;
    lists[listName].updatedAt = Date.now();
    originalListContent = urls; // Update original content
    
    saveLists((success) => {
        if (success) {
            showNotification(`List "${listName}" updated successfully!`, 'success');
            // Hide settings panel after update
            const listManageContainer = document.getElementById('listManageContainer');
            if (listManageContainer) {
                listManageContainer.style.display = 'none';
            }
            checkForChanges(); // Hide save button after updating
        }
    });
});

// Delete List
document.getElementById('deleteList').addEventListener('click', async () => {
    const select = document.getElementById('listsSelect');
    const listName = select.value;
    
    if (!listName || !lists[listName]) {
        showNotification('Please select a list to delete.', 'error');
        return;
    }
    
    const confirmed = await showModal({
        type: 'confirm',
        title: 'Delete List',
        message: `Are you sure you want to delete the list "${listName}"?`,
        confirmText: 'Delete'
    });
    
    if (!confirmed) {
        closeListMenu();
        return;
    }
    
    delete lists[listName];
    saveLists((success) => {
        if (success) {
            populateListsSelect();
            document.getElementById('listNameInput').value = '';
            // Hide settings panel after delete
            const listManageContainer = document.getElementById('listManageContainer');
            if (listManageContainer) {
                listManageContainer.style.display = 'none';
            }
            updateListUI();
            showNotification(`List "${listName}" deleted successfully!`, 'success');
        }
    });
});

// List selection changed - automatically load the list
document.getElementById('listsSelect').addEventListener('change', () => {
    const select = document.getElementById('listsSelect');
    const listName = select.value;
    
    // Hide settings panel when list selection changes
    const listManageContainer = document.getElementById('listManageContainer');
    if (listManageContainer) {
        listManageContainer.style.display = 'none';
    }
    closeListMenu();
    
    // Automatically load the list if one is selected
    if (listName && lists[listName]) {
        // Load URLs into textarea
        const urls = lists[listName].urls;
        document.getElementById('urlBox').value = urls;
        originalListContent = urls; // Store original content
        updateUrlCount();
        saveState();
        checkForChanges(); // Check if save button should be shown
        showNotification(`List "${listName}" loaded successfully!`, 'success');
    } else if (!listName) {
        // Clear textarea if no list is selected
        document.getElementById('urlBox').value = '';
        originalListContent = ''; // Clear original content
        updateUrlCount();
        saveState();
        checkForChanges(); // Hide save button
    }
    
    updateListUI();
});

// Close list button click handler
document.getElementById('closeListBtn').addEventListener('click', () => {
    const select = document.getElementById('listsSelect');
    const textarea = document.getElementById('urlBox');
    
    // Clear selection
    select.value = '';
    
    // Clear textarea
    textarea.value = '';
    originalListContent = '';
    
    // Update UI
    updateUrlCount();
    saveState();
    checkForChanges();
    updateListUI();
    
    // Hide settings panel if it's open
    const listManageContainer = document.getElementById('listManageContainer');
    if (listManageContainer) {
        listManageContainer.style.display = 'none';
    }
    closeListMenu();
});

// List menu interactions
(function setupListMenu() {
    const menuBtn = document.getElementById('listMenuBtn');
    const listMenu = document.getElementById('listMenu');
    if (!menuBtn || !listMenu) {
        return;
    }

    menuBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        const isOpen = listMenu.style.display === 'block';
        closeListMenu();
        if (!isOpen) {
            openListMenu();
        }
    });

    listMenu.addEventListener('click', (event) => {
        event.stopPropagation();
        const target = event.target.closest('.list-menu-item');
        if (!target) {
            return;
        }

        const action = target.dataset.action;
        closeListMenu();

        if (action === 'rename') {
            handleRenameList();
        } else if (action === 'duplicate') {
            handleDuplicateList();
        } else if (action === 'delete') {
            document.getElementById('deleteList').click();
        }
    });

    document.addEventListener('click', (event) => {
        if (!listMenu.contains(event.target) && event.target !== menuBtn) {
            closeListMenu();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            closeListMenu();
        }
    });
})();

// Allow Enter key to create/update list
document.getElementById('listNameInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const select = document.getElementById('listsSelect');
        const listManageContainer = document.getElementById('listManageContainer');
        
        // Check if manage container is visible (meaning a list is selected or we're creating)
        if (listManageContainer && listManageContainer.style.display !== 'none') {
            if (select.value) {
                // If a list is selected, update it
                document.getElementById('updateList').click();
            } else {
                // Otherwise, create new list
                document.getElementById('createList').click();
            }
        }
    }
});

// Detect if we're in popup mode or tab mode
function detectPopupMode() {
    const openNewTabContainer = document.getElementById('openNewTabContainer');
    if (!openNewTabContainer) return;
    
    // Popups typically have width < 600px, tabs are much wider
    // Also check if window.opener exists (popup) or if URL is opened directly (tab)
    const isPopup = window.innerWidth < 600 || (window.opener !== null);
    const bodyEl = document.body;
    
    if (!isPopup) {
        // Hide "Open in new tab" link when in tab mode
        openNewTabContainer.style.display = 'none';
        if (bodyEl) {
            bodyEl.classList.remove('popup-view');
            bodyEl.classList.add('tab-view');
        }
    } else {
        // Show link when in popup mode
        openNewTabContainer.style.display = 'flex';
        if (bodyEl) {
            bodyEl.classList.add('popup-view');
            bodyEl.classList.remove('tab-view');
        }
    }
}

// Initialize when DOM is ready
function initialize() {
    // Check if all required elements exist
    const requiredElements = [
        'listsSelect',
        'listNameInput',
        'createList',
        'updateList',
        'deleteList',
        'createNewListBtn',
        'listManageContainer',
        'listMenuBtn',
        'listMenu',
        'saveListBtn',
        'closeListBtn',
        'modalOverlay',
        'modal',
        'modalConfirm',
        'modalCancel',
        'modalInput',
        'urlBox',
        'delayTime',
        'openUrls',
        'getTabs'
    ];
    
    const missingElements = requiredElements.filter(id => !document.getElementById(id));
    if (missingElements.length > 0) {
        console.error('Missing required elements:', missingElements);
        // Try again after a short delay
        setTimeout(initialize, 100);
        return;
    }
    
    detectPopupMode();
    updateIcon();
    updateUrlCount();
    detectSystemTheme();
    loadState();
    loadLists();
}

// Wait for DOM to be ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
} else {
    // DOM is already ready
    initialize();
}
