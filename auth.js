// ========== SUPABASE CONFIGURATION ==========
// Single source of truth - only declared once
const SUPABASE_URL = 'https://dpsvankansdygtwmqgww.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_GpR-g3QbybVrwDKxCUQHOg_v6U6VmID';

// Initialize Supabase client - only if not already initialized
if (!window.supabaseClient) {
    window.supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    console.log('Supabase client initialized');
}

// Global user state
let currentUser = null;

// ========== AUTHENTICATION FUNCTIONS ==========
async function checkAuth() {
    try {
        const { data: { user }, error } = await window.supabaseClient.auth.getUser();
        if (error || !user) {
            currentUser = null;
        } else {
            currentUser = user;
        }
        updateAuthUI();
        return currentUser;
    } catch (err) {
        console.error('Auth check error:', err);
        currentUser = null;
        updateAuthUI();
        return null;
    }
}

function updateAuthUI() {
    const authBtn = document.getElementById('authMainBtn');
    const valueBanner = document.getElementById('valueBanner');
    
    if (!authBtn) return;
    
    if (currentUser) {
        authBtn.textContent = 'Sign out';
        authBtn.classList.add('logged-in');
        authBtn.onclick = function() { logout(); };
        if (valueBanner) valueBanner.style.display = 'none';
    } else {
        authBtn.textContent = 'Sign in / Create account';
        authBtn.classList.remove('logged-in');
        authBtn.onclick = function() { openAuthModal(); };
        if (valueBanner) valueBanner.style.display = 'block';
    }
}

// Make functions globally accessible
window.openAuthModal = function() {
    openModal('loginModal');
};

window.switchToSignup = function() {
    closeModal('loginModal');
    openModal('signupModal');
};

window.switchToLogin = function() {
    closeModal('signupModal');
    openModal('loginModal');
};

window.openModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'flex';
};

window.closeModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'none';
    
    if (modalId === 'loginModal') {
        const emailInput = document.getElementById('loginEmail');
        const passwordInput = document.getElementById('loginPassword');
        if (emailInput) emailInput.value = '';
        if (passwordInput) passwordInput.value = '';
    } else if (modalId === 'signupModal') {
        const emailInput = document.getElementById('signupEmail');
        const passwordInput = document.getElementById('signupPassword');
        if (emailInput) emailInput.value = '';
        if (passwordInput) passwordInput.value = '';
    }
};

window.handleLogin = async function() {
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    if (!email || !password) {
        alert('Please enter both email and password');
        return;
    }
    
    try {
        const { data, error } = await window.supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        
        currentUser = data.user;
        updateAuthUI();
        closeModal('loginModal');
        alert('✅ Login successful!');
        
        // Check for local trades to sync
        checkForLocalTradesSync();
        
        // Reload journal entries if on journal page
        if (window.location.pathname.includes('journal.html') && typeof loadJournalEntries === 'function') {
            await loadJournalEntries();
        }
        
        // Update sync button visibility
        updateSyncButtonVisibility();
    } catch (err) {
        alert('Login error: ' + err.message);
    }
};

window.handleSignup = async function() {
    const email = document.getElementById('signupEmail').value;
    const password = document.getElementById('signupPassword').value;
    
    if (!email || !password) {
        alert('Please enter both email and password');
        return;
    }
    
    if (password.length < 6) {
        alert('Password must be at least 6 characters');
        return;
    }
    
    try {
        const { data, error } = await window.supabaseClient.auth.signUp({ email, password });
        if (error) throw error;
        
        if (data.user) {
            alert('✅ Sign up successful! You can now log in.');
            closeModal('signupModal');
            openModal('loginModal');
        } else {
            alert('Please check your email for confirmation link.');
            closeModal('signupModal');
        }
    } catch (err) {
        alert('Signup error: ' + err.message);
    }
};

window.handleForgotPassword = function() {
    closeModal('loginModal');
    openModal('forgotPasswordModal');
};

window.sendPasswordReset = async function() {
    const email = document.getElementById('resetEmail').value;
    
    if (!email) {
        alert('Please enter your email');
        return;
    }
    
    try {
        const { error } = await window.supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin + '/reset.html'
        });
        
        if (error) throw error;
        
        alert('✅ Password reset email sent! Check your inbox.');
        closeModal('forgotPasswordModal');
    } catch (err) {
        alert('Error: ' + err.message);
    }
};

window.logout = async function() {
    try {
        const { error } = await window.supabaseClient.auth.signOut();
        if (error) throw error;
        
        currentUser = null;
        updateAuthUI();
        alert('Logged out successfully');
        
        // Reload journal entries if on journal page
        if (window.location.pathname.includes('journal.html') && typeof loadJournalEntries === 'function') {
            await loadJournalEntries();
        }
        
        // Update sync button visibility
        updateSyncButtonVisibility();
    } catch (err) {
        alert('Logout error: ' + err.message);
    }
};

// ========== SYNC FUNCTIONS ==========
function updateSyncButtonVisibility() {
    const syncBtn = document.getElementById('syncLocalBtn');
    if (!syncBtn) return;
    
    const localTrades = JSON.parse(localStorage.getItem('journalTrades')) || [];
    if (currentUser && localTrades.length > 0) {
        syncBtn.style.display = 'inline-block';
    } else {
        syncBtn.style.display = 'none';
    }
}

function checkForLocalTradesSync() {
    const journalTrades = JSON.parse(localStorage.getItem('journalTrades')) || [];
    if (journalTrades.length > 0 && currentUser) {
        const modal = document.getElementById('syncModal');
        if (modal) modal.style.display = 'flex';
    }
}

window.closeSyncModal = function() {
    const modal = document.getElementById('syncModal');
    if (modal) modal.style.display = 'none';
};

window.syncLocalTrades = async function() {
    if (!currentUser) return;
    
    const journalTrades = JSON.parse(localStorage.getItem('journalTrades')) || [];
    let syncedCount = 0;
    
    for (const trade of journalTrades) {
        try {
            const { error } = await window.supabaseClient
                .from('trades')
                .insert([{
                    user_id: currentUser.id,
                    pair: trade.pair,
                    entry: trade.entry,
                    stop_loss: trade.stopLoss,
                    take_profit: trade.takeProfit,
                    result: trade.result || 'pending',
                    created_at: trade.date || new Date().toISOString()
                }]);
            
            if (!error) syncedCount++;
        } catch (err) {
            console.error('Sync error:', err);
        }
    }
    
    if (syncedCount > 0) {
        alert(`✅ Synced ${syncedCount} trades to your account!`);
        // Clear localStorage trades after successful sync
        localStorage.removeItem('journalTrades');
        if (typeof loadJournalEntries === 'function') await loadJournalEntries();
    } else if (journalTrades.length > 0) {
        alert('No new trades to sync or sync failed.');
    }
    
    closeSyncModal();
    updateSyncButtonVisibility();
};

// ========== SAVE TO SUPABASE ==========
window.saveToSupabase = async function(journalEntry) {
    if (!currentUser) return false;
    
    try {
        const { error } = await window.supabaseClient
            .from('trades')
            .insert([{
                user_id: currentUser.id,
                pair: journalEntry.pair,
                entry: journalEntry.entry,
                stop_loss: journalEntry.stopLoss,
                take_profit: journalEntry.takeProfit,
                result: journalEntry.result,
                created_at: journalEntry.date
            }]);
        
        if (error) throw error;
        return true;
    } catch (err) {
        console.error('Supabase save error:', err);
        alert('Failed to save to cloud: ' + err.message);
        return false;
    }
};

// ========== FETCH TRADES FROM SUPABASE ==========
window.fetchTradesFromSupabase = async function() {
    if (!currentUser) return [];
    
    try {
        const { data, error } = await window.supabaseClient
            .from('trades')
            .select('*')
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        // Convert Supabase data to localStorage format
        return data.map(trade => ({
            id: trade.id,
            pair: trade.pair,
            side: trade.side || 'buy',
            entry: trade.entry,
            stopLoss: trade.stop_loss,
            takeProfit: trade.take_profit,
            result: trade.result,
            pnl: 0,
            notes: '',
            timestamp: new Date(trade.created_at).toLocaleString(),
            date: trade.created_at
        }));
    } catch (err) {
        console.error('Fetch trades error:', err);
        return [];
    }
};

// Initialize auth on page load - only once
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        checkAuth();
    });
} else {
    checkAuth();
}