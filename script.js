document.addEventListener('DOMContentLoaded', () => {
    // State
    let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
    let currentFilter = 'all';

    // DOM Elements
    const taskInput = document.getElementById('task-input');
    const taskDatetime = document.getElementById('task-datetime');
    const addBtn = document.getElementById('add-btn');
    const taskList = document.getElementById('task-list');
    const totalTasksEl = document.getElementById('total-tasks');
    const completedTasksEl = document.getElementById('completed-tasks');
    const filterBtns = document.querySelectorAll('.filter-btn');

    // Initialize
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
            renderTasks();
        });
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
            scheduledDate: scheduledDate ? new Date(scheduledDate).toISOString() : null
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
            task.completed = !task.completed;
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

        const filteredTasks = tasks.filter(task => {
            if (currentFilter === 'active') return !task.completed;
            if (currentFilter === 'completed') return task.completed;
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
                        <span class="schedule-date"><i class="fa-regular fa-calendar"></i> ${formattedDate}</span>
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

            taskTextSpan.addEventListener('dblclick', startEditing);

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
            return {
                class: 'reminder-urgent',
                text: `Starts in ${hoursLeft}h ${minsLeft}m!`,
                icon: 'fa-bell fa-shake'
            };
        } else if (diffHrs <= 0) {
            return {
                class: 'reminder-overdue',
                text: 'Overdue!',
                icon: 'fa-triangle-exclamation'
            };
        }
        return null;
    }

    // Smooth update function just for remainders
    function updateReminders() {
        tasks.forEach(task => {
            if (!task.scheduledDate || task.completed) return;

            const taskEl = document.querySelector(`[data-id="${task.id}"]`);
            if (!taskEl) return;

            const reminderBadge = taskEl.querySelector('.reminder-badge');
            const metaContainer = taskEl.querySelector('.task-meta');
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
            } else if (reminderBadge) {
                // Remove badge if task somehow exits criteria
                reminderBadge.remove();
            }
        });
    }

    // Refresh remainders every minute smoothly
    setInterval(updateReminders, 60000);
});
