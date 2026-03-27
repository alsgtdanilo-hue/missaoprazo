const STORAGE_KEY = 'missao_prazo_tasks';

// Aplicação principal
const app = {
    tasks: [],
    currentFilter: 'all',
    currentTaskToEdit: null,
    currentTaskViewing: null,

    init() {
        this.loadTasks();
        this.bindEvents();
        this.renderHome();
    },

    loadTasks() {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            this.tasks = JSON.parse(stored);
        } else {
            // Inicializando o aplicativo vazio (sem atividades de exemplo)
            this.tasks = [];
            this.saveTasks();
        }
    },

    saveTasks() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.tasks));
    },

    generateId() {
        return Math.random().toString(36).substr(2, 9);
    },

    bindEvents() {
        // Form Submit
        document.getElementById('activity-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveActivity();
        });

        // Chips Filter
        const chips = document.querySelectorAll('.chip');
        chips.forEach(chip => {
            chip.addEventListener('click', (e) => {
                chips.forEach(c => c.classList.remove('active'));
                e.target.classList.add('active');
                this.currentFilter = e.target.dataset.filter;
                this.renderHome();
            });
        });
    },

    // ======== NAVEGAÇÃO SPA ========
    navigate(viewId, params = {}) {
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(`view-${viewId}`).classList.add('active');
        window.scrollTo(0, 0);

        if (viewId === 'home') {
            this.renderHome();
        } else if (viewId === 'form') {
            this.setupForm(params.editingId);
        } else if (viewId === 'details') {
            this.renderDetails(params.taskId);
        }
    },

    // ======== HOME ========
    renderHome() {
        const listEl = document.getElementById('activities-list');
        listEl.innerHTML = '';

        let filteredTasks = this.tasks.filter(t => 
            this.currentFilter === 'all' ? true : t.type === this.currentFilter
        );

        // Sort by closest date
        filteredTasks.sort((a, b) => {
            if (a.completed && !b.completed) return 1;
            if (!a.completed && b.completed) return -1;
            return new Date(`${a.dueDate}T${a.dueTime}`) - new Date(`${b.dueDate}T${b.dueTime}`);
        });

        if (filteredTasks.length === 0) {
            listEl.innerHTML = `
                <div class="empty-state">
                    <i class="ph-thin ph-calendar-blank"></i>
                    <p>Nenhuma atividade encontrada.</p>
                </div>
            `;
        } else {
            filteredTasks.forEach(task => {
                const card = this.createCardElement(task);
                listEl.appendChild(card);
            });
        }

        // Count today updates
        this.updateTodayCount();
    },

    updateTodayCount() {
        const todayStr = new Date().toISOString().split('T')[0];
        const count = this.tasks.filter(t => !t.completed && t.dueDate === todayStr).length;
        const countEl = document.getElementById('today-count');
        const text = count === 1 ? '1 atividade' : `${count} atividades`;
        countEl.textContent = text;
    },

    createCardElement(task) {
        const div = document.createElement('div');
        const { daysLeft, hoursLeft, isOverdue, colorClass, statusText, progress } = this.calculateTimeData(task);
        
        div.className = `activity-card ${colorClass}`;
        
        const typeClass = task.type.toLowerCase().replace(/á/g, 'a').replace(/ó/g, 'o');
        
        let timeLeftHtml = `<span class="time-left" style="color: var(--color-${this.getColorVar(colorClass)})">${statusText}</span>`;
        if (task.completed) {
             timeLeftHtml = `<span class="time-left" style="color: var(--color-gray)">Concluída</span>`;
        }

        div.innerHTML = `
            <div class="card-header">
                <span class="tag ${typeClass}">${task.type}</span>
                <i class="ph-thin ph-dots-three-vertical" style="color: var(--color-gray)"></i>
            </div>
            <h3 class="card-title">${task.title}</h3>
            
            <div class="card-footer">
                <div class="deadline-info">
                    Prazo final
                    <span>${this.formatDateShort(task.dueDate)}, ${task.dueTime}</span>
                </div>
                ${timeLeftHtml}
            </div>
            ${!task.completed ? `
            <div class="mini-progress-track">
                <div class="mini-progress-bar" style="background-color: var(--color-${this.getColorVar(colorClass)}); width: ${progress}%"></div>
            </div>` : ''}
        `;

        div.onclick = () => this.navigate('details', { taskId: task.id });
        return div;
    },

    // ======== LÓGICA DE TEMPO E DATAS ========
    calculateTimeData(task) {
        if (task.completed) {
            return { daysLeft: 0, hoursLeft: 0, isOverdue: false, colorClass: 'status-completed', statusText: 'Concluída', progress: 100 };
        }

        const now = new Date();
        const deadline = new Date(`${task.dueDate}T${task.dueTime}`);
        const created = new Date(task.createdAt);
        
        const diffMs = deadline - now;
        const totalMs = deadline - created;
        
        const isOverdue = diffMs < 0;
        const daysLeft = Math.floor(Math.abs(diffMs) / (1000 * 60 * 60 * 24));
        const hoursLeft = Math.floor((Math.abs(diffMs) % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

        let statusText = '';
        if (isOverdue) statusText = 'Vencido';
        else if (daysLeft === 0) statusText = `${hoursLeft}h restantes`;
        else if (daysLeft === 1) statusText = `1 dia restante`;
        else statusText = `${daysLeft} dias restantes`;

        let colorClass = 'status-safe';
        if (isOverdue) {
            colorClass = 'status-critical';
            statusText = 'Atrasado';
        } else if (daysLeft < 1 || (daysLeft === 1 && hoursLeft === 0)) {
            colorClass = 'status-critical';
        } else if (daysLeft < 2) {
            colorClass = 'status-alert';
        } else if (daysLeft <= 3) {
            colorClass = 'status-attention';
        }

        // Progress bar logic (time elapsed percentage)
        let progress = 0;
        if (!isOverdue && totalMs > 0) {
            const elapsed = now - created;
            progress = Math.min(100, Math.max(0, (elapsed / totalMs) * 100));
        } else if (isOverdue) {
            progress = 100;
        }

        return { daysLeft, hoursLeft, isOverdue, colorClass, statusText, progress };
    },

    getColorVar(colorClass) {
        switch(colorClass) {
            case 'status-safe': return 'green';
            case 'status-attention': return 'yellow';
            case 'status-alert': return 'orange';
            case 'status-critical': return 'red';
            case 'status-completed': return 'gray';
            default: return 'terracotta';
        }
    },

    formatDateShort(dateString) {
        const d = new Date(`${dateString}T12:00:00`);
        const today = new Date();
        
        if (d.toDateString() === today.toDateString()) return 'Hoje';
        
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        if (d.toDateString() === tomorrow.toDateString()) return 'Amanhã';

        return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
    },
    
    // ======== DETALHES ========
    renderDetails(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return this.navigate('home');
        this.currentTaskViewing = task;

        document.getElementById('detail-tag').textContent = task.type;
        document.getElementById('detail-title').textContent = task.title;
        document.getElementById('detail-obs').textContent = task.obs || 'Nenhuma observação cadastrada.';
        
        const dOptions = { day: '2-digit', month: 'long', year: 'numeric' };
        const dateObj = new Date(`${task.dueDate}T${task.dueTime}`);
        document.getElementById('detail-exact-date').textContent = `Data Final: ${dateObj.toLocaleDateString('pt-BR', dOptions)}, ${task.dueTime}`;

        const timeData = this.calculateTimeData(task);
        
        const countdownEl = document.getElementById('detail-countdown');
        const progressBarEl = document.getElementById('detail-progress-bar');
        const statusEl = document.getElementById('detail-status');
        const boxEl = document.getElementById('detail-deadline-box');
        
        if (task.completed) {
             countdownEl.textContent = 'Atividade Concluída';
             countdownEl.style.color = 'var(--color-green)';
             progressBarEl.style.width = '100%';
             progressBarEl.style.backgroundColor = 'var(--color-green)';
             statusEl.textContent = 'FINALIZADO';
             
             document.getElementById('detail-complete-btn').innerHTML = `<i class="ph-thin ph-x-circle"></i> Marcar como Pendente`;
             document.getElementById('detail-complete-btn').classList.replace('primary-action', 'secondary-action');
        } else {
             countdownEl.textContent = timeData.isOverdue ? 'Atrasada' : `Vence em ${timeData.daysLeft}d, ${timeData.hoursLeft}h`;
             countdownEl.style.color = 'var(--color-black)';
             progressBarEl.style.width = `${timeData.progress}%`;
             progressBarEl.style.backgroundColor = `var(--color-${this.getColorVar(timeData.colorClass)})`;
             
             let stateLabel = 'NO PRAZO';
             if (timeData.colorClass === 'status-critical') stateLabel = 'CRÍTICO';
             if (timeData.colorClass === 'status-alert') stateLabel = 'ALERTA';
             if (timeData.isOverdue) stateLabel = 'VENCIDO';
             
             statusEl.textContent = stateLabel;
             
             document.getElementById('detail-complete-btn').innerHTML = `<i class="ph-thin ph-check-circle"></i> Marcar como Concluída`;
             document.getElementById('detail-complete-btn').classList.replace('secondary-action', 'primary-action');
        }
    },

    completeTask() {
        if (!this.currentTaskViewing) return;
        this.currentTaskViewing.completed = !this.currentTaskViewing.completed;
        this.saveTasks();
        this.renderDetails(this.currentTaskViewing.id);
    },

    editTask() {
        if (!this.currentTaskViewing) return;
        this.navigate('form', { editingId: this.currentTaskViewing.id });
    },

    deleteTask() {
        if (!this.currentTaskViewing) return;
        if(confirm(`Tem certeza que deseja excluir "${this.currentTaskViewing.title}"?`)) {
            this.tasks = this.tasks.filter(t => t.id !== this.currentTaskViewing.id);
            this.saveTasks();
            this.navigate('home');
        }
    },

    // ======== FORMULÁRIO (CADASTRO / EDIÇÃO) ========
    setupForm(editingId = null) {
        this.currentTaskToEdit = editingId;
        const titleEl = document.getElementById('form-title');
        const form = document.getElementById('activity-form');
        const btnSave = document.getElementById('save-btn');

        if (editingId) {
            titleEl.textContent = 'Editar Atividade';
            btnSave.textContent = 'Atualizar Missão';
            
            const task = this.tasks.find(t => t.id === editingId);
            if (task) {
                document.getElementById('task-id').value = task.id;
                document.getElementById('task-title').value = task.title;
                document.getElementById('task-type').value = task.type;
                document.getElementById('task-date').value = task.dueDate;
                document.getElementById('task-time').value = task.dueTime;
                document.getElementById('task-obs').value = task.obs || '';
            }
        } else {
            titleEl.textContent = 'Nova Atividade';
            btnSave.textContent = 'Salvar Missão';
            form.reset();
            document.getElementById('task-id').value = '';
            
            // Set default date to today
            const today = new Date().toISOString().split('T')[0];
            document.getElementById('task-date').value = today;
            document.getElementById('task-time').value = '23:59';
        }
    },

    saveActivity() {
        const id = document.getElementById('task-id').value;
        const title = document.getElementById('task-title').value;
        const type = document.getElementById('task-type').value;
        const dueDate = document.getElementById('task-date').value;
        const dueTime = document.getElementById('task-time').value;
        const obs = document.getElementById('task-obs').value;

        if (this.currentTaskToEdit && id) {
            // Edit existing
            const index = this.tasks.findIndex(t => t.id === id);
            if (index > -1) {
                this.tasks[index] = {
                    ...this.tasks[index],
                    title, type, dueDate, dueTime, obs
                };
            }
        } else {
            // Create New
            const newTask = {
                id: this.generateId(),
                title,
                type,
                dueDate,
                dueTime,
                obs,
                completed: false,
                createdAt: new Date().toISOString() // for progress bar calculation
            };
            this.tasks.push(newTask);
        }

        this.saveTasks();
        this.navigate('home');
    }
};

// Start app
document.addEventListener('DOMContentLoaded', () => {
    app.init();
});
