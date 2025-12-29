document.addEventListener('DOMContentLoaded', () => {
    // Set year in footer
    document.getElementById('year').textContent = new Date().getFullYear();

    // Header button elements
    const homeBtn = document.getElementById('homeBtn');
    const backupBtn = document.getElementById('backupBtn');
    const backupMenu = document.getElementById('backupMenu');
    const exportBtn = document.getElementById('exportBtn');
    const importBtn = document.getElementById('importBtn');
    const importFileInput = document.getElementById('importFileInput');
    const notificationBtn = document.getElementById('notificationBtn');
    const notificationBadge = document.getElementById('notificationBadge');
    const notificationPanel = document.getElementById('notificationPanel');
    const notificationContent = document.getElementById('notificationContent');
    const closeNotification = document.getElementById('closeNotification');

    // 2. Spaced Repetition Logic
    // Standard intervals: Day 0 (Learn), Day 1, Day 3, Day 7, Day 14, Day 30, Day 60
    const intervals = [0, 1, 3, 7, 14, 30, 60];
    let currentSchedule = [];
    let currentTopic = "";
    let currentSessionId = null; // Track the current session ID

    const topicInput = document.getElementById('topicInput');
    const generateBtn = document.getElementById('generateBtn');
    const resetBtn = document.getElementById('resetBtn');
    const gitSection = document.getElementById('gitSection');
    const gitTree = document.getElementById('gitTree');

    const previewSection = document.getElementById('previewSection');
    const timeline = document.getElementById('timeline');
    const scheduleMeta = document.getElementById('scheduleMeta');

    const formatDate = (date) => {
        return date.toLocaleDateString('en-US', {
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    // --- LocalStorage & Cleanup Logic ---
    const STORAGE_KEY = 'memoryCurve_schedules';
    const CLEANUP_DAYS = 7; // Remove completed schedules after 7 days

    const cleanupOldEntries = () => {
        const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        const now = new Date();

        const activeData = data.filter(session => {
            // Check if all sessions are completed
            const allCompleted = session.schedule.every(item => item.completed);

            if (!allCompleted) {
                return true; // Keep incomplete schedules
            }

            // If completed, check if completionDate exists and is older than CLEANUP_DAYS
            if (session.completionDate) {
                const completionDate = new Date(session.completionDate);
                const daysSinceCompletion = Math.floor((now - completionDate) / (1000 * 60 * 60 * 24));

                if (daysSinceCompletion >= CLEANUP_DAYS) {
                    console.log(`Removing completed schedule: ${session.topic} (completed ${daysSinceCompletion} days ago)`);
                    return false; // Remove old completed schedule
                }
            }

            return true; // Keep recently completed schedules
        });

        // Save cleaned data if anything was removed
        if (activeData.length !== data.length) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(activeData));
            console.log(`Cleaned up ${data.length - activeData.length} old completed schedule(s)`);
        }
    };

    // --- Core Logic ---

    const generateSchedule = () => {
        const topic = topicInput.value.trim();
        if (!topic) {
            alert("Please enter a topic to learn.");
            return;
        }

        currentTopic = topic;
        currentSchedule = [];
        const startDate = new Date();

        intervals.forEach((days, index) => {
            const date = new Date(startDate);
            date.setDate(startDate.getDate() + days);

            currentSchedule.push({
                repNumber: index + 1,
                totalReps: intervals.length,
                daysOffset: days,
                date: date,
                dateString: formatDate(date),
                isToday: days === 0,
                completed: false // Initialize as not completed
            });
        });

        // Auto-save to LocalStorage and get the new ID
        currentSessionId = saveToLocalStorage(currentTopic, currentSchedule);

        renderPreview();
    };

    const toggleSessionCompletion = (index) => {
        if (!currentSchedule[index]) return;

        // Toggle state
        currentSchedule[index].completed = !currentSchedule[index].completed;

        // Update UI immediately
        renderPreview();

        // Update Storage
        updateSessionInStorage();

        // Update notifications
        updateNotifications();
    };

    const renderPreview = () => {
        timeline.innerHTML = '';
        scheduleMeta.textContent = `${currentSchedule.length} sessions over 60 days`;

        const now = new Date();
        now.setHours(0, 0, 0, 0); // Normalize to midnight

        currentSchedule.forEach((item, index) => {
            const div = document.createElement('div');
            div.className = `timeline-item ${item.completed ? 'completed' : ''}`;

            // Ensure date is a Date object
            const itemDate = new Date(item.date);
            itemDate.setHours(0, 0, 0, 0);

            const diffTime = itemDate - now;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            // Determine if checkbox should be disabled (future dates only)
            const isFuture = diffDays > 0;
            const isDisabled = isFuture ? 'disabled' : '';

            let statusHtml = '';
            if (item.completed) {
                statusHtml = `<span class="status-badge status-done">Done</span>`;
            } else if (diffDays < 0) {
                statusHtml = `<span class="status-badge status-past">Overdue / Past</span>`;
            } else if (diffDays === 0) {
                statusHtml = `<span class="status-badge status-today">Due Today</span>`;
            } else {
                statusHtml = `<span class="status-badge status-upcoming">In ${diffDays} days</span>`;
            }

            const title = item.repNumber === 1 ? "First Learning Session" : `Repetition ${item.repNumber - 1}`;

            // Re-format date string in case it was loaded from JSON
            const dateStr = itemDate.toLocaleDateString('en-US', {
                weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'
            });

            div.innerHTML = `
                <div class="checkbox-wrapper">
                    <input type="checkbox" class="t-checkbox" data-index="${index}" ${item.completed ? 'checked' : ''} ${isDisabled}>
                    <span class="checkmark"></span>
                </div>
                <div class="t-content">
                    <div class="t-date">${dateStr}</div>
                    <div class="t-info">${title}</div>
                    <div class="t-status">${statusHtml}</div>
                </div>
            `;
            timeline.appendChild(div);
        });

        // Add event listeners for checkboxes after DOM is updated
        setTimeout(() => {
            timeline.querySelectorAll('.t-checkbox').forEach(cb => {
                // Skip disabled checkboxes
                if (cb.disabled) return;

                cb.addEventListener('click', (e) => {
                    e.stopPropagation(); // Prevent row click
                    const idx = parseInt(e.target.dataset.index);
                    toggleSessionCompletion(idx);
                });
            });

            // Add click listener to the entire row for better UX
            timeline.querySelectorAll('.timeline-item').forEach(item => {
                item.addEventListener('click', (e) => {
                    // If the user clicked the checkbox or checkmark, don't toggle
                    if (e.target.classList.contains('t-checkbox') ||
                        e.target.classList.contains('checkmark') ||
                        e.target.closest('.checkbox-wrapper')) {
                        return;
                    }

                    // Otherwise, toggle the checkbox (only if not disabled)
                    const checkbox = item.querySelector('.t-checkbox');
                    if (checkbox && !checkbox.disabled) {
                        const idx = parseInt(checkbox.dataset.index);
                        toggleSessionCompletion(idx);
                    }
                });
            });
        }, 0);

        previewSection.style.display = 'block';
        previewSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    // --- LocalStorage Logic (STORAGE_KEY defined above) ---

    const saveToLocalStorage = (topic, schedule) => {
        const existingData = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');

        // Create a unique ID for this session
        const id = Date.now().toString();

        // Convert Date objects in schedule to ISO strings for storage
        const serializableSchedule = schedule.map(item => ({
            ...item,
            date: item.date.toISOString()
        }));

        const newSession = {
            id: id,
            topic: topic,
            createdAt: new Date().toISOString(),
            schedule: serializableSchedule
        };

        existingData.push(newSession);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(existingData));

        // Refresh the history view
        loadHistory();

        return id; // Return the new ID
    };

    const updateSessionInStorage = () => {
        if (!currentSessionId) return;

        const existingData = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        const sessionIndex = existingData.findIndex(item => item.id === currentSessionId);

        if (sessionIndex !== -1) {
            const serializableSchedule = currentSchedule.map(item => ({
                ...item,
                date: item.date.toISOString()
            }));

            existingData[sessionIndex].schedule = serializableSchedule;

            // Check if all sessions are now completed
            const allCompleted = currentSchedule.every(item => item.completed);
            if (allCompleted && !existingData[sessionIndex].completionDate) {
                // Set completion date when all sessions are first marked complete
                existingData[sessionIndex].completionDate = new Date().toISOString();
                console.log(`All sessions completed for: ${existingData[sessionIndex].topic}`);
            } else if (!allCompleted && existingData[sessionIndex].completionDate) {
                // Remove completion date if user unchecks something
                delete existingData[sessionIndex].completionDate;
            }

            localStorage.setItem(STORAGE_KEY, JSON.stringify(existingData));
            loadHistory(); // Refresh history to show updated progress
        }
    };

    const loadHistory = () => {
        const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');

        if (data.length === 0) {
            gitSection.style.display = 'none';
            return;
        }

        gitTree.innerHTML = '';
        data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        data.forEach((session, index) => {
            const div = document.createElement('div');
            const branchClass = ['branch-a', 'branch-b', 'branch-c'][index % 3];
            div.className = `git-commit ${branchClass}`;

            const dateObj = new Date(session.createdAt);
            const displayDate = dateObj.toLocaleDateString();

            // Calculate next review
            let nextReview = "Completed";
            let nextReviewDate = null;
            let completedCount = 0;

            for (let s of session.schedule) {
                if (s.completed) {
                    completedCount++;
                    continue;
                }

                let sDate = new Date(s.date);
                sDate.setHours(0, 0, 0, 0);
                if (sDate >= now) {
                    nextReview = sDate.toLocaleDateString();
                    nextReviewDate = sDate;
                    break;
                }
            }

            // If all completed
            if (completedCount === session.schedule.length) {
                nextReview = "All Done! 🎉";
            }

            const isToday = nextReviewDate && nextReviewDate.getTime() === now.getTime();
            const statusColor = isToday ? 'color: var(--color-primary); font-weight:bold;' : 'color: var(--color-text-secondary);';
            const progress = Math.round((completedCount / session.schedule.length) * 100);

            div.innerHTML = `
                <div class="commit-card">
                    <div class="commit-header">
                        <span class="commit-topic">${session.topic}</span>
                        <span class="commit-date">${displayDate}</span>
                    </div>
                    <div class="commit-message" style="margin-top:8px; ${statusColor}">
                        ${isToday ? 'Wait! You have a review today!' : 'Next: ' + nextReview}
                    </div>
                    <div style="margin-top:8px; font-size:11px; color:#5f6368;">
                        Progress: ${progress}% (${completedCount}/${session.schedule.length})
                    </div>
                    <div class="commit-actions" style="margin-top:12px; display:flex; gap:10px;">
                        <button class="view-btn secondary-btn" data-id="${session.id}" style="padding: 6px 12px; font-size: 12px;">View Schedule</button>
                        <button class="delete-btn" data-id="${session.id}" style="border:none; background:none; color: #ea4335; cursor:pointer; font-size:12px;">Delete</button>
                    </div>
                </div>
            `;
            gitTree.appendChild(div);
        });

        // Event Listeners for dynamic buttons
        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                deleteSession(e.target.dataset.id);
            });
        });

        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                loadSession(e.target.dataset.id);
            });
        });

        gitSection.style.display = 'block';
    };

    const deleteSession = (id) => {
        if (!confirm("Are you sure you want to delete this schedule?")) return;

        let data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        data = data.filter(item => item.id !== id);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

        // If we deleted the currently viewed session, clear the view
        if (currentSessionId === id) {
            resetApp();
        } else {
            loadHistory();
        }
    };

    const loadSession = (id) => {
        const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        const session = data.find(item => item.id === id);
        if (!session) return;

        currentTopic = session.topic;
        currentSessionId = session.id; // Set current ID
        topicInput.value = currentTopic;

        // Convert ISO strings back to Date objects
        currentSchedule = session.schedule.map(item => ({
            ...item,
            date: new Date(item.date)
        }));

        // Set to view mode
        setViewMode(true);

        renderPreview();
    };

    const setViewMode = (isViewMode) => {
        if (isViewMode) {
            // Disable input and hide buttons
            topicInput.disabled = true;
            topicInput.style.opacity = '0.7';
            generateBtn.style.display = 'none';
            resetBtn.style.display = 'none';

            // Add back to new button
            if (!document.getElementById('backToNewBtn')) {
                const backBtn = document.createElement('button');
                backBtn.id = 'backToNewBtn';
                backBtn.className = 'primary-btn';
                backBtn.innerHTML = `
                    <span class="material-symbols-rounded">arrow_back</span>
                    <span class="btn-text">Back to New Schedule</span>
                `;
                backBtn.style.width = '100%';
                backBtn.addEventListener('click', () => {
                    resetApp();
                });
                document.querySelector('.button-group').appendChild(backBtn);
            }
        } else {
            // Enable input and show buttons
            topicInput.disabled = false;
            topicInput.style.opacity = '1';
            generateBtn.style.display = 'flex';
            resetBtn.style.display = 'flex';

            // Remove back button
            const backBtn = document.getElementById('backToNewBtn');
            if (backBtn) {
                backBtn.remove();
            }
        }
    };

    const resetApp = () => {
        topicInput.value = '';
        currentTopic = "";
        currentSchedule = [];
        currentSessionId = null;
        previewSection.style.display = 'none';
        timeline.innerHTML = '';

        // Reset to edit mode
        setViewMode(false);

        topicInput.focus();
        loadHistory();
    };

    // --- Notification System ---

    const updateNotifications = () => {
        const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const pendingReviews = [];

        data.forEach(session => {
            session.schedule.forEach((item, index) => {
                if (item.completed) return; // Skip completed

                const itemDate = new Date(item.date);
                itemDate.setHours(0, 0, 0, 0);

                const diffTime = itemDate - now;
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                // Only show today or overdue
                if (diffDays <= 0) {
                    pendingReviews.push({
                        sessionId: session.id,
                        topic: session.topic,
                        date: itemDate,
                        dateString: itemDate.toLocaleDateString('en-US', {
                            weekday: 'short', month: 'short', day: 'numeric'
                        }),
                        diffDays: diffDays,
                        repNumber: item.repNumber,
                        itemIndex: index
                    });
                }
            });
        });

        // Update badge
        if (pendingReviews.length > 0) {
            notificationBadge.textContent = pendingReviews.length;
            notificationBadge.classList.add('active');
        } else {
            notificationBadge.classList.remove('active');
        }

        // Render notification content
        renderNotifications(pendingReviews);
    };

    const renderNotifications = (reviews) => {
        notificationContent.innerHTML = '';

        if (reviews.length === 0) {
            notificationContent.innerHTML = `
                <div class="notification-empty">
                    <span class="material-symbols-rounded">check_circle</span>
                    <div>All caught up!</div>
                </div>
            `;
            return;
        }

        // Sort by date (oldest first)
        reviews.sort((a, b) => a.date - b.date);

        reviews.forEach(review => {
            const div = document.createElement('div');
            div.className = 'notification-item';
            div.dataset.sessionId = review.sessionId;

            const statusClass = review.diffDays === 0 ? 'today' : 'overdue';
            const statusText = review.diffDays === 0 ? 'Due Today' : `${Math.abs(review.diffDays)} days overdue`;

            div.innerHTML = `
                <div class="notification-topic">${review.topic}</div>
                <div class="notification-date">${review.dateString} • Session ${review.repNumber}</div>
                <span class="notification-status ${statusClass}">${statusText}</span>
            `;

            div.addEventListener('click', () => {
                // Load the session
                loadSession(review.sessionId);

                // Close notification panel
                notificationPanel.style.display = 'none';

                // Scroll to the preview section
                setTimeout(() => {
                    previewSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 100);
            });

            notificationContent.appendChild(div);
        });
    };

    // --- Backup & Restore System ---

    const exportBackup = () => {
        const data = localStorage.getItem(STORAGE_KEY);

        if (!data || data === '[]') {
            alert('No data to export. Create some schedules first!');
            return;
        }

        const backupData = {
            version: '1.0',
            exportDate: new Date().toISOString(),
            data: JSON.parse(data)
        };

        const jsonString = JSON.stringify(backupData, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `memory-curve-backup-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        backupMenu.style.display = 'none';
        alert('Backup exported successfully!');
    };

    const importBackup = () => {
        importFileInput.click();
    };

    const handleFileImport = (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const backupData = JSON.parse(e.target.result);

                // Validate backup structure
                if (!backupData.version || !backupData.data || !Array.isArray(backupData.data)) {
                    throw new Error('Invalid backup file format');
                }

                // Confirm before restoring
                const confirmMsg = `This will restore ${backupData.data.length} schedule(s) from ${new Date(backupData.exportDate).toLocaleDateString()}.\n\nCurrent data will be REPLACED. Continue?`;

                if (!confirm(confirmMsg)) {
                    importFileInput.value = ''; // Reset file input
                    return;
                }

                // Restore data
                localStorage.setItem(STORAGE_KEY, JSON.stringify(backupData.data));

                // Refresh UI
                loadHistory();
                updateNotifications();

                // Reset view
                if (previewSection.style.display === 'block') {
                    resetApp();
                }

                backupMenu.style.display = 'none';
                importFileInput.value = ''; // Reset file input

                alert(`Successfully restored ${backupData.data.length} schedule(s)!`);

            } catch (error) {
                console.error('Import error:', error);
                alert('Failed to import backup. Please check the file and try again.');
                importFileInput.value = ''; // Reset file input
            }
        };

        reader.readAsText(file);
    };

    // Backup button toggle
    backupBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (backupMenu.style.display === 'none') {
            backupMenu.style.display = 'block';
            // Close notification panel if open
            notificationPanel.style.display = 'none';
        } else {
            backupMenu.style.display = 'none';
        }
    });

    // Export button
    exportBtn.addEventListener('click', exportBackup);

    // Import button
    importBtn.addEventListener('click', importBackup);

    // File input change
    importFileInput.addEventListener('change', handleFileImport);

    // Home button click
    homeBtn.addEventListener('click', () => {
        // If viewing a schedule or preview is shown, confirm before resetting
        if (previewSection.style.display === 'block' && currentSessionId) {
            if (confirm('Return to home? Your data is saved, but you will exit the current view.')) {
                resetApp();
                notificationPanel.style.display = 'none'; // Close notification if open
            }
        } else {
            // Just reset without confirmation if nothing important is showing
            resetApp();
            notificationPanel.style.display = 'none';
        }
    });

    // Notification button click
    notificationBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (notificationPanel.style.display === 'none') {
            notificationPanel.style.display = 'block';
            updateNotifications(); // Refresh when opening
        } else {
            notificationPanel.style.display = 'none';
        }
    });

    // Close button
    closeNotification.addEventListener('click', () => {
        notificationPanel.style.display = 'none';
    });

    // Close when clicking outside
    document.addEventListener('click', (e) => {
        if (!notificationPanel.contains(e.target) && !notificationBtn.contains(e.target)) {
            notificationPanel.style.display = 'none';
        }
        if (!backupMenu.contains(e.target) && !backupBtn.contains(e.target)) {
            backupMenu.style.display = 'none';
        }
    });

    // Event Listeners
    generateBtn.addEventListener('click', generateSchedule);
    resetBtn.addEventListener('click', resetApp);

    topicInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') generateSchedule();
    });

    // Load history and notifications on startup
    cleanupOldEntries(); // Clean up old completed schedules first
    loadHistory();
    updateNotifications();
});
