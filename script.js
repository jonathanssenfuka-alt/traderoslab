// ========== TRADING PAIR CONFIGURATION ==========
const pairConfig = {
    "EUR/USD": { type: "forex", pipSize: 0.0001, pipValuePerLot: 10, lotMultiplier: 100000 },
    "GBP/USD": { type: "forex", pipSize: 0.0001, pipValuePerLot: 10, lotMultiplier: 100000 },
    "AUD/USD": { type: "forex", pipSize: 0.0001, pipValuePerLot: 10, lotMultiplier: 100000 },
    "NZD/USD": { type: "forex", pipSize: 0.0001, pipValuePerLot: 10, lotMultiplier: 100000 },
    "EUR/GBP": { type: "forex", pipSize: 0.0001, pipValuePerLot: 10, lotMultiplier: 100000 },
    "USD/CAD": { type: "forex", pipSize: 0.0001, pipValuePerLot: 10, lotMultiplier: 100000 },
    "USD/CHF": { type: "forex", pipSize: 0.0001, pipValuePerLot: 10, lotMultiplier: 100000 },
    "USD/JPY": { type: "jpy", pipSize: 0.01, lotMultiplier: 100000, baseCurrency: "USD" },
    "EUR/JPY": { type: "jpy", pipSize: 0.01, lotMultiplier: 100000, baseCurrency: "EUR", requiresConversion: true },
    "GBP/JPY": { type: "jpy", pipSize: 0.01, lotMultiplier: 100000, baseCurrency: "GBP", requiresConversion: true },
    "AUD/JPY": { type: "jpy", pipSize: 0.01, lotMultiplier: 100000, baseCurrency: "AUD", requiresConversion: true },
    "XAU/USD": { type: "metal", pipSize: 0.01, pipValuePerLot: 10, lotMultiplier: 100, contractSize: 100 },
    "XAG/USD": { type: "metal", pipSize: 0.01, pipValuePerLot: 50, lotMultiplier: 5000, contractSize: 5000 },
    "USOIL": { type: "commodity", pipSize: 0.01, pipValuePerLot: 10, lotMultiplier: 1000 },
    "UKOIL": { type: "commodity", pipSize: 0.01, pipValuePerLot: 10, lotMultiplier: 1000 },
    "NAS100": { type: "index", pipSize: 0.01, pipValuePerLot: 1, lotMultiplier: 100 },
    "US30": { type: "index", pipSize: 0.01, pipValuePerLot: 1, lotMultiplier: 100 },
    "SPX500": { type: "index", pipSize: 0.01, pipValuePerLot: 1, lotMultiplier: 100 },
    "GER30": { type: "index", pipSize: 0.01, pipValuePerLot: 1, lotMultiplier: 100 },
    "UK100": { type: "index", pipSize: 0.01, pipValuePerLot: 1, lotMultiplier: 100 },
    "BTC/USD": { type: "crypto", pipSize: 1, pipValuePerLot: 1, lotMultiplier: 1 },
    "ETH/USD": { type: "crypto", pipSize: 1, pipValuePerLot: 1, lotMultiplier: 1 }
};

const conversionRates = { "EUR/USD": 1.08, "GBP/USD": 1.25, "AUD/USD": 0.65 };

function getConversionRate(baseCurrency) {
    const pair = `${baseCurrency}/USD`;
    return conversionRates[pair] || 1;
}

function calculateJPYPipValue(pair, entryPrice, lotSize) {
    const config = pairConfig[pair];
    if (!config || config.type !== "jpy") return 0;
    let basePipValue = (config.pipSize / entryPrice) * config.lotMultiplier * lotSize;
    if (config.requiresConversion) {
        const conversionRate = getConversionRate(config.baseCurrency);
        return basePipValue * conversionRate;
    }
    return basePipValue;
}

function calculatePipValue(pair, entryPrice, lotSize) {
    const config = pairConfig[pair];
    if (!config) return 10;
    switch(config.type) {
        case "forex": return config.pipValuePerLot * lotSize;
        case "jpy": return calculateJPYPipValue(pair, entryPrice, lotSize);
        case "metal": return config.pipSize * config.contractSize * lotSize;
        case "commodity": return config.pipValuePerLot * lotSize;
        case "index": return config.pipValuePerLot * lotSize;
        case "crypto": return config.pipValuePerLot * lotSize;
        default: return 10 * lotSize;
    }
}

function calculateRiskAmount(pair, entry, stop, lotSize) {
    const config = pairConfig[pair];
    if (!config) {
        let positionSize = lotSize * 100000;
        return (Math.abs(entry - stop) / entry) * positionSize;
    }
    let priceMovement = Math.abs(entry - stop);
    let pipMovement = priceMovement / config.pipSize;
    let pipValue;
    if (config.type === "jpy") {
        const avgPrice = (entry + stop) / 2;
        pipValue = calculateJPYPipValue(pair, avgPrice, lotSize);
    } else if (config.type === "metal") {
        pipValue = config.pipSize * config.contractSize * lotSize;
    } else if (config.type === "crypto") {
        let percentageMove = (Math.abs(entry - stop) / entry) * 100;
        let positionValue = lotSize * entry;
        return (percentageMove / 100) * positionValue;
    } else {
        pipValue = config.pipValuePerLot * lotSize;
    }
    let riskAmount = pipMovement * pipValue;
    if (config.type === "metal" && (isNaN(riskAmount) || riskAmount === 0)) {
        let priceDifference = Math.abs(entry - stop);
        let contractValue = config.contractSize * entry;
        riskAmount = (priceDifference / entry) * contractValue * lotSize;
    }
    return riskAmount;
}

function calculateRewardAmount(pair, entry, tp, lotSize) {
    const config = pairConfig[pair];
    if (!config) {
        let positionSize = lotSize * 100000;
        return (Math.abs(tp - entry) / entry) * positionSize;
    }
    let priceMovement = Math.abs(tp - entry);
    let pipMovement = priceMovement / config.pipSize;
    let pipValue;
    if (config.type === "jpy") {
        const avgPrice = (entry + tp) / 2;
        pipValue = calculateJPYPipValue(pair, avgPrice, lotSize);
    } else if (config.type === "metal") {
        pipValue = config.pipSize * config.contractSize * lotSize;
    } else if (config.type === "crypto") {
        let percentageMove = (Math.abs(tp - entry) / entry) * 100;
        let positionValue = lotSize * entry;
        return (percentageMove / 100) * positionValue;
    } else {
        pipValue = config.pipValuePerLot * lotSize;
    }
    let rewardAmount = pipMovement * pipValue;
    if (config.type === "metal" && (isNaN(rewardAmount) || rewardAmount === 0)) {
        let priceDifference = Math.abs(tp - entry);
        let contractValue = config.contractSize * entry;
        rewardAmount = (priceDifference / entry) * contractValue * lotSize;
    }
    return rewardAmount;
}

// ========== SEARCHABLE DROPDOWN ==========
const tradingPairs = [
    { value: "EUR/USD", label: "EUR/USD - Euro US Dollar" },
    { value: "GBP/USD", label: "GBP/USD - British Pound US Dollar" },
    { value: "USD/JPY", label: "USD/JPY - US Dollar Japanese Yen" },
    { value: "AUD/USD", label: "AUD/USD - Australian Dollar US Dollar" },
    { value: "USD/CAD", label: "USD/CAD - US Dollar Canadian Dollar" },
    { value: "NZD/USD", label: "NZD/USD - New Zealand Dollar US Dollar" },
    { value: "USD/CHF", label: "USD/CHF - US Dollar Swiss Franc" },
    { value: "EUR/GBP", label: "EUR/GBP - Euro British Pound" },
    { value: "EUR/JPY", label: "EUR/JPY - Euro Japanese Yen" },
    { value: "GBP/JPY", label: "GBP/JPY - British Pound Japanese Yen" },
    { value: "AUD/JPY", label: "AUD/JPY - Australian Dollar Japanese Yen" },
    { value: "XAU/USD", label: "XAU/USD - Gold" },
    { value: "XAG/USD", label: "XAG/USD - Silver" },
    { value: "USOIL", label: "USOIL - US Oil" },
    { value: "UKOIL", label: "UKOIL - Brent Oil" },
    { value: "NAS100", label: "NAS100 - Nasdaq 100" },
    { value: "US30", label: "US30 - US30 Dow Jones" },
    { value: "SPX500", label: "SPX500 - S&P 500" },
    { value: "GER30", label: "GER30 - Germany 30" },
    { value: "UK100", label: "UK100 - UK 100" },
    { value: "BTC/USD", label: "BTC/USD - Bitcoin" },
    { value: "ETH/USD", label: "ETH/USD - Ethereum" }
];

function initSearchableDropdown(inputId, dropdownId, hiddenInputId) {
    const input = document.getElementById(inputId);
    const dropdown = document.getElementById(dropdownId);
    const hiddenInput = document.getElementById(hiddenInputId);
    if (!input || !dropdown || !hiddenInput) return;
    function renderDropdownItems(filterText = "") {
        const filtered = tradingPairs.filter(pair => pair.label.toLowerCase().includes(filterText.toLowerCase()) || pair.value.toLowerCase().includes(filterText.toLowerCase()));
        dropdown.innerHTML = "";
        if (filtered.length === 0) {
            const noResult = document.createElement("div");
            noResult.className = "dropdown-item";
            noResult.textContent = "No matching pairs";
            noResult.style.cursor = "default";
            noResult.style.opacity = "0.6";
            dropdown.appendChild(noResult);
        } else {
            filtered.forEach(pair => {
                const item = document.createElement("div");
                item.className = "dropdown-item";
                item.textContent = pair.label;
                item.onclick = () => {
                    input.value = pair.label;
                    hiddenInput.value = pair.value;
                    dropdown.classList.remove("show");
                };
                dropdown.appendChild(item);
            });
        }
    }
    input.addEventListener("focus", () => { renderDropdownItems(input.value); dropdown.classList.add("show"); });
    input.addEventListener("input", () => { renderDropdownItems(input.value); dropdown.classList.add("show"); });
    document.addEventListener("click", (e) => { if (!input.contains(e.target) && !dropdown.contains(e.target)) dropdown.classList.remove("show"); });
    input.addEventListener("blur", () => {
        const selectedLabel = input.value;
        const validPair = tradingPairs.find(pair => pair.label === selectedLabel);
        if (validPair) hiddenInput.value = validPair.value;
        else { input.value = ""; hiddenInput.value = ""; }
    });
    renderDropdownItems("");
}

// ========== CALCULATOR FUNCTIONS ==========
function calculate() {
    const entry = parseFloat(document.getElementById("entry").value);
    const stop = parseFloat(document.getElementById("stop").value);
    const tp = parseFloat(document.getElementById("tp").value);
    const lot = parseFloat(document.getElementById("lot").value);
    const balance = parseFloat(document.getElementById("balance").value);
    const side = document.getElementById("side").value;
    const symbol = document.getElementById("symbol").value;

    if (!symbol || isNaN(entry) || isNaN(stop) || isNaN(tp) || isNaN(lot) || isNaN(balance)) {
        document.getElementById("output").innerHTML = "❌ Please fill all fields correctly!";
        return;
    }
    if ((side === "buy" && stop >= entry) || (side === "sell" && stop <= entry)) {
        document.getElementById("output").innerHTML = "❌ Stop Loss invalid for the selected side!";
        return;
    }
    if ((side === "buy" && tp <= entry) || (side === "sell" && tp >= entry)) {
        document.getElementById("output").innerHTML = "❌ Take Profit invalid for the selected side!";
        return;
    }

    let riskAmount = calculateRiskAmount(symbol, entry, stop, lot);
    let rewardAmount = calculateRewardAmount(symbol, entry, tp, lot);
    if (isNaN(riskAmount) || riskAmount < 0) riskAmount = 0;
    if (isNaN(rewardAmount) || rewardAmount < 0) rewardAmount = 0;
    
    let riskPercentOfAccount = (riskAmount / balance) * 100;
    let rewardPercentOfAccount = (rewardAmount / balance) * 100;
    let riskPercentPrice = Math.abs((entry - stop) / entry) * 100;
    let rewardPercentPrice = Math.abs((tp - entry) / entry) * 100;
    let rr = riskPercentPrice > 0 ? (rewardPercentPrice / riskPercentPrice).toFixed(2) : "0";

    let comment = "";
    if (riskPercentOfAccount < 1) comment = "✅ Low Risk";
    else if (riskPercentOfAccount <= 3) comment = "⚠️ Medium Risk";
    else comment = "🔥 High Risk";

    const config = pairConfig[symbol];
    const pipSize = config ? config.pipSize : "N/A";
    const pairType = config ? config.type : "unknown";
    
    window.lastCalculation = {
        symbol: symbol, entry: entry, stopLoss: stop, takeProfit: tp,
        riskPercent: riskPercentOfAccount.toFixed(2), rewardPercent: rewardPercentOfAccount.toFixed(2),
        side: side, lot: lot, balance: balance, rr: rr,
        riskAmount: riskAmount.toFixed(2), rewardAmount: rewardAmount.toFixed(2),
        riskPercentPrice: riskPercentPrice.toFixed(2), rewardPercentPrice: rewardPercentPrice.toFixed(2),
        comment: comment, pipSize: pipSize
    };

    document.getElementById("output").innerHTML = `
        <strong>📌 ${side.toUpperCase()} ${symbol}</strong><br><hr style="border-color:#333;margin:10px 0;">
        📊 <strong>Risk:</strong> ${riskPercentOfAccount.toFixed(2)}% of account ($${riskAmount.toFixed(2)})<br>
        📈 <strong>Reward:</strong> ${rewardPercentOfAccount.toFixed(2)}% of account ($${rewardAmount.toFixed(2)})<br>
        🎯 <strong>R:R Ratio:</strong> ${rr}<br>
        📉 <strong>Price Risk:</strong> ${riskPercentPrice.toFixed(2)}%<br>
        📈 <strong>Price Reward:</strong> ${rewardPercentPrice.toFixed(2)}%<br>
        💰 <strong>Account Balance:</strong> $${balance.toFixed(2)}<br>
        🏷️ <strong>Comment:</strong> ${comment}<br>
        <span style="font-size:11px;color:#666;">⚡ ${symbol} | Type: ${pairType} | Pip Size: ${pipSize}</span>
    `;

    const saveBtn = document.getElementById("saveBtn");
    if (saveBtn) saveBtn.style.display = "block";
}

function saveTrade() {
    if (!window.lastCalculation) {
        alert("Please calculate the trade first!");
        return;
    }
    
    let trades = JSON.parse(localStorage.getItem("trades")) || [];
    let newTrade = {
        id: Date.now(),
        pair: window.lastCalculation.symbol,
        entry: window.lastCalculation.entry,
        stopLoss: window.lastCalculation.stopLoss,
        takeProfit: window.lastCalculation.takeProfit,
        risk: window.lastCalculation.riskPercent,
        reward: window.lastCalculation.rewardPercent,
        side: window.lastCalculation.side,
        lot: window.lastCalculation.lot,
        balance: window.lastCalculation.balance,
        rr: window.lastCalculation.rr,
        riskAmount: window.lastCalculation.riskAmount,
        rewardAmount: window.lastCalculation.rewardAmount,
        timestamp: new Date().toLocaleString()
    };
    
    trades.push(newTrade);
    localStorage.setItem("trades", JSON.stringify(trades));
    alert("✅ Trade saved successfully!");
    
    const saveBtn = document.getElementById("saveBtn");
    if (saveBtn) saveBtn.style.display = "none";
}

// ========== PLANNED TRADES FUNCTIONS ==========
function loadTrades() {
    let trades = JSON.parse(localStorage.getItem("trades")) || [];
    let container = document.getElementById("tradesContainer");
    if (!container) return;
    container.innerHTML = "";
    if (trades.length === 0) {
        container.innerHTML = '<div class="empty-state">📭 No planned trades yet.<br>Go to the Calculator to add some!</div>';
        return;
    }
    trades.forEach((trade, index) => {
        let div = document.createElement("div");
        div.classList.add("trade-card");
        div.innerHTML = `
            <div class="trade-header"><strong>${trade.pair}</strong><span class="side-badge ${trade.side}">${trade.side.toUpperCase()}</span></div>
            <div class="trade-row"><span class="label">Entry:</span><span class="value">${trade.entry}</span></div>
            <div class="trade-row"><span class="label">Stop Loss:</span><span class="value">${trade.stopLoss}</span></div>
            <div class="trade-row"><span class="label">Take Profit:</span><span class="value">${trade.takeProfit}</span></div>
            <div class="trade-row"><span class="label">Risk:</span><span class="value">${trade.risk}% ($${trade.riskAmount})</span></div>
            <div class="trade-row"><span class="label">Reward:</span><span class="value">${trade.reward}% ($${trade.rewardAmount})</span></div>
            <div class="trade-row"><span class="label">R:R:</span><span class="value">${trade.rr || 'N/A'}</span></div>
            <div class="button-group"><button class="journal-btn" onclick="useInJournal(${index})">📝 Use in Journal</button><button class="delete-btn" onclick="deleteTrade(${index})">🗑️ Delete</button></div>
        `;
        container.appendChild(div);
    });
}

function deleteTrade(index) {
    if (confirm("Are you sure you want to delete this trade?")) {
        let trades = JSON.parse(localStorage.getItem("trades")) || [];
        trades.splice(index, 1);
        localStorage.setItem("trades", JSON.stringify(trades));
        loadTrades();
    }
}

function useInJournal(index) {
    let trades = JSON.parse(localStorage.getItem("trades")) || [];
    let trade = trades[index];
    localStorage.setItem("selectedTrade", JSON.stringify(trade));
    window.location.href = "journal.html";
}

// ========== JOURNAL FUNCTIONS ==========
function validateJournalSide() {
    const side = document.getElementById("journalSide").value;
    const entry = parseFloat(document.getElementById("journalEntry").value);
    const stopLoss = parseFloat(document.getElementById("journalStopLoss").value);
    const takeProfit = parseFloat(document.getElementById("journalTakeProfit").value);
    if (isNaN(entry) || isNaN(stopLoss) || isNaN(takeProfit)) return true;
    if (side === "buy") {
        if (stopLoss >= entry) { showMessage("❌ For BUY orders, Stop Loss must be BELOW Entry price!", "error"); return false; }
        if (takeProfit <= entry) { showMessage("❌ For BUY orders, Take Profit must be ABOVE Entry price!", "error"); return false; }
    } else if (side === "sell") {
        if (stopLoss <= entry) { showMessage("❌ For SELL orders, Stop Loss must be ABOVE Entry price!", "error"); return false; }
        if (takeProfit >= entry) { showMessage("❌ For SELL orders, Take Profit must be BELOW Entry price!", "error"); return false; }
    }
    return true;
}

function loadSelectedTrade() {
    const selectedTrade = localStorage.getItem("selectedTrade");
    if (selectedTrade) {
        const trade = JSON.parse(selectedTrade);
        const pairInput = document.getElementById("journalPairInput");
        const pairHidden = document.getElementById("journalPair");
        const sideSelect = document.getElementById("journalSide");
        const entryInput = document.getElementById("journalEntry");
        const stopLossInput = document.getElementById("journalStopLoss");
        const takeProfitInput = document.getElementById("journalTakeProfit");
        if (pairInput && trade.pair) {
            const pairLabel = tradingPairs.find(p => p.value === trade.pair)?.label || trade.pair;
            pairInput.value = pairLabel;
            if (pairHidden) pairHidden.value = trade.pair;
        }
        if (sideSelect) sideSelect.value = trade.side;
        if (entryInput) entryInput.value = trade.entry;
        if (stopLossInput) stopLossInput.value = trade.stopLoss;
        if (takeProfitInput) takeProfitInput.value = trade.takeProfit;
        localStorage.removeItem("selectedTrade");
        showMessage("✅ Trade loaded from planned trades! You can modify values before saving.", "success");
    }
}

// UPDATED: saveJournalEntry with Supabase sync
async function saveJournalEntry() {
    const pair = document.getElementById("journalPair").value;
    const side = document.getElementById("journalSide").value;
    const entry = parseFloat(document.getElementById("journalEntry").value);
    const stopLoss = parseFloat(document.getElementById("journalStopLoss").value);
    const takeProfit = parseFloat(document.getElementById("journalTakeProfit").value);
    const result = document.getElementById("journalResult").value;
    const pnl = parseFloat(document.getElementById("journalPnL").value);
    const notes = document.getElementById("journalNotes").value;
    
    if (!pair) { showMessage("❌ Please select a trading pair!", "error"); return; }
    if (isNaN(entry) || isNaN(stopLoss) || isNaN(takeProfit)) { showMessage("❌ Please fill all required fields!", "error"); return; }
    if (!validateJournalSide()) return;
    
    const journalEntry = {
        id: Date.now(),
        pair: pair, side: side, entry: entry, stopLoss: stopLoss, takeProfit: takeProfit,
        result: result, pnl: isNaN(pnl) ? 0 : pnl, notes: notes,
        timestamp: new Date().toLocaleString(), date: new Date().toISOString()
    };
    
    // If logged in, save to Supabase first
    if (typeof currentUser !== 'undefined' && currentUser) {
        const saved = await window.saveToSupabase(journalEntry);
        if (saved) {
            showMessage("✅ Journal entry saved to cloud!", "success");
            clearForm();
            await loadJournalEntries();
            return;
        }
    }
    
    // Fallback to localStorage
    let journalEntries = JSON.parse(localStorage.getItem("journalTrades")) || [];
    journalEntries.push(journalEntry);
    localStorage.setItem("journalTrades", JSON.stringify(journalEntries));
    
    showMessage("✅ Journal entry saved locally!", "success");
    clearForm();
    await loadJournalEntries();
}

// UPDATED: loadJournalEntries with Supabase fetch
async function loadJournalEntries() {
    const container = document.getElementById("journalEntriesContainer");
    if (!container) return;
    
    let journalEntries = [];
    
    // If logged in, fetch from Supabase
    if (typeof currentUser !== 'undefined' && currentUser) {
        journalEntries = await window.fetchTradesFromSupabase();
    } else {
        // Otherwise use localStorage
        journalEntries = JSON.parse(localStorage.getItem("journalTrades")) || [];
    }
    
    if (journalEntries.length === 0) {
        container.innerHTML = '<div class="empty-state">📭 No journal entries yet.<br>Start by saving your first trade!</div>';
        return;
    }
    
    journalEntries.sort((a, b) => new Date(b.date) - new Date(a.date));
    container.innerHTML = "";
    
    journalEntries.forEach((entry) => {
        const div = document.createElement("div");
        div.classList.add("journal-card");
        const pnlValue = entry.pnl || 0;
        const pnlColor = pnlValue >= 0 ? "#00ff88" : "#ff4444";
        const pnlSign = pnlValue >= 0 ? "+" : "";
        div.innerHTML = `
            <div class="journal-header"><strong>${entry.pair} (${entry.side.toUpperCase()})</strong><span class="journal-result ${entry.result}">${entry.result === 'win' ? 'WIN ✅' : 'LOSS ❌'}</span></div>
            <div class="journal-detail"><span class="label">Entry:</span><span class="value">${entry.entry}</span></div>
            <div class="journal-detail"><span class="label">Stop Loss:</span><span class="value">${entry.stopLoss}</span></div>
            <div class="journal-detail"><span class="label">Take Profit:</span><span class="value">${entry.takeProfit}</span></div>
            <div class="journal-detail"><span class="label">P&L:</span><span class="value" style="color:${pnlColor};">${pnlSign}$${pnlValue.toFixed(2)}</span></div>
            <div class="journal-detail"><span class="label">Date:</span><span class="value">${entry.timestamp}</span></div>
            ${entry.notes ? `<div class="journal-notes">📝 ${entry.notes}</div>` : ''}
            <button class="delete-journal-btn" onclick="deleteJournalEntry(${entry.id})">🗑️ Delete Entry</button>
        `;
        container.appendChild(div);
    });
    
    // Update sync button visibility
    if (typeof updateSyncButtonVisibility === 'function') {
        updateSyncButtonVisibility();
    }
}

// UPDATED: deleteJournalEntry with Supabase delete
async function deleteJournalEntry(id) {
    if (confirm("Are you sure you want to delete this journal entry?")) {
        // If logged in, delete from Supabase
        if (typeof currentUser !== 'undefined' && currentUser) {
            try {
                const { error } = await window.supabaseClient
                    .from('trades')
                    .delete()
                    .eq('id', id);
                
                if (error) throw error;
                showMessage("✅ Journal entry deleted from cloud!", "success");
                await loadJournalEntries();
                return;
            } catch (err) {
                console.error('Delete error:', err);
                alert('Failed to delete from cloud: ' + err.message);
            }
        }
        
        // Fallback to localStorage
        let journalEntries = JSON.parse(localStorage.getItem("journalTrades")) || [];
        journalEntries = journalEntries.filter(entry => entry.id !== id);
        localStorage.setItem("journalTrades", JSON.stringify(journalEntries));
        await loadJournalEntries();
        showMessage("✅ Journal entry deleted locally!", "success");
    }
}

function clearForm() {
    document.getElementById("journalPairInput").value = "";
    document.getElementById("journalPair").value = "";
    document.getElementById("journalSide").value = "buy";
    document.getElementById("journalEntry").value = "";
    document.getElementById("journalStopLoss").value = "";
    document.getElementById("journalTakeProfit").value = "";
    document.getElementById("journalResult").value = "win";
    document.getElementById("journalPnL").value = "";
    document.getElementById("journalNotes").value = "";
}

function showMessage(message, type) {
    const messageDiv = document.getElementById("successMessage");
    if (messageDiv) {
        messageDiv.textContent = message;
        messageDiv.style.display = "block";
        messageDiv.style.background = type === "success" ? "#00ff8822" : "#ff444422";
        messageDiv.style.borderColor = type === "success" ? "#00ff88" : "#ff4444";
        messageDiv.style.color = type === "success" ? "#00ff88" : "#ff4444";
        setTimeout(() => { messageDiv.style.display = "none"; }, 3000);
    }
}

if (document.getElementById("journalSide")) {
    document.getElementById("journalSide").addEventListener("change", function() { validateJournalSide(); });
}

// ========== INITIALIZATION ==========
if (document.getElementById("symbolInput")) initSearchableDropdown("symbolInput", "symbolDropdown", "symbol");
if (document.getElementById("journalPairInput")) initSearchableDropdown("journalPairInput", "journalPairDropdown", "journalPair");
if (document.getElementById("tradesContainer")) loadTrades();
if (document.getElementById("journalEntriesContainer")) { loadJournalEntries(); loadSelectedTrade(); }