// ==================== APPLICATION STATE ====================
    const state = {
      currentTab: 'home',
      walkthroughStep: 1,
      isOnline: true,
      gpsPermissionMode: 'ask', // 'ask' | 'granted'
      gpsGrantedForCurrentAlert: false,
      alertPhase: 'idle', // 'idle' | 'permission' | 'ready' | 'sending' | 'sent' | 'failed'
      contacts: [
        { id: 'c1', name: 'Amma', role: 'Primary contact', phone: '+91 98450 11223', selected: true },
        { id: 'c2', name: 'Friend', role: 'Emergency contact', phone: '+91 99001 44556', selected: true },
        { id: 'c3', name: 'Sibling', role: 'Emergency contact', phone: '+91 97412 77889', selected: true }
      ],
      timers: []
    };
    const defaultContacts = JSON.stringify(state.contacts);

    // ==================== INITIALIZATION ====================
    document.addEventListener('DOMContentLoaded', () => {
      updateClock();
      setInterval(updateClock, 30000);
      renderContacts();
      updateHomeContactSummary();
      setWalkthroughStep(1);
    });

    function updateClock() {
      const now = new Date();
      const hrs = now.getHours();
      const mins = String(now.getMinutes()).padStart(2, '0');
      const formatted = `${hrs % 12 || 12}:${mins}`;
      document.getElementById('phoneClock').textContent = formatted;
    }

    function clearPendingTimers() {
      state.timers.forEach(t => clearTimeout(t));
      state.timers = [];
    }

    // ==================== SYSTEM ARCHITECTURE LOG (SLIDE 03) ====================
    function addLog(layer, message, colorClass = 'text-slate-300') {
      const logBox = document.getElementById('architectureLog');
      const entry = document.createElement('div');
      entry.className = colorClass;
      entry.textContent = `[${layer}] ${message}`;
      logBox.appendChild(entry);
      logBox.scrollTop = logBox.scrollHeight;
    }

    function clearEventLog() {
      document.getElementById('architectureLog').innerHTML = '';
    }

    // ==================== NAVIGATION & WALKTHROUGH STEPPER ====================
    function switchTab(tab) {
      state.currentTab = tab;

      // Toggle Screens
      document.getElementById('screen-home').classList.toggle('hidden', tab !== 'home');
      document.getElementById('screen-contacts').classList.toggle('hidden', tab !== 'contacts');
      document.getElementById('screen-alert').classList.toggle('hidden', tab !== 'alert');

      // Update Bottom Nav Styling
      const navHome = document.getElementById('nav-home');
      const navContacts = document.getElementById('nav-contacts');
      const navAlert = document.getElementById('nav-alert');

      [navHome, navContacts, navAlert].forEach(el => {
        el.classList.remove('text-rose-600');
        el.classList.add('text-slate-400');
      });

      if (tab === 'home') {
        navHome.classList.add('text-rose-600');
        navHome.classList.remove('text-slate-400');
        if (state.alertPhase === 'idle') setWalkthroughStep(1);
      } else if (tab === 'contacts') {
        navContacts.classList.add('text-rose-600');
        navContacts.classList.remove('text-slate-400');
        renderContacts();
      } else if (tab === 'alert') {
        navAlert.classList.add('text-rose-600');
        navAlert.classList.remove('text-slate-400');
      }
    }

    function setWalkthroughStep(step) {
      state.walkthroughStep = step;
      document.getElementById('walkthroughBadge').textContent = `Step ${step} of 5`;

      for (let i = 1; i <= 5; i++) {
        const btn = document.getElementById(`step-btn-${i}`);
        const num = btn.querySelector('span');
        if (i === step) {
          btn.className = 'w-full text-left p-2.5 rounded-xl border transition flex items-center gap-3 bg-rose-500/15 border-rose-500/40';
          num.className = 'w-6 h-6 rounded-full bg-rose-600 text-white text-xs font-bold flex items-center justify-center shrink-0';
        } else if (i < step) {
          btn.className = 'w-full text-left p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 transition flex items-center gap-3';
          num.className = 'w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0';
        } else {
          btn.className = 'w-full text-left p-2.5 rounded-xl border border-slate-800 bg-slate-800/40 hover:bg-slate-800 transition flex items-center gap-3';
          num.className = 'w-6 h-6 rounded-full bg-slate-700 text-slate-300 text-xs font-bold flex items-center justify-center shrink-0';
        }
      }
    }

    function jumpToStep(step) {
      if (step === 1) {
        cancelAlertToHome();
      } else if (step === 2) {
        cancelAlertToHome();
        setWalkthroughStep(2); // Home screen, ready for the SOS tap
      } else if (step === 3) {
        state.gpsGrantedForCurrentAlert = false;
        state.gpsPermissionMode = 'ask';
        updateGpsSimUI();
        initiateSOS();
      } else if (step === 4) {
        state.gpsGrantedForCurrentAlert = true;
        switchTab('alert');
        showAlertReadyView();
        setWalkthroughStep(4);
      } else if (step === 5) {
        state.gpsGrantedForCurrentAlert = true;
        switchTab('alert');
        dispatchEmergencyAlert(true); // Fast-forward to response
      }
    }

    // ==================== SAFETY CHECK-IN ("I'M SAFE") ====================
    function sendSafetyCheckIn() {
      const selected = state.contacts.filter(c => c.selected);
      if (selected.length === 0) {
        showToast('No Contacts Selected', 'Select at least one trusted contact in Contacts first.', 'warning');
        return;
      }

      if (!state.isOnline) {
        addLog('05 NOTIFY', 'Safety check-in failed: Mobile data offline.', 'text-amber-400');
        showToast('Offline Mode Active', 'Cannot send check-in without mobile data. Try calling directly.', 'warning');
        return;
      }

      const names = selected.map(c => c.name).join(', ');
      addLog('03 ALERT', `Safety Check-in ("I'm Safe") sent to ${names}.`, 'text-emerald-400');
      showToast("Safety Check-in Sent", `"I'm safe" status shared with ${names}.`, 'success');
    }

    // ==================== TRUSTED CONTACTS MANAGEMENT ====================
    function renderContacts() {
      const container = document.getElementById('contactsListContainer');
      container.innerHTML = '';

      state.contacts.forEach(contact => {
        const card = document.createElement('div');
        card.className = `p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${
          contact.selected ? 'bg-white border-slate-200 shadow-2xs' : 'bg-slate-100/70 border-slate-200/60 opacity-75'
        }`;

        const initials = contact.name.slice(0, 2).toUpperCase();
        const badgeStyle = contact.role === 'Primary contact'
          ? 'bg-rose-50 text-rose-700 border-rose-200'
          : 'bg-slate-100 text-slate-700 border-slate-200';

        card.innerHTML = `
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-10 h-10 rounded-full ${contact.selected ? 'bg-slate-900 text-white' : 'bg-slate-300 text-slate-600'} font-bold text-xs flex items-center justify-center shrink-0">
              ${initials}
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-xs font-extrabold text-slate-900 truncate">${escapeHtml(contact.name)}</span>
                <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badgeStyle}">${escapeHtml(contact.role)}</span>
              </div>
              <div class="text-[11px] text-slate-500 mt-0.5 font-mono">${escapeHtml(contact.phone)}</div>
              <div class="flex items-center gap-3 mt-1.5">
                <button onclick="openEditContactModal('${contact.id}')" class="text-[11px] font-semibold text-slate-600 hover:text-slate-900">Edit</button>
                ${state.contacts.length > 1 ? `<button onclick="deleteContact('${contact.id}')" class="text-[11px] font-semibold text-rose-600 hover:text-rose-700">Remove</button>` : ''}
              </div>
            </div>
          </div>

          <!-- Toggle Switch -->
          <button onclick="toggleContactSelection('${contact.id}')" aria-label="Toggle ${escapeHtml(contact.name)}" class="w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${contact.selected ? 'bg-rose-600' : 'bg-slate-300'}">
            <div class="w-5 h-5 rounded-full bg-white shadow transform transition-transform ${contact.selected ? 'translate-x-5' : 'translate-x-0'}"></div>
          </button>
        `;
        container.appendChild(card);
      });

      const selectedCount = state.contacts.filter(c => c.selected).length;
      document.getElementById('contactsSelectedBadge').textContent = `${selectedCount} of ${state.contacts.length} selected`;
      updateHomeContactSummary();
    }

    function toggleContactSelection(id) {
      const target = state.contacts.find(c => c.id === id);
      if (target) {
        target.selected = !target.selected;
        addLog('04 DB', `${target.name} alert toggle set to ${target.selected ? 'ON' : 'OFF'}.`, 'text-slate-300');
        renderContacts();
      }
    }

    function updateHomeContactSummary() {
      const selected = state.contacts.filter(c => c.selected);
      document.getElementById('homeActiveContactsCount').textContent = `${selected.length} Active`;
      document.getElementById('homeContactsSummary').textContent = selected.length > 0
        ? selected.map(c => c.name).join(', ')
        : 'None selected';
    }

    function openAddContactModal() {
      document.getElementById('contactModalTitle').textContent = 'Add Trusted Contact';
      document.getElementById('editContactId').value = '';
      document.getElementById('contactNameInput').value = '';
      document.getElementById('contactRoleInput').value = 'Emergency contact';
      document.getElementById('contactPhoneInput').value = '';
      document.getElementById('contactModal').classList.remove('hidden');
    }

    function openEditContactModal(id) {
      const c = state.contacts.find(item => item.id === id);
      if (!c) return;
      document.getElementById('contactModalTitle').textContent = 'Edit Trusted Contact';
      document.getElementById('editContactId').value = c.id;
      document.getElementById('contactNameInput').value = c.name;
      document.getElementById('contactRoleInput').value = c.role;
      document.getElementById('contactPhoneInput').value = c.phone;
      document.getElementById('contactModal').classList.remove('hidden');
    }

    function closeContactModal() {
      document.getElementById('contactModal').classList.add('hidden');
    }

    function saveContactForm(e) {
      e.preventDefault();
      const id = document.getElementById('editContactId').value;
      const name = document.getElementById('contactNameInput').value.trim();
      const role = document.getElementById('contactRoleInput').value;
      const phone = document.getElementById('contactPhoneInput').value.trim();

      if (!name || !phone) return;

      if (id) {
        const existing = state.contacts.find(c => c.id === id);
        if (existing) {
          existing.name = name;
          existing.role = role;
          existing.phone = phone;
          addLog('04 DB', `Updated trusted contact: ${name}.`, 'text-sky-400');
        }
      } else {
        state.contacts.push({
          id: 'c_' + Date.now(),
          name,
          role,
          phone,
          selected: true
        });
        addLog('04 DB', `Added new trusted contact: ${name} (${role}).`, 'text-emerald-400');
      }

      closeContactModal();
      renderContacts();
      showToast('Contacts Updated', `${name} saved to your trusted network.`, 'success');
    }

    function deleteContact(id) {
      const target = state.contacts.find(c => c.id === id);
      state.contacts = state.contacts.filter(c => c.id !== id);
      if (target) {
        addLog('04 DB', `Removed ${target.name} from trusted contacts.`, 'text-amber-400');
      }
      renderContacts();
    }

    // ==================== SOS EMERGENCY FLOW (SLIDES 04, 09, 10) ====================
    function initiateSOS() {
      clearPendingTimers();
      switchTab('alert');
      document.getElementById('navAlertDot').classList.remove('hidden');

      addLog('01 UI', 'SOS button tapped — initiating alert flow.', 'text-rose-400');
      setWalkthroughStep(2);

      // Step 3: Check Location Consent / Permission
      if (state.gpsPermissionMode === 'ask' && !state.gpsGrantedForCurrentAlert) {
        state.alertPhase = 'permission';
        document.getElementById('alertTopHeader').className = 'bg-slate-900 text-white px-5 pt-3 pb-5 rounded-b-[28px] shadow-md transition-colors';
        document.getElementById('alertMainHeading').textContent = 'LOCATION CHECK';
        document.getElementById('alertSubHeading').textContent = 'Step 3 · Confirm permission & GPS status';

        document.getElementById('alert-permission-view').classList.remove('hidden');
        document.getElementById('alert-ready-view').classList.add('hidden');
        document.getElementById('alert-live-view').classList.add('hidden');
        setWalkthroughStep(3);
      } else {
        state.gpsGrantedForCurrentAlert = true;
        showAlertReadyView();
      }
    }

    function grantLocationConsent() {
      state.gpsGrantedForCurrentAlert = true;
      addLog('02 PHONE', 'Location permission granted. GPS coordinates locked.', 'text-emerald-400');
      showAlertReadyView();
    }

    function denyLocationConsent() {
      state.gpsGrantedForCurrentAlert = false;
      addLog('02 PHONE', 'Location permission declined. Preparing alert without GPS.', 'text-amber-400');
      showAlertReadyView();
    }

    function showAlertReadyView() {
      state.alertPhase = 'ready';
      setWalkthroughStep(4);

      document.getElementById('alertTopHeader').className = 'bg-rose-600 text-white px-5 pt-3 pb-5 rounded-b-[28px] shadow-md transition-colors';
      document.getElementById('alertMainHeading').textContent = 'SOS ALERT READY';
      document.getElementById('alertSubHeading').textContent = 'Share current location with selected contacts?';

      document.getElementById('alert-permission-view').classList.add('hidden');
      document.getElementById('alert-ready-view').classList.remove('hidden');
      document.getElementById('alert-live-view').classList.add('hidden');

      // Update Location Card based on GPS Consent
      if (state.gpsGrantedForCurrentAlert) {
        document.getElementById('gpsPinDot').className = 'w-2 h-2 rounded-full bg-emerald-500';
        document.getElementById('locationCardTitle').textContent = 'Live GPS Location Captured';
        document.getElementById('locationAccuracyBadge').textContent = '±12m accurate';
        document.getElementById('locationAccuracyBadge').className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200';
        document.getElementById('locationAddressText').textContent = 'MG Road, Bengaluru, Karnataka';
        document.getElementById('locationCoordsText').textContent = '12.9716° N';
      } else {
        document.getElementById('gpsPinDot').className = 'w-2 h-2 rounded-full bg-amber-500';
        document.getElementById('locationCardTitle').textContent = 'Location Access Disabled';
        document.getElementById('locationAccuracyBadge').textContent = 'No GPS attached';
        document.getElementById('locationAccuracyBadge').className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200';
        document.getElementById('locationAddressText').textContent = 'Alert will send without live map link';
        document.getElementById('locationCoordsText').textContent = '--';
      }

      // Render Selected Recipients
      const recipientsContainer = document.getElementById('alertRecipientsList');
      const selected = state.contacts.filter(c => c.selected);
      if (selected.length === 0) {
        recipientsContainer.innerHTML = `<span class="text-xs text-rose-600 font-semibold">No contacts selected! Tap Edit to choose contacts.</span>`;
      } else {
        recipientsContainer.innerHTML = selected.map(c => `
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800">
            <span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
            ${escapeHtml(c.name)}
          </span>
        `).join('');
      }
    }

    function dispatchEmergencyAlert(instantResponse = false) {
      const selected = state.contacts.filter(c => c.selected);
      if (selected.length === 0) {
        showToast('Select a Contact', 'Please select at least one trusted contact first.', 'warning');
        switchTab('contacts');
        return;
      }

      clearPendingTimers();
      state.alertPhase = 'sending';
      setWalkthroughStep(4);

      document.getElementById('alert-permission-view').classList.add('hidden');
      document.getElementById('alert-ready-view').classList.add('hidden');
      document.getElementById('alert-live-view').classList.remove('hidden');
      document.getElementById('contactResponseCard').classList.add('hidden');
      document.getElementById('offlineFallbackBox').classList.add('hidden');

      // Set Status: Sending...
      document.getElementById('alertMainHeading').textContent = 'SENDING SOS...';
      document.getElementById('alertSubHeading').textContent = 'Preparing alert message & notifying contacts';
      document.getElementById('alertStatusTitle').textContent = 'Sending Alert...';
      document.getElementById('alertStatusDesc').textContent = 'Transmitting emergency payload to SafeGuard Alert Service...';
      document.getElementById('alertStatusIcon').className = 'w-10 h-10 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0';
      document.getElementById('alertStatusIcon').innerHTML = `
        <svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
        </svg>
      `;

      // Populate Pending Delivery Rows
      renderDeliveryRows(selected, 'sending');
      addLog('03 ALERT', 'Assembling alert message + location link...', 'text-amber-300');

      const delay = instantResponse ? 150 : 1200;

      const t1 = setTimeout(() => {
        // Check Network Status (Offline Safeguard)
        if (!state.isOnline) {
          state.alertPhase = 'failed';
          document.getElementById('alertTopHeader').className = 'bg-amber-600 text-white px-5 pt-3 pb-5 rounded-b-[28px] shadow-md transition-colors';
          document.getElementById('alertMainHeading').textContent = 'ALERT FAILED';
          document.getElementById('alertSubHeading').textContent = 'No mobile data connectivity detected';

          document.getElementById('alertStatusTitle').textContent = 'Failed — No Data Connection';
          document.getElementById('alertStatusDesc').textContent = 'Unable to reach notification server. Please place a direct emergency call.';
          document.getElementById('alertStatusIcon').className = 'w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0';
          document.getElementById('alertStatusIcon').innerHTML = `<span class="font-black text-base">!</span>`;
          document.getElementById('offlineFallbackBox').classList.remove('hidden');
          const numbers = selected.map(c => c.phone.replace(/[^+\d]/g, '')).join(',');
          document.getElementById('smsBackupLink').href = `sms:${numbers}?body=${encodeURIComponent('SOS! I need help. Please call me now.')}`;

          renderDeliveryRows(selected, 'failed');
          addLog('05 NOTIFY', 'ALERT FAILED: No data connectivity. Fallback activated.', 'text-rose-400');
          return;
        }

        // Online Success -> Sent
        state.alertPhase = 'sent';
        document.getElementById('alertTopHeader').className = 'bg-rose-600 text-white px-5 pt-3 pb-5 rounded-b-[28px] shadow-md transition-colors';
        document.getElementById('alertMainHeading').textContent = 'SOS ALERT SENT';
        document.getElementById('alertSubHeading').textContent = 'Trusted contacts have been notified';

        document.getElementById('alertStatusTitle').textContent = 'Alert Sent Successfully';
        document.getElementById('alertStatusDesc').textContent = state.gpsGrantedForCurrentAlert
          ? 'Emergency SMS & Push sent with live GPS map link.'
          : 'Emergency SMS & Push sent (GPS location omitted).';
        document.getElementById('alertStatusIcon').className = 'w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0';
        document.getElementById('alertStatusIcon').innerHTML = `
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.6" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        `;

        renderDeliveryRows(selected, 'sent');
        addLog('05 NOTIFY', `Alert delivered to ${selected.map(c => c.name).join(', ')}.`, 'text-emerald-400');

        // Simulate Step 5: Contact Responds (Slide 10)
        const responseDelay = instantResponse ? 300 : 2200;
        const t2 = setTimeout(() => {
          if (state.alertPhase !== 'sent') return;
          setWalkthroughStep(5);
          const primaryResponder = selected[0];
          document.getElementById('responderNameText').textContent = state.gpsGrantedForCurrentAlert
            ? `${primaryResponder.name} viewed your location & is calling`
            : `${primaryResponder.name} got your alert & is calling`;
          document.getElementById('answerCallLink').href = `tel:${primaryResponder.phone.replace(/[^+\d]/g, '')}`;
          document.getElementById('contactResponseCard').classList.remove('hidden');
          addLog('06 RESPOND', `${primaryResponder.name} opened the alert and initiated callback.`, 'text-emerald-300');
        }, responseDelay);
        state.timers.push(t2);

      }, delay);

      state.timers.push(t1);
    }

    function renderDeliveryRows(contactsList, status) {
      const container = document.getElementById('deliveryContactsList');
      const badge = document.getElementById('deliveryCountBadge');

      if (status === 'sent') {
        badge.textContent = `${contactsList.length}/${contactsList.length} Delivered`;
        badge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200';
      } else if (status === 'failed') {
        badge.textContent = `0/${contactsList.length} Failed`;
        badge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200';
      } else {
        badge.textContent = `Sending...`;
        badge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200';
      }

      container.innerHTML = contactsList.map(c => {
        let statusPill = `<span class="text-[10px] font-semibold text-amber-600">Sending...</span>`;
        if (status === 'sent') {
          statusPill = `<span class="text-[10px] font-bold text-emerald-600 flex items-center gap-1">✓ Delivered</span>`;
        } else if (status === 'failed') {
          statusPill = `<span class="text-[10px] font-bold text-rose-600">✕ Failed</span>`;
        }

        return `
          <div class="flex items-center justify-between py-1.5 px-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <div>
              <div class="text-xs font-bold text-slate-800">${escapeHtml(c.name)}</div>
              <div class="text-[10px] text-slate-500 font-mono">${escapeHtml(c.phone)}</div>
            </div>
            ${statusPill}
          </div>
        `;
      }).join('');
    }

    function retryAlertOnline() {
      if (!state.isOnline) {
        toggleNetworkMode(); // Help presenter switch back online if clicked
      }
      dispatchEmergencyAlert();
    }

    function resolveEmergencySituation() {
      clearPendingTimers();
      const notified = state.alertPhase === 'sent' && state.isOnline;
      state.alertPhase = 'idle';
      state.gpsGrantedForCurrentAlert = false;
      document.getElementById('navAlertDot').classList.add('hidden');

      addLog('06 CLOSE', 'Situation marked as RESOLVED by user. Incident closed.', 'text-emerald-400');
      switchTab('home');
      setWalkthroughStep(1);
      showToast('Situation Resolved', notified
        ? 'Your trusted contacts have been updated that you are safe.'
        : 'Your contacts have NOT been updated. Call them to say you are safe.',
        notified ? 'success' : 'warning');
    }

    function cancelAlertToHome() {
      clearPendingTimers();
      state.alertPhase = 'idle';
      state.gpsGrantedForCurrentAlert = false;
      document.getElementById('navAlertDot').classList.add('hidden');
      switchTab('home');
      setWalkthroughStep(1);
    }

    // ==================== SIMULATION CONTROLS (NETWORK & GPS) ====================
    function toggleNetworkMode() {
      state.isOnline = !state.isOnline;

      const netBtn = document.getElementById('netToggleBtn');
      const simDot = document.getElementById('simNetDot');
      const simDesc = document.getElementById('simNetDesc');
      const statusLabel = document.getElementById('statusNetLabel');
      const offlineBanner = document.getElementById('offlineBanner');

      if (state.isOnline) {
        netBtn.textContent = 'Online';
        netBtn.className = 'px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold shrink-0 transition';
        simDot.className = 'w-2 h-2 rounded-full bg-emerald-400';
        simDesc.textContent = 'Online (4G/5G Active) — Normal alert delivery';
        statusLabel.textContent = '5G';
        statusLabel.className = 'text-[10px] font-bold tracking-tight text-emerald-400';
        offlineBanner.classList.add('hidden');
        addLog('02 PHONE', 'Network status changed to ONLINE (5G).', 'text-emerald-400');
      } else {
        netBtn.textContent = 'Offline';
        netBtn.className = 'px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold shrink-0 transition';
        simDot.className = 'w-2 h-2 rounded-full bg-amber-400';
        simDesc.textContent = 'Offline (No Data) — Triggers Fallback Path';
        statusLabel.textContent = 'NO DATA';
        statusLabel.className = 'text-[10px] font-bold tracking-tight text-amber-400';
        offlineBanner.classList.remove('hidden');
        addLog('02 PHONE', 'Network status changed to OFFLINE (No Data).', 'text-amber-400');
      }
    }

    function toggleGpsPermission() {
      state.gpsPermissionMode = state.gpsPermissionMode === 'ask' ? 'granted' : 'ask';
      updateGpsSimUI();
    }

    function updateGpsSimUI() {
      const btn = document.getElementById('gpsToggleBtn');
      const desc = document.getElementById('simGpsDesc');
      if (state.gpsPermissionMode === 'ask') {
        btn.textContent = 'Ask Each Time';
        desc.textContent = 'Shows Consent Prompt on SOS (Slide 10)';
      } else {
        btn.textContent = 'Pre-Granted';
        desc.textContent = 'Skips prompt & captures GPS immediately';
      }
    }

    function toggleDemoPanel() {
      const panel = document.getElementById('demoControlPanel');
      panel.classList.toggle('hidden');
    }

    function resetPrototype() {
      clearPendingTimers();
      state.isOnline = true;
      state.gpsPermissionMode = 'ask';
      state.gpsGrantedForCurrentAlert = false;
      state.alertPhase = 'idle';

      state.contacts = JSON.parse(defaultContacts);
      renderContacts();
      closeContactModal();
      closeHelplineModal();
      hideToast();

      // Reset UI flags
      document.getElementById('netToggleBtn').textContent = 'Online';
      document.getElementById('netToggleBtn').className = 'px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold shrink-0 transition';
      document.getElementById('simNetDot').className = 'w-2 h-2 rounded-full bg-emerald-400';
      document.getElementById('simNetDesc').textContent = 'Online (4G/5G Active) — Normal alert delivery';
      document.getElementById('statusNetLabel').textContent = '5G';
      document.getElementById('statusNetLabel').className = 'text-[10px] font-bold tracking-tight text-emerald-400';
      document.getElementById('offlineBanner').classList.add('hidden');
      document.getElementById('navAlertDot').classList.add('hidden');

      updateGpsSimUI();
      clearEventLog();
      addLog('01 UI', 'Prototype reset to initial presentation state.', 'text-emerald-400');
      switchTab('home');
      setWalkthroughStep(1);
    }

    // ==================== MODALS & TOAST HELPERS ====================
    function openHelplineModal() {
      document.getElementById('helplineModal').classList.remove('hidden');
    }

    function closeHelplineModal() {
      document.getElementById('helplineModal').classList.add('hidden');
    }

    function logEmergencyCall(label = '112 Emergency Helpline') {
      closeHelplineModal();
      addLog('FALLBACK', `Direct emergency dial triggered: ${label}.`, 'text-rose-400');
      showToast('Emergency Call', `Dialing ${label}...`, 'warning');
    }

    let toastTimeout = null;

    function showToast(title, message, type = 'success') {
      const toast = document.getElementById('inAppToast');
      const iconBox = document.getElementById('toastIcon');
      document.getElementById('toastTitle').textContent = title;
      document.getElementById('toastMessage').textContent = message;

      if (type === 'warning') {
        iconBox.className = 'w-7 h-7 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 mt-0.5';
        iconBox.innerHTML = '<span class="font-black text-xs">!</span>';
      } else {
        iconBox.className = 'w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5';
        iconBox.innerHTML = '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>';
      }

      toast.classList.remove('hidden');
      if (toastTimeout) clearTimeout(toastTimeout);
      toastTimeout = setTimeout(() => {
        hideToast();
      }, 3500);
    }

    function hideToast() {
      document.getElementById('inAppToast').classList.add('hidden');
    }

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    // ==================== DIRECT APP SCREEN ====================
    // Opens straight to the app. Add ?demo to the address for the presentation view.
    document.addEventListener('DOMContentLoaded', () => {
      if (new URLSearchParams(location.search).has('demo')) return;
      document.body.classList.add('app');
      const syncNetwork = () => { if (state.isOnline !== navigator.onLine) toggleNetworkMode(); };
      window.addEventListener('online', syncNetwork);
      window.addEventListener('offline', syncNetwork);
      syncNetwork();
    });

    function toggleWhy(show) {
      document.getElementById('whyModal').classList.toggle('hidden', !show);
    }

    // ==================== VOICE OPERATION ====================
    let recognition = null;
    let voiceOn = false;

    function setVoice(on) {
      voiceOn = on;
      document.getElementById('voiceBtn').textContent = on ? '🎤 Voice: Listening' : '🎤 Voice: Off';
    }

    function toggleVoice() {
      if (voiceOn) { setVoice(false); recognition.stop(); return; }
      const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Speech) {
        showToast('Voice Not Supported', 'This browser has no voice recognition. Try Chrome.', 'warning');
        return;
      }
      recognition = new Speech();
      recognition.lang = 'en-IN';
      recognition.continuous = true;
      recognition.onresult = e => handleVoiceCommand(e.results[e.results.length - 1][0].transcript);
      recognition.onerror = e => {
        if (e.error === 'no-speech') return;
        setVoice(false);
        showToast('Voice Stopped', e.error === 'network' ? 'Voice needs internet here. Tap SOS or call 112.' : 'Check microphone permission, or tap SOS.', 'warning');
      };
      recognition.onend = () => { if (voiceOn) recognition.start(); };
      recognition.start();
      setVoice(true);
    }

    function handleVoiceCommand(text) {
      const said = text.toLowerCase();
      const active = ['sending', 'sent', 'failed'].includes(state.alertPhase);
      if (/\b(i am|i'm) safe\b/.test(said)) {
        active ? resolveEmergencySituation() : sendSafetyCheckIn();
      } else if (/\bsend\b/.test(said)) {
        if (['ready', 'permission'].includes(state.alertPhase)) dispatchEmergencyAlert();
      } else if (/\bcall\b/.test(said)) {
        openHelplineModal();
      } else if (/\b(help|sos|emergency)\b/.test(said)) {
        if (!active) initiateSOS();
      }
    }
