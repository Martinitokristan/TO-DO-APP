document.addEventListener('DOMContentLoaded', () => {
    // State
    let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
    let currentFilter = 'all';
    let currentSubFilter = 'all'; // for completed sub-filters
    let alertsEnabled = JSON.parse(localStorage.getItem('alertsEnabled')) || false;
    let currentTheme = localStorage.getItem('appTheme') || 'indigo';

    // Theme Data
    const themeColors = {
        indigo: { primary: '#6366f1', gradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)' },
        rose: { primary: '#f43f5e', gradient: 'linear-gradient(135deg, #0f172a 0%, #4c0519 100%)' },
        emerald: { primary: '#10b981', gradient: 'linear-gradient(135deg, #0f172a 0%, #064e3b 100%)' },
        amber: { primary: '#f59e0b', gradient: 'linear-gradient(135deg, #0f172a 0%, #451a03 100%)' },
        sky: { primary: '#0ea5e9', gradient: 'linear-gradient(135deg, #0f172a 0%, #082f49 100%)' }
    };

    // DOM Elements
    const taskInput = document.getElementById('task-input');
    const taskDatetime = document.getElementById('task-datetime');
    const addBtn = document.getElementById('add-btn');
    const taskList = document.getElementById('task-list');
    const totalTasksEl = document.getElementById('total-tasks');
    const completedTasksEl = document.getElementById('completed-tasks');
    const filterBtns = document.querySelectorAll('.filter-btn');
    const subFilterBtns = document.querySelectorAll('.sub-filter-btn');
    const completedSubFilters = document.getElementById('completed-sub-filters');
    const notifyToggle = document.getElementById('notify-toggle');

    // Modal Elements
    const taskModal = document.getElementById('task-modal');
    const modalCloseBtn = document.getElementById('modal-close');
    const modalStatus = document.getElementById('modal-status');
    const modalText = document.getElementById('modal-text');
    const modalMeta = document.getElementById('modal-meta');

    // Settings Elements
    const settingsModal = document.getElementById('settings-modal');
    const settingsBtn = document.getElementById('settings-btn');
    const settingsCloseBtn = document.getElementById('settings-close');
    const themeBtns = document.querySelectorAll('.theme-color');

    // Initialize
    notifyToggle.checked = alertsEnabled;
    applyTheme(currentTheme);
    renderTasks();
    updateStats();

    // Event Listeners
    addBtn.addEventListener('click', addTask);
    taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTask();
    });

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Update active state
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // Apply filter
            currentFilter = btn.dataset.filter;

            // Toggle sub-filters visibility
            if (currentFilter === 'completed') {
                completedSubFilters.style.display = 'flex';
            } else {
                completedSubFilters.style.display = 'none';
            }

            renderTasks();
        });
    });

    subFilterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            subFilterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentSubFilter = btn.dataset.subFilter;
            renderTasks();
        });
    });

    // Task Modal Event Listeners
    modalCloseBtn.addEventListener('click', () => closeModal(taskModal));
    taskModal.addEventListener('click', (e) => {
        if (e.target === taskModal) closeModal(taskModal);
    });

    // Settings Modal Event Listeners
    settingsBtn.addEventListener('click', () => openModal(settingsModal));
    settingsCloseBtn.addEventListener('click', () => closeModal(settingsModal));
    settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) closeModal(settingsModal);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (taskModal.style.display === 'flex') closeModal(taskModal);
            if (settingsModal.style.display === 'flex') closeModal(settingsModal);
        }
    });

    // Theme Selector Logic
    themeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const colorName = btn.dataset.color;
            applyTheme(colorName);
        });
    });

    // Alert Toggle Logic
    notifyToggle.addEventListener('change', async (e) => {
        if (e.target.checked) {
            // Request permissions if not granted yet
            if ('Notification' in window && Notification.permission !== 'granted' && Notification.permission !== 'denied') {
                const permission = await Notification.requestPermission();
                if (permission !== 'granted') {
                    e.target.checked = false;
                    alert('You must allow notifications for alerts to work.');
                    return;
                }
            } else if ('Notification' in window && Notification.permission === 'denied') {
                e.target.checked = false;
                alert('Notifications are blocked by your browser. Please re-enable them in settings.');
                return;
            }
        }

        alertsEnabled = e.target.checked;
        localStorage.setItem('alertsEnabled', JSON.stringify(alertsEnabled));
    });

    // Functions
    function addTask() {
        const text = taskInput.value.trim();
        const scheduledDate = taskDatetime.value;
        if (!text) return;

        const newTask = {
            id: Date.now().toString(),
            text,
            completed: false,
            createdAt: new Date().toISOString(),
            scheduledDate: scheduledDate ? new Date(scheduledDate).toISOString() : null,
            notified10h: false,
            notified5h: false
        };

        // Add to beginning of array
        tasks.unshift(newTask);
        saveTasks();

        taskInput.value = '';
        taskDatetime.value = '';
        renderTasks();
        updateStats();

        // Optional: Reset filter to 'all' when adding new task
        if (currentFilter === 'completed') {
            document.querySelector('[data-filter="all"]').click();
        }
    }

    function toggleTask(id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
            // Check if overdue
            if (task.scheduledDate) {
                const scheduledTime = new Date(task.scheduledDate).getTime();
                const now = new Date().getTime();
                if (scheduledTime - now <= 0) {
                    alert('This task is overdue and cannot be completed.');
                    return;
                }
            }

            task.completed = !task.completed;
            if (task.completed) {
                task.completedAt = new Date().toISOString();
            } else {
                task.completedAt = null;
            }

            saveTasks();
            renderTasks();
            updateStats();

            // Trigger confetti if task marked as complete
            if (task.completed && typeof confetti === 'function') {
                triggerConfetti();
            }
        }
    }

    function deleteTask(id) {
        const itemEl = document.querySelector(`[data-id="${id}"]`);
        if (itemEl) {
            // Add removal animation class
            itemEl.classList.add('removing');

            // Wait for animation to finish before actual removal
            setTimeout(() => {
                tasks = tasks.filter(t => t.id !== id);
                saveTasks();
                renderTasks();
                updateStats();
            }, 300); // match css transition duration
        }
    }

    function renderTasks() {
        taskList.innerHTML = '';

        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        const oneWeekAgo = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
        const oneMonthAgo = new Date(todayStart.getTime() - 29 * 24 * 60 * 60 * 1000);

        const filteredTasks = tasks.filter(task => {
            if (currentFilter === 'active') return !task.completed;
            if (currentFilter === 'completed') {
                if (!task.completed) return false;

                // If there's a sub-filter
                if (currentSubFilter !== 'all') {
                    // Try to use the deadline first, otherwise fallback to when it was clicked complete
                    const referenceDateStr = task.scheduledDate || task.completedAt;
                    if (!referenceDateStr) return false;

                    const refDate = new Date(referenceDateStr);

                    // Reset time to start of day for accurate day-level comparison
                    const refDateStart = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());

                    if (currentSubFilter === 'today') {
                        return refDateStart.getTime() === todayStart.getTime();
                    } else if (currentSubFilter === 'yesterday') {
                        return refDateStart.getTime() === yesterdayStart.getTime();
                    } else if (currentSubFilter === 'week') {
                        return refDateStart >= oneWeekAgo && refDateStart < yesterdayStart;
                    } else if (currentSubFilter === 'month') {
                        return refDateStart >= oneMonthAgo && refDateStart < oneWeekAgo;
                    }
                }
                return true;
            }
            return true; // all
        });

        if (filteredTasks.length === 0) {
            taskList.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid ${currentFilter === 'completed' ? 'fa-clipboard-check' : 'fa-clipboard-list'}"></i>
                    <p>${getEmptyStateMessage()}</p>
                </div>
            `;
            return;
        }

        filteredTasks.forEach(task => {
            const li = document.createElement('li');
            li.className = `task-item ${task.completed ? 'completed' : ''}`;
            li.dataset.id = task.id;

            let metaHtml = '';
            if (task.scheduledDate) {
                const formattedDate = new Date(task.scheduledDate).toLocaleString([], {
                    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                });

                const reminderData = getReminderData(task.scheduledDate, task.completed);

                metaHtml = `
                    <div class="task-meta">
                        <span class="schedule-date"><i class="fa-regular fa-calendar"></i> Deadline: ${formattedDate}</span>
                        ${reminderData ? `<span class="reminder-badge ${reminderData.class}"><i class="fa-solid ${reminderData.icon}"></i> ${reminderData.text}</span>` : ''}
                    </div>
                `;
            }

            li.innerHTML = `
                <div class="task-content" title="Click checkbox to complete, double-click text to edit">
                    <div class="checkbox">
                        <i class="fa-solid fa-check"></i>
                    </div>
                    <div class="task-details">
                        <span class="task-text">${escapeHTML(task.text)}</span>
                        ${metaHtml}
                        <input type="text" class="edit-input" value="${escapeHTML(task.text)}" style="display: none;">
                    </div>
                </div>
                <div class="task-actions">
                    <button class="edit-btn" aria-label="Edit task">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="delete-btn" aria-label="Delete task">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            `;

            // Event listeners for task item
            const checkbox = li.querySelector('.checkbox');
            checkbox.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleTask(task.id);
            });

            const taskTextSpan = li.querySelector('.task-text');
            const editInput = li.querySelector('.edit-input');
            const editBtn = li.querySelector('.edit-btn');

            // Edit functionality
            let isEditing = false;

            const finishEditing = () => {
                if (!isEditing) return;
                isEditing = false;

                const newText = editInput.value.trim();

                if (newText && newText !== task.text) {
                    task.text = newText;
                    saveTasks();
                    taskTextSpan.textContent = newText;
                } else {
                    editInput.value = task.text; // Revert
                }

                li.classList.remove('editing');
                editInput.style.display = 'none';
                taskTextSpan.style.display = 'block';
                editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
            };

            const startEditing = (e) => {
                if (e) e.stopPropagation();
                if (task.completed) return;

                isEditing = true;
                li.classList.add('editing');
                taskTextSpan.style.display = 'none';
                editInput.style.display = 'block';
                editBtn.innerHTML = '<i class="fa-solid fa-check"></i>';

                setTimeout(() => {
                    editInput.focus();
                    const val = editInput.value;
                    editInput.value = '';
                    editInput.value = val;
                }, 0);
            };

            // Double click to edit
            taskTextSpan.addEventListener('dblclick', startEditing);

            // Single click to view long text inside modal
            // Implementing a short delay to differentiate click vs dblclick
            let clickTimeout;
            taskTextSpan.addEventListener('click', (e) => {
                if (e) e.stopPropagation();
                if (isEditing) return;

                if (clickTimeout) {
                    clearTimeout(clickTimeout);
                    clickTimeout = null;
                } else {
                    clickTimeout = setTimeout(() => {
                        openTaskViewModal(task.id);
                        clickTimeout = null;
                    }, 250); // wait time to check if it's a double click instead
                }
            });

            // Prevent mousedown on the save button from blurring the input immediately
            editBtn.addEventListener('mousedown', (e) => {
                if (isEditing) {
                    e.preventDefault();
                }
            });

            editBtn.addEventListener('click', (e) => {
                if (e) e.stopPropagation();
                if (isEditing) finishEditing();
                else startEditing(e);
            });

            editInput.addEventListener('blur', finishEditing);
            editInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') finishEditing();
            });

            const deleteBtn = li.querySelector('.delete-btn');
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteTask(task.id);
            });

            taskList.appendChild(li);
        });
    }

    function updateStats() {
        totalTasksEl.textContent = tasks.length;
        const completedCount = tasks.filter(t => t.completed).length;

        // Counter animation
        animateValue(completedTasksEl, parseInt(completedTasksEl.textContent) || 0, completedCount, 500);
    }

    function animateValue(obj, start, end, duration) {
        if (start === end) return;
        let startTimestamp = null;
        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / duration, 1);
            obj.innerHTML = Math.floor(progress * (end - start) + start);
            if (progress < 1) {
                window.requestAnimationFrame(step);
            }
        };
        window.requestAnimationFrame(step);
    }

    function saveTasks() {
        localStorage.setItem('tasks', JSON.stringify(tasks));
    }

    function getEmptyStateMessage() {
        if (currentFilter === 'active') return 'No active tasks. You\'re all caught up!';
        if (currentFilter === 'completed') return 'No completed tasks yet. Time to get to work!';
        return 'Your task list is empty. Add a task above!';
    }

    // Helper to prevent XSS
    function escapeHTML(str) {
        return str.replace(/[&<>'"]/g,
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag])
        );
    }

    // Fun confetti effect
    function triggerConfetti() {
        const duration = 2000;
        const end = Date.now() + duration;

        (function frame() {
            confetti({
                particleCount: 3,
                angle: 60,
                spread: 55,
                origin: { x: 0 },
                colors: ['#6366f1', '#ec4899', '#10b981']
            });
            confetti({
                particleCount: 3,
                angle: 120,
                spread: 55,
                origin: { x: 1 },
                colors: ['#6366f1', '#ec4899', '#10b981']
            });

            if (Date.now() < end) {
                requestAnimationFrame(frame);
            }
        }());
    }

    // Shared Modal Function
    function openModal(modalEl) {
        modalEl.style.display = 'flex';
        document.body.style.overflow = 'hidden'; // Prevent background scrolling
    }

    function closeModal(modalEl) {
        modalEl.style.display = 'none';
        document.body.style.overflow = 'auto'; // Restore background scrolling
    }

    // Modal Specific Functions
    function openTaskViewModal(taskId) {
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;

        // Set Text
        modalText.textContent = task.text;

        // Set Status
        if (task.completed) {
            modalStatus.className = 'modal-status status-completed';
            modalStatus.innerHTML = '<i class="fa-solid fa-check-circle"></i> Completed';
        } else {
            modalStatus.className = 'modal-status status-active';
            modalStatus.innerHTML = '<i class="fa-solid fa-hourglass-half"></i> Active';
        }

        // Set Meta info (Created At & Scheduled Date)
        const createdDate = new Date(task.createdAt).toLocaleString([], {
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        let metaHtml = `
            <div><i class="fa-solid fa-calendar-plus"></i> Created: ${createdDate}</div>
        `;

        if (task.scheduledDate) {
            const scheduledDate = new Date(task.scheduledDate).toLocaleString([], {
                year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
            });
            metaHtml += `<div><i class="fa-solid fa-clock"></i> Deadline: ${scheduledDate}</div>`;
        }

        if (task.completedAt) {
            const completedDate = new Date(task.completedAt).toLocaleString([], {
                year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
            });
            metaHtml += `<div><i class="fa-solid fa-check-double"></i> Finished: ${completedDate}</div>`;
        }

        modalMeta.innerHTML = metaHtml;

        // Display Modal
        openModal(taskModal);
    }

    function applyTheme(colorName) {
        const theme = themeColors[colorName];
        if (!theme) return;

        currentTheme = colorName;
        localStorage.setItem('appTheme', colorName);

        // Update CSS Variables
        document.documentElement.style.setProperty('--primary-color', theme.primary);
        document.documentElement.style.setProperty('--bg-gradient', theme.gradient);

        // Update active class on buttons
        themeBtns.forEach(btn => {
            if (btn.dataset.color === colorName) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    // Function to calculate and return exact reminder data object
    function getReminderData(scheduledDate, isCompleted) {
        if (!scheduledDate || isCompleted) return null;

        const scheduledTime = new Date(scheduledDate).getTime();
        const now = new Date().getTime();
        const diffMs = scheduledTime - now;
        const diffHrs = diffMs / (1000 * 60 * 60);

        if (diffHrs > 0 && diffHrs <= 5) {
            const hoursLeft = Math.floor(diffHrs);
            const minsLeft = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
            const secsLeft = Math.floor((diffMs % (1000 * 60)) / 1000);

            let text = '';
            if (hoursLeft > 0) {
                text = `Ends in ${hoursLeft}h ${minsLeft}m`;
            } else if (minsLeft > 0) {
                text = `Ends in ${minsLeft}m ${secsLeft}s`;
            } else {
                text = `Ends in ${secsLeft}s!`;
            }

            return {
                class: 'reminder-urgent',
                text: text,
                icon: 'fa-bell fa-shake'
            };
        } else if (diffHrs <= 0) {
            return {
                class: 'reminder-overdue',
                text: 'Overdue!',
                icon: 'fa-triangle-exclamation',
                isOverdue: true
            };
        }
        return null;
    }

    // Smooth update function just for remainders
    function updateReminders() {
        let tasksUpdated = false;

        tasks.forEach(task => {
            if (!task.scheduledDate || task.completed) return;

            const scheduledTime = new Date(task.scheduledDate).getTime();
            const now = new Date().getTime();
            const diffMs = scheduledTime - now;
            const diffHrs = diffMs / (1000 * 60 * 60);

            // Notification Logic (10 hours & 5 hours)
            if (alertsEnabled && diffHrs > 0) {
                // 10 hour threshold check (trigger if exactly between 9.99h and 10.00h remaining)
                if (diffHrs <= 10 && diffHrs >= 9.98 && !task.notified10h) {
                    task.notified10h = true;
                    tasksUpdated = true;
                    fireSystemAlert(`10 Hours Left: ${task.text}`, 'You have approximately 10 hours until your deadline!');
                }

                // 5 hour threshold check
                if (diffHrs <= 5 && diffHrs >= 4.98 && !task.notified5h) {
                    task.notified5h = true;
                    tasksUpdated = true;
                    fireSystemAlert(`5 Hours Alert: ${task.text}`, 'CRITICAL: Only 5 hours left to finish this task!');
                }
            }

            const taskEl = document.querySelector(`[data-id="${task.id}"]`);
            if (!taskEl) return;

            const reminderBadge = taskEl.querySelector('.reminder-badge');
            const metaContainer = taskEl.querySelector('.task-meta');
            const checkbox = taskEl.querySelector('.checkbox');
            const taskContent = taskEl.querySelector('.task-content');
            const reminderData = getReminderData(task.scheduledDate, task.completed);

            if (reminderData) {
                if (reminderBadge) {
                    // Update existing badge
                    reminderBadge.className = `reminder-badge ${reminderData.class}`;
                    reminderBadge.innerHTML = `<i class="fa-solid ${reminderData.icon}"></i> ${reminderData.text}`;
                } else if (metaContainer) {
                    // Create new badge dynamically if it just entered the 5-hour window
                    const newBadge = document.createElement('span');
                    newBadge.className = `reminder-badge ${reminderData.class}`;
                    newBadge.innerHTML = `<i class="fa-solid ${reminderData.icon}"></i> ${reminderData.text}`;
                    metaContainer.appendChild(newBadge);
                }

                // Disable completion if overdue
                if (reminderData.isOverdue) {
                    taskEl.classList.add('overdue-disabled');
                    if (taskContent) taskContent.title = "Overdue tasks cannot be completed";
                }
            } else if (reminderBadge) {
                // Remove badge if task somehow exits criteria
                reminderBadge.remove();
            }
        });

        if (tasksUpdated) saveTasks();
    }

    // Abstract trigger for OS/Browser notifications and phone vibration
    function fireSystemAlert(title, body) {
        // Native browser Notification API
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, {
                body: body,
                icon: 'https://cdn-icons-png.flaticon.com/512/2645/2645897.png' // generic bell icon
            });
        }

        // Native mobile Vibration API (vibrate pattern: on, off, on, off, long-on)
        if ('vibrate' in navigator) {
            navigator.vibrate([200, 100, 200, 100, 500]);
        }
    }

    // Refresh remainders every second smoothly for live countdown
    setInterval(updateReminders, 1000);
});
