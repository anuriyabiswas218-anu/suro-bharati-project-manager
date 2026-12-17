const API = "https://suro-bharati-project-manager.onrender.com/api";

let members = [];
let projects = [];
let tasks = [];
let updates = [];
let documents = [];
let currentUser = null;

const $ = id => document.getElementById(id);

/* =========================================
   COMMON HELPERS
========================================= */

function getToken() {
    return localStorage.getItem("suroToken");
}

function isAdmin() {
    return currentUser?.role === "Admin";
}

function today() {
    const d = new Date();

    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0")
    ].join("-");
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function getArray(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.items)) return data.items;
    return [];
}

function getErrorMessage(error) {
    return error?.message || "Something went wrong.";
}

/* =========================================
   AUTHENTICATION SCREEN
========================================= */

function showAuth() {
    $("authScreen").style.display = "flex";
    $("dashboardApp").style.display = "none";
}

function showDashboard() {
    $("authScreen").style.display = "none";
    $("dashboardApp").style.display = "flex";

    if ($("updateAuthor")) {
        $("updateAuthor").value = currentUser?.name || "";
    }

    if ($("loggedInUser")) {
        $("loggedInUser").textContent =
            `${currentUser?.name || ""} (${currentUser?.role || ""})`;
    }

    applyRolePermissions();
}

function showAuthMessage(message, isError = false) {
    const element = $("authMessage");

    if (!element) return;

    element.textContent = message;
    element.style.color = isError ? "#dc4b58" : "#239b70";
}

function switchAuthSection(section) {
    $("loginSection").classList.toggle(
        "hidden",
        section !== "login"
    );

    $("signupSection").classList.toggle(
        "hidden",
        section !== "signup"
    );

    showAuthMessage("");
}

function clearSession() {
    localStorage.removeItem("suroToken");
    localStorage.removeItem("suroUser");

    currentUser = null;

    members = [];
    projects = [];
    tasks = [];
    updates = [];
    documents = [];

    showAuth();
    switchAuthSection("login");
}

/* =========================================
   BACKEND API REQUEST
========================================= */

async function apiRequest(endpoint, options = {}) {
    const headers = {
        ...(options.body instanceof FormData
            ? {}
            : { "Content-Type": "application/json" }),
        ...(options.headers || {})
    };

    const token = getToken();

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    let response;

    try {
        response = await fetch(`${API}${endpoint}`, {
            ...options,
            headers
        });
    } catch (error) {
        throw new Error(
            "Cannot connect to the server. Please try again."
        );
    }

    const data = await response.json().catch(() => ({}));

    if (
        response.status === 401 &&
        !endpoint.startsWith("/auth/")
    ) {
        clearSession();
        throw new Error("Session expired. Please login again.");
    }

    if (!response.ok) {
        throw new Error(
            data.message ||
            data.error ||
            "Something went wrong."
        );
    }

    return data;
}

/* =========================================
   ROLE PERMISSIONS
========================================= */

function applyRolePermissions() {
    const admin = isAdmin();

    const adminForms = [
        "projectForm",
        "taskForm",
        "addMemberForm"
    ];

    adminForms.forEach(id => {
        const form = $(id);

        if (form) {
            form.style.display = admin ? "" : "none";
        }
    });

    document.querySelectorAll(".admin-only").forEach(element => {
        element.style.display = admin ? "" : "none";
    });

    if (!admin && $("addMemberForm")) {
        $("addMemberForm").classList.add("hidden");
    }
}

/* =========================================
   LOGIN
========================================= */

$("loginForm").addEventListener("submit", async event => {
    event.preventDefault();

    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;

    if (!email || !password) {
        showAuthMessage("Please enter email and password.", true);
        return;
    }

    try {
        showAuthMessage("Logging in...");

        const result = await apiRequest("/auth/login", {
            method: "POST",
            body: JSON.stringify({
                email,
                password
            })
        });

        if (!result.token || !result.user) {
            throw new Error("Invalid login response from server.");
        }

        localStorage.setItem("suroToken", result.token);
        localStorage.setItem(
            "suroUser",
            JSON.stringify(result.user)
        );

        currentUser = result.user;

        $("loginForm").reset();

        showDashboard();

        await loadData();

    } catch (error) {
        showAuthMessage(getErrorMessage(error), true);
    }
});

/* =========================================
   REGISTER
========================================= */

$("signupForm").addEventListener("submit", async event => {
    event.preventDefault();

    const name = $("signupName").value.trim();
    const email = $("signupEmail").value.trim();
    const password = $("signupPassword").value;

    if (!name || !email || !password) {
        showAuthMessage("Please complete all fields.", true);
        return;
    }

    if (password.length < 6) {
        showAuthMessage(
            "Password must contain at least 6 characters.",
            true
        );
        return;
    }

    try {
        showAuthMessage("Creating your account...");

        const result = await apiRequest("/auth/register", {
            method: "POST",
            body: JSON.stringify({
                name,
                email,
                password
            })
        });

        $("signupForm").reset();
        $("loginEmail").value = email;

        switchAuthSection("login");

        showAuthMessage(
            result.message ||
            "Registration successful. Please login."
        );

    } catch (error) {
        showAuthMessage(getErrorMessage(error), true);
    }
});

/* =========================================
   LOGIN / SIGNUP SWITCH
========================================= */

$("showSignup").addEventListener("click", event => {
    event.preventDefault();
    switchAuthSection("signup");
});

$("showLogin").addEventListener("click", event => {
    event.preventDefault();
    switchAuthSection("login");
});

/* =========================================
   LOGOUT
========================================= */

$("logoutBtn").addEventListener("click", () => {
    clearSession();
    showAuthMessage("You have logged out successfully.");
});

/* =========================================
   DATA NORMALIZATION
========================================= */

function normalizeProject(item) {
    return {
        ...item,
        id: item._id || item.id
    };
}

function normalizeRelated(item) {
    const relatedProject = item.projectId;

    return {
        ...item,
        id: item._id || item.id,
        projectId: relatedProject?._id || relatedProject
    };
}

function projectName(id) {
    return projects.find(
        project => String(project.id) === String(id)
    )?.name || "Unknown project";
}

function isOverdue(task) {
    return (
        task.status !== "Completed" &&
        task.deadline &&
        String(task.deadline).slice(0, 10) < today()
    );
}

function projectProgress(project) {
    const related = tasks.filter(
        task => String(task.projectId) === String(project.id)
    );

    if (!related.length) {
        return project.status === "Completed" ? 100 : 0;
    }

    return Math.round(
        related.filter(
            task => task.status === "Completed"
        ).length / related.length * 100
    );
}

function statusBadge(status) {
    const classes = {
        "Completed": "completed",
        "In Progress": "in-progress",
        "Under Review": "review",
        "To Do": "todo",
        "Planning": "todo"
    };

    return `
        <span class="badge ${classes[status] || "todo"}">
            ${escapeHTML(status)}
        </span>
    `;
}

function getVisibleTasks() {
    if (isAdmin()) return tasks;

    return tasks.filter(
        task => task.assignedTo === currentUser?.name
    );
}

/* =========================================
   FILL DROPDOWN OPTIONS
========================================= */

function fillMembers() {
    ["projectAssignedTo", "assignedTo"].forEach(id => {
        const select = $(id);

        if (!select) return;

        const previous = select.value;

        select.innerHTML =
            '<option value="">Select Team Member</option>';

        members.forEach(member => {
            select.add(
                new Option(member.name, member.name)
            );
        });

        select.value = previous;
    });
}

function fillSelect(id, placeholder) {
    const select = $(id);

    if (!select) return;

    const previous = select.value;

    select.innerHTML =
        `<option value="">${placeholder}</option>`;

    projects.forEach(project => {
        select.add(
            new Option(project.name, project.id)
        );
    });

    if (
        [...select.options].some(
            option => option.value === previous
        )
    ) {
        select.value = previous;
    }
}

/* =========================================
   PROJECT FORM OPEN / CLOSE
========================================= */

$("addProjectBtn").addEventListener("click", () => {
    if (!isAdmin()) return;

    $("projectForm").classList.toggle("hidden");
});

function resetProjectForm() {
    $("projectForm").reset();

    $("projectId").value = "";

    $("projectFormTitle").textContent = "Create a project";
    $("saveProjectBtn").textContent = "Save Project";

    $("cancelProjectEdit").classList.add("hidden");
    $("projectForm").classList.add("hidden");
}

/* =========================================
   PROJECT RENDERING
========================================= */

function renderProjects() {
    const search = $("projectSearch").value.toLowerCase();

    const filtered = projects.filter(project =>
        [
            project.name,
            project.description,
            project.assignedTo
        ].join(" ").toLowerCase().includes(search)
    );

    $("projectCountLabel").textContent =
        `${projects.length} projects`;

    $("projectList").innerHTML = filtered.length
        ? filtered.map(project => {
            const count = tasks.filter(
                task => String(task.projectId) === String(project.id)
            ).length;

            const progress = projectProgress(project);

            return `
                <article class="project-card">

                    <h4>${escapeHTML(project.name)}</h4>

                    <p>${escapeHTML(project.description)}</p>

                    <div class="project-meta">
                        <span>
                            Owner:
                            ${escapeHTML(project.assignedTo || "Unassigned")}
                        </span>

                        ${statusBadge(project.status || "To Do")}
                    </div>

                    <div class="progress-cell">
                        <div class="track">
                            <span style="width:${progress}%"></span>
                        </div>

                        <small>${progress}%</small>
                        <small>${count} tasks</small>
                    </div>

                    ${isAdmin() ? `
                        <div class="project-actions">

                            <button
                                class="mini-button"
                                data-project-edit="${escapeHTML(project.id)}">
                                Edit
                            </button>

                            <button
                                class="mini-button danger"
                                data-project-delete="${escapeHTML(project.id)}">
                                Delete
                            </button>

                        </div>
                    ` : ""}

                </article>
            `;
        }).join("")
        : `
            <div class="empty-state">
                No matching projects found.
            </div>
        `;
}

/* =========================================
   CREATE / UPDATE PROJECT
========================================= */

$("projectForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (!isAdmin()) return;

    const id = $("projectId").value;

    const data = {
        name: $("projectName").value.trim(),
        description: $("projectDescription").value.trim(),
        assignedTo: $("projectAssignedTo").value,
        status: $("projectStatus").value
    };

    if (
        !data.name ||
        !data.description ||
        !data.assignedTo
    ) {
        alert("Please complete all project fields.");
        return;
    }

    try {
        if (id) {
            await apiRequest(`/projects/${id}`, {
                method: "PUT",
                body: JSON.stringify(data)
            });

            alert("Project updated successfully!");

        } else {
            await apiRequest("/projects", {
                method: "POST",
                body: JSON.stringify(data)
            });

            alert("Project created successfully!");
        }

        resetProjectForm();

        await loadData();

    } catch (error) {
        alert(getErrorMessage(error));
    }
});

$("cancelProjectEdit").addEventListener("click", () => {
    resetProjectForm();
});
/* =========================================
   PROJECT EDIT / DELETE
========================================= */

$("projectList").addEventListener("click", async event => {
    if (!isAdmin()) return;

    const editButton = event.target.closest("[data-project-edit]");
    const deleteButton = event.target.closest("[data-project-delete]");

    if (editButton) {
        const project = projects.find(
            item => String(item.id) === editButton.dataset.projectEdit
        );

        if (!project) {
            alert("Project not found. Please refresh the page.");
            return;
        }

        $("projectId").value = project.id;
        $("projectName").value = project.name || "";
        $("projectDescription").value = project.description || "";
        $("projectAssignedTo").value = project.assignedTo || "";
        $("projectStatus").value = project.status || "To Do";

        $("projectFormTitle").textContent = "Edit project";
        $("saveProjectBtn").textContent = "Update Project";

        $("cancelProjectEdit").classList.remove("hidden");
        $("projectForm").classList.remove("hidden");

        $("projectForm").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

        return;
    }

    if (deleteButton) {
        const id = deleteButton.dataset.projectDelete;

        const hasTasks = tasks.some(
            task => String(task.projectId) === String(id)
        );

        if (hasTasks) {
            alert(
                "This project has tasks. Delete or reassign those tasks first."
            );
            return;
        }

        if (!confirm("Are you sure you want to delete this project?")) {
            return;
        }

        try {
            await apiRequest(`/projects/${id}`, {
                method: "DELETE"
            });

            alert("Project deleted successfully!");

            await loadData();

        } catch (error) {
            alert(getErrorMessage(error));
        }
    }
});

/* =========================================
   TASK FORM RESET
========================================= */

function resetTaskForm() {
    $("taskForm").reset();

    $("taskId").value = "";

    $("taskFormTitle").textContent = "Create and assign a task";
    $("saveTaskBtn").textContent = "Assign Task";

    $("cancelTaskEdit").classList.add("hidden");
}

/* =========================================
   TASK RENDERING
========================================= */

function renderTasks() {
    const search = $("taskSearch").value.toLowerCase();
    const filter = $("taskStatusFilter").value;

    let filtered = getVisibleTasks().filter(task =>
        [
            task.name,
            projectName(task.projectId),
            task.assignedTo
        ].join(" ").toLowerCase().includes(search)
    );

    if (filter === "Overdue") {
        filtered = filtered.filter(isOverdue);

    } else if (filter !== "All") {
        filtered = filtered.filter(
            task => task.status === filter
        );
    }

    $("taskCountLabel").textContent =
        `${getVisibleTasks().length} tasks`;

    $("taskList").innerHTML = filtered.length
        ? filtered.map(task => `
            <tr>

                <td>
                    <span class="table-primary">
                        ${escapeHTML(task.name)}
                    </span>

                    ${task.description
                        ? `<br><small class="muted-cell">
                            ${escapeHTML(task.description)}
                           </small>`
                        : ""}
                </td>

                <td>${escapeHTML(projectName(task.projectId))}</td>

                <td>${escapeHTML(task.assignedTo)}</td>

                <td class="${isOverdue(task) ? "overdue-text" : ""}">
                    ${escapeHTML(String(task.deadline || "").slice(0, 10))}
                    ${isOverdue(task) ? " • Overdue" : ""}
                </td>

                <td>
                    <span class="badge ${escapeHTML(
                        String(task.priority || "").toLowerCase()
                    )}">
                        ${escapeHTML(task.priority)}
                    </span>
                </td>

                <td>
                    <select
                        class="filter-select"
                        data-task-status="${escapeHTML(task.id)}">

                        ${[
                            "To Do",
                            "In Progress",
                            "Under Review",
                            "Completed"
                        ].map(status => `
                            <option
                                value="${status}"
                                ${task.status === status ? "selected" : ""}>
                                ${status}
                            </option>
                        `).join("")}

                    </select>
                </td>

                <td>
                    ${isAdmin() ? `
                        <div class="action-row">

                            <button
                                class="mini-button"
                                data-task-edit="${escapeHTML(task.id)}">
                                Edit
                            </button>

                            <button
                                class="mini-button danger"
                                data-task-delete="${escapeHTML(task.id)}">
                                Delete
                            </button>

                        </div>
                    ` : "Assigned task"}
                </td>

            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="7" class="empty-cell">
                    No tasks found.
                </td>
            </tr>
        `;
}

/* =========================================
   CREATE / UPDATE TASK
========================================= */

$("taskForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (!isAdmin()) return;

    const id = $("taskId").value;

    const data = {
        name: $("taskName").value.trim(),
        description: $("taskDescription").value.trim(),
        projectId: $("taskProject").value,
        assignedTo: $("assignedTo").value,
        startDate: $("taskStartDate").value,
        deadline: $("taskDeadline").value,
        priority: $("taskPriority").value,
        status: $("taskStatus").value
    };

    if (
        !data.name ||
        !data.projectId ||
        !data.assignedTo ||
        !data.startDate ||
        !data.deadline ||
        !data.priority
    ) {
        alert("Please complete all required task fields.");
        return;
    }

    if (data.deadline < data.startDate) {
        alert("Deadline cannot be before start date.");
        return;
    }

    try {
        if (id) {
            await apiRequest(`/tasks/${id}`, {
                method: "PUT",
                body: JSON.stringify(data)
            });

            alert("Task updated successfully!");

        } else {
            await apiRequest("/tasks", {
                method: "POST",
                body: JSON.stringify(data)
            });

            alert("Task created successfully!");
        }

        resetTaskForm();

        await loadData();

    } catch (error) {
        alert(getErrorMessage(error));
    }
});

$("cancelTaskEdit").addEventListener("click", () => {
    resetTaskForm();
});

/* =========================================
   TASK STATUS UPDATE
========================================= */

$("taskList").addEventListener("change", async event => {
    const select = event.target.closest("[data-task-status]");

    if (!select) return;

    const task = tasks.find(
        item => String(item.id) === select.dataset.taskStatus
    );

    if (!task) return;

    if (
        !isAdmin() &&
        task.assignedTo !== currentUser?.name
    ) {
        alert("You can only update your own assigned tasks.");
        await loadData();
        return;
    }

    try {
        await apiRequest(`/tasks/${task.id}`, {
            method: "PUT",
            body: JSON.stringify({
                status: select.value
            })
        });

        await loadData();

    } catch (error) {
        alert(getErrorMessage(error));
        await loadData();
    }
});

/* =========================================
   TASK EDIT / DELETE
========================================= */

$("taskList").addEventListener("click", async event => {
    if (!isAdmin()) return;

    const editButton = event.target.closest("[data-task-edit]");
    const deleteButton = event.target.closest("[data-task-delete]");

    if (editButton) {
        const task = tasks.find(
            item => String(item.id) === editButton.dataset.taskEdit
        );

        if (!task) {
            alert("Task not found. Please refresh the page.");
            return;
        }

        $("taskId").value = task.id;
        $("taskName").value = task.name || "";
        $("taskDescription").value = task.description || "";

        $("taskProject").value = task.projectId || "";
        $("assignedTo").value = task.assignedTo || "";

        $("taskStartDate").value =
            String(task.startDate || "").slice(0, 10);

        $("taskDeadline").value =
            String(task.deadline || "").slice(0, 10);

        $("taskPriority").value = task.priority || "Medium";
        $("taskStatus").value = task.status || "To Do";

        $("taskFormTitle").textContent = "Edit task";
        $("saveTaskBtn").textContent = "Update Task";

        $("cancelTaskEdit").classList.remove("hidden");

        $("taskForm").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

        return;
    }

    if (deleteButton) {
        const id = deleteButton.dataset.taskDelete;

        if (!confirm("Are you sure you want to delete this task?")) {
            return;
        }

        try {
            await apiRequest(`/tasks/${id}`, {
                method: "DELETE"
            });

            alert("Task deleted successfully!");

            await loadData();

        } catch (error) {
            alert(getErrorMessage(error));
        }
    }
});

/* =========================================
   ADD TEAM MEMBER FORM
========================================= */

$("addMemberBtn").addEventListener("click", () => {
    if (!isAdmin()) return;

    $("addMemberForm").classList.toggle("hidden");
});

$("cancelAddMember").addEventListener("click", () => {
    $("addMemberForm").reset();
    $("addMemberForm").classList.add("hidden");
});

/* =========================================
   PASSWORD SHOW / HIDE
========================================= */

$("toggleMemberPassword").addEventListener("click", () => {
    const passwordInput = $("memberPassword");

    if (passwordInput.type === "password") {
        passwordInput.type = "text";
    } else {
        passwordInput.type = "password";
    }
});

/* =========================================
   CREATE TEAM MEMBER
========================================= */

$("addMemberForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (!isAdmin()) return;

    const name = $("memberName").value.trim();
    const email = $("memberEmail").value.trim();
    const password = $("memberPassword").value;

    if (!name || !email || !password) {
        alert("Please complete all member fields.");
        return;
    }

    if (password.length < 6) {
        alert("Password must contain at least 6 characters.");
        return;
    }

    try {
        await apiRequest("/auth/register", {
            method: "POST",
            body: JSON.stringify({
                name,
                email,
                password
            })
        });

        alert("Team member created successfully!");

        $("addMemberForm").reset();
        $("addMemberForm").classList.add("hidden");

        await loadData();

    } catch (error) {
        alert(getErrorMessage(error));
    }
});

/* =========================================
   TEAM MEMBER RENDERING
========================================= */

function renderTeam() {
    $("teamList").innerHTML = members.length
        ? members.map(member => {
            const assigned = tasks.filter(
                task => task.assignedTo === member.name
            );

            const completed = assigned.filter(
                task => task.status === "Completed"
            ).length;

            const initials = member.name
                .split(" ")
                .map(part => part[0])
                .join("");

            return `
                <article class="team-card">

                    <div class="team-head">

                        <div class="team-avatar">
                            ${escapeHTML(initials)}
                        </div>

                        <div>
                            <h3>${escapeHTML(member.name)}</h3>
                            <p>${escapeHTML(member.role || "Team Member")}</p>
                        </div>

                    </div>

                    <div class="member-stats">

                        <span>
                            ${assigned.length} assigned tasks
                        </span>

                        <strong>
                            ${completed} completed
                        </strong>

                    </div>

                </article>
            `;
        }).join("")
        : `
            <div class="empty-state">
                No team members available.
            </div>
        `;

    $("totalMembers").textContent =
        `${members.length} Members`;
}

/* =========================================
   DASHBOARD RENDERING
========================================= */

function renderDashboard() {
    const visibleTasks = getVisibleTasks();

    const completed = visibleTasks.filter(
        task => task.status === "Completed"
    ).length;

    const pending = visibleTasks.length - completed;

    const overdue = visibleTasks.filter(isOverdue).length;

    $("totalProjects").textContent = projects.length;
    $("totalTasks").textContent = visibleTasks.length;
    $("completedTasks").textContent = completed;
    $("pendingTasks").textContent = pending;
    $("overdueTasks").textContent = overdue;

    const rate = visibleTasks.length
        ? Math.round(completed / visibleTasks.length * 100)
        : 0;

    $("completedPercent").textContent =
        `${rate}% of all tasks`;

    const statuses = [
        "To Do",
        "In Progress",
        "Under Review",
        "Completed"
    ];

    $("statusOverview").innerHTML = statuses.map(status => {
        const count = visibleTasks.filter(
            task => task.status === status
        ).length;

        const percentage = visibleTasks.length
            ? count / visibleTasks.length * 100
            : 0;

        return `
            <div class="status-line">

                <span>${status}</span>

                <div class="track">
                    <span style="width:${percentage}%"></span>
                </div>

                <strong>${count}</strong>

            </div>
        `;
    }).join("");

    const activity = [
        ...updates.map(update => ({
            text: `${update.author || "A team member"} posted an update in ${projectName(update.projectId)}`,
            date: update.createdAt
        })),

        ...visibleTasks.map(task => ({
            text: `Task "${task.name}" assigned to ${task.assignedTo}`,
            date: task.createdAt
        })),

        ...projects.map(project => ({
            text: `Project "${project.name}" created`,
            date: project.createdAt
        }))
    ]
        .filter(item => item.date)
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 5);

    $("recentActivity").innerHTML = activity.length
        ? activity.map(item => `
            <div class="activity-item">

                <span class="activity-dot"></span>

                <div>
                    <strong>${escapeHTML(item.text)}</strong>
                    <small>
                        ${new Date(item.date).toLocaleString()}
                    </small>
                </div>

            </div>
        `).join("")
        : `
            <div class="empty-state">
                No activity yet.
            </div>
        `;

    $("recentProjectsBody").innerHTML = projects.length
        ? projects.slice(0, 5).map(project => {
            const count = tasks.filter(
                task => String(task.projectId) === String(project.id)
            ).length;

            const progress = projectProgress(project);

            return `
                <tr>

                    <td class="table-primary">
                        ${escapeHTML(project.name)}
                    </td>

                    <td>
                        ${escapeHTML(project.assignedTo || "Unassigned")}
                    </td>

                    <td>
                        ${statusBadge(project.status || "To Do")}
                    </td>

                    <td>${count}</td>

                    <td>
                        <div class="progress-cell">

                            <div class="track">
                                <span style="width:${progress}%"></span>
                            </div>

                            <small>${progress}%</small>

                        </div>
                    </td>

                </tr>
            `;
        }).join("")
        : `
            <tr>
                <td colspan="5" class="empty-cell">
                    No projects yet.
                </td>
            </tr>
        `;
}
/* =========================================
   TEAM COMMUNICATION
========================================= */

function renderUpdates() {
    const sorted = [...updates].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    $("updatesList").innerHTML = sorted.length
        ? sorted.map(update => `
            <div class="activity-item">

                <span class="activity-dot"></span>

                <div>
                    <strong>
                        ${escapeHTML(update.author || "Team Member")}
                        •
                        ${escapeHTML(projectName(update.projectId))}
                    </strong>

                    <p>${escapeHTML(update.message)}</p>

                    <small>
                        ${update.createdAt
                            ? new Date(update.createdAt).toLocaleString()
                            : ""}
                    </small>

                    ${isAdmin() ? `
                        <div class="update-actions">
                            <button
                                class="mini-button danger"
                                data-update-delete="${escapeHTML(update.id)}">
                                Delete
                            </button>
                        </div>
                    ` : ""}

                </div>

            </div>
        `).join("")
        : `
            <div class="empty-state">
                No updates posted yet.
            </div>
        `;
}

/* =========================================
   DELETE TEAM UPDATE
========================================= */

$("updatesList").addEventListener("click", async event => {
    const deleteButton = event.target.closest(
        "[data-update-delete]"
    );

    if (!deleteButton || !isAdmin()) return;

    const id = deleteButton.dataset.updateDelete;

    if (!confirm("Are you sure you want to delete this update?")) {
        return;
    }

    deleteButton.disabled = true;

    try {
        await apiRequest(`/updates/${id}`, {
            method: "DELETE"
        });

        alert("Update deleted successfully!");

        await loadData();

    } catch (error) {
        alert(getErrorMessage(error));
        deleteButton.disabled = false;
    }
});

/* =========================================
   POST TEAM UPDATE
========================================= */

$("updateForm").addEventListener("submit", async event => {
    event.preventDefault();

    const data = {
        projectId: $("updateProject").value,
        message: $("updateMessage").value.trim()
    };

    if (!data.projectId || !data.message) {
        alert("Please select a project and enter your update.");
        return;
    }

    try {
        await apiRequest("/updates", {
            method: "POST",
            body: JSON.stringify(data)
        });

        $("updateForm").reset();

        $("updateAuthor").value =
            currentUser?.name || "";

        alert("Update posted successfully!");

        await loadData();

    } catch (error) {
        alert(getErrorMessage(error));
    }
});

/* =========================================
   DOCUMENT RENDERING
========================================= */

function renderDocuments() {
    $("documentCountLabel").textContent =
        `${documents.length} documents`;

    $("documentsList").innerHTML = documents.length
        ? documents.map(doc => `
            <tr>

                <td class="file-name">
                    ${escapeHTML(doc.title)}

                    <br>

                    <small class="muted-cell">
                        ${escapeHTML(doc.originalName || "")}
                    </small>
                </td>

                <td>
                    ${escapeHTML(projectName(doc.projectId))}
                </td>

                <td>
                    ${((doc.size || 0) / 1024).toFixed(1)} KB
                </td>

                <td>
                    ${doc.createdAt
                        ? new Date(doc.createdAt).toLocaleDateString()
                        : ""}
                </td>

                <td>
                    <div class="action-row">

                        ${doc.fileUrl ? `
                            <a
                                class="mini-button"
                                href="${escapeHTML(doc.fileUrl)}"
                                target="_blank"
                                rel="noopener">
                                Open
                            </a>
                        ` : ""}

                        ${isAdmin() ? `
                            <button
                                class="mini-button danger"
                                data-doc-delete="${escapeHTML(doc.id)}">
                                Delete
                            </button>
                        ` : ""}

                    </div>
                </td>

            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="5" class="empty-cell">
                    No documents uploaded yet.
                </td>
            </tr>
        `;
}

/* =========================================
   DOCUMENT UPLOAD
========================================= */

$("documentForm").addEventListener("submit", async event => {
    event.preventDefault();

    const title = $("documentTitle").value.trim();
    const projectId = $("documentProject").value;
    const file = $("documentFile").files[0];

    if (!title || !projectId || !file) {
        alert(
            "Please enter title, select project and choose a file."
        );
        return;
    }

    const formData = new FormData();

    formData.append("title", title);
    formData.append("projectId", projectId);
    formData.append("document", file);

    try {
        await apiRequest("/documents", {
            method: "POST",
            body: formData
        });

        alert("Document uploaded successfully!");

        $("documentForm").reset();

        await loadData();

    } catch (error) {
        console.error("Document upload error:", error);

        alert(
            getErrorMessage(error) ||
            "Document upload failed."
        );
    }
});

/* =========================================
   DOCUMENT DELETE
========================================= */

$("documentsList").addEventListener("click", async event => {
    if (!isAdmin()) return;

    const deleteButton = event.target.closest("[data-doc-delete]");

    if (!deleteButton) return;

    if (!confirm("Are you sure you want to delete this document?")) {
        return;
    }

    try {
        await apiRequest(
            `/documents/${deleteButton.dataset.docDelete}`,
            {
                method: "DELETE"
            }
        );

        alert("Document deleted successfully!");

        await loadData();

    } catch (error) {
        alert(getErrorMessage(error));
    }
});

/* =========================================
   SEARCH AND FILTER
========================================= */

$("projectSearch").addEventListener("input", () => {
    renderProjects();
});

$("taskSearch").addEventListener("input", () => {
    renderTasks();
});

$("taskStatusFilter").addEventListener("change", () => {
    renderTasks();
});

/* =========================================
   SIDEBAR NAVIGATION
========================================= */

function updatePageTitle(link) {
    document.querySelectorAll(".nav-link").forEach(item => {
        item.classList.remove("active");
    });

    link.classList.add("active");

    $("pageTitle").textContent =
        link.querySelector("span").textContent;
}

document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
        updatePageTitle(link);
    });
});

const currentLink = document.querySelector(
    `.nav-link[href="${window.location.hash || "#dashboard"}"]`
);

if (currentLink) {
    updatePageTitle(currentLink);
}

/* =========================================
   CURRENT DATE
========================================= */

$("todayLabel").textContent =
    new Date().toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });

/* =========================================
   RENDER ALL SECTIONS
========================================= */

function renderAll() {
    fillMembers();

    [
        "taskProject",
        "updateProject",
        "documentProject"
    ].forEach(id => {
        fillSelect(id, "Select project");
    });

    renderProjects();
    renderTasks();
    renderTeam();
    renderDashboard();
    renderUpdates();
    renderDocuments();

    applyRolePermissions();
}

/* =========================================
   LOAD DATA FROM BACKEND
========================================= */

async function loadData() {
    if (!getToken()) return;

    try {
        const [
            projectData,
            taskData,
            updateData,
            documentData
        ] = await Promise.all([
            apiRequest("/projects"),
            apiRequest("/tasks"),
            apiRequest("/updates"),
            apiRequest("/documents")
        ]);

        projects = getArray(projectData).map(normalizeProject);
        tasks = getArray(taskData).map(normalizeRelated);
        updates = getArray(updateData).map(normalizeRelated);
        documents = getArray(documentData).map(normalizeRelated);

        if (isAdmin()) {
            const userData = await apiRequest("/auth/users");
            members = getArray(userData);

        } else {
            members = currentUser
                ? [{
                    name: currentUser.name,
                    role: currentUser.role
                }]
                : [];
        }

        renderAll();

    } catch (error) {
        console.error("Data loading error:", error);

        if (getToken()) {
            alert(getErrorMessage(error));
        }
    }
}

/* =========================================
   START APPLICATION
========================================= */

async function startApplication() {
    try {
        const savedUser = localStorage.getItem("suroUser");

        currentUser = savedUser
            ? JSON.parse(savedUser)
            : null;

        if (getToken() && currentUser) {
            showDashboard();
            await loadData();

        } else {
            clearSession();
            switchAuthSection("login");
        }

    } catch (error) {
        console.error("Application start error:", error);

        clearSession();
        switchAuthSection("login");
    }
}

startApplication();

console.log("Suro Bharati Project Manager initialized.");