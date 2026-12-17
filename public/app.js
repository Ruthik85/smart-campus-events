(() => {
  "use strict";

  const API_BASE = "/api";
  const THEME_KEY = "scems_theme_v1";

  let state = {
    events: [],
    registrations: [],
    deptLimit: 2,
    theme: "light"
  };

  const dom = {
    alertContainer: document.getElementById("alertContainer"),
    eventCardsContainer: document.getElementById("eventCardsContainer"),
    statsTableBody: document.getElementById("statsTableBody"),
    overallSummaryBadge: document.getElementById("overallSummaryBadge"),
    registrationsTableBody: document.getElementById("registrationsTableBody"),
    registrationForm: document.getElementById("registrationForm"),
    studentId: document.getElementById("studentId"),
    studentName: document.getElementById("studentName"),
    studentDept: document.getElementById("studentDept"),
    eventSelect: document.getElementById("eventSelect"),
    studentEmail: document.getElementById("studentEmail"),
    searchStudentId: document.getElementById("searchStudentId"),
    filterEvent: document.getElementById("filterEvent"),
    filterDept: document.getElementById("filterDept"),
    btnClearFilters: document.getElementById("btnClearFilters"),
    btnResetDemo: document.getElementById("btnResetDemo"),
    deptLimitInput: document.getElementById("deptLimitInput"),
    btnSaveDeptLimit: document.getElementById("btnSaveDeptLimit"),
    darkModeSwitch: document.getElementById("darkModeSwitch"),
    darkModeLabel: document.getElementById("darkModeLabel")
  };

  function applyTheme(theme) {
    state.theme = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-bs-theme", state.theme);
    dom.darkModeSwitch.checked = state.theme === "dark";
    dom.darkModeLabel.innerHTML =
      state.theme === "dark"
        ? `<i class="bi bi-sun-fill text-warning"></i> Light`
        : `<i class="bi bi-moon-stars-fill text-warning"></i> Dark`;
    localStorage.setItem(THEME_KEY, state.theme);
  }

  function showAlert(message, type = "success") {
    const iconMap = {
      success: "bi-check-circle-fill",
      warning: "bi-exclamation-triangle-fill",
      danger: "bi-x-octagon-fill",
      info: "bi-info-circle-fill"
    };

    dom.alertContainer.innerHTML = `
      <div class="alert alert-${type} alert-dismissible fade show d-flex align-items-center shadow-sm mb-0" role="alert">
        <i class="bi ${iconMap[type] || iconMap.info} me-2 fs-5"></i>
        <div>${message}</div>
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
      </div>
    `;
  }

  async function loadAllData() {
    try {
      const params = new URLSearchParams();
      const searchVal = dom.searchStudentId.value.trim();
      if (searchVal) params.set("studentId", searchVal);
      if (dom.filterEvent.value && dom.filterEvent.value !== "ALL") {
        params.set("eventId", dom.filterEvent.value);
      }
      if (dom.filterDept.value && dom.filterDept.value !== "ALL") {
        params.set("dept", dom.filterDept.value);
      }

      const [eventsRes, regsRes] = await Promise.all([
        fetch(`${API_BASE}/events`),
        fetch(`${API_BASE}/registrations?${params.toString()}`)
      ]);

      if (!eventsRes.ok || !regsRes.ok) {
        throw new Error("Failed to fetch data from server.");
      }

      const eventsData = await eventsRes.json();
      const regsData = await regsRes.json();

      state.events = eventsData.events;
      state.deptLimit = eventsData.deptLimit;
      state.registrations = regsData;

      renderAll();
    } catch (err) {
      showAlert(`<strong>Server Error:</strong> ${err.message}`, "danger");
    }
  }

  function validateFormInputs({ studentId, name, dept, eventId, email }) {
    const errors = [];
    const idRegex = /^[A-Za-z0-9_-]{2,20}$/;
    const nameRegex = /^[A-Za-z\s.'-]{2,50}$/;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    dom.studentId.classList.toggle("is-invalid", !idRegex.test(studentId));
    if (!idRegex.test(studentId)) errors.push("Student ID must be 2–20 alphanumeric characters.");

    dom.studentName.classList.toggle("is-invalid", !nameRegex.test(name));
    if (!nameRegex.test(name)) errors.push("Name must contain at least 2 valid alphabetic characters.");

    dom.studentDept.classList.toggle("is-invalid", !dept);
    if (!dept) errors.push("Please select a valid department.");

    dom.eventSelect.classList.toggle("is-invalid", !eventId);
    if (!eventId) errors.push("Please select a valid campus event.");

    dom.studentEmail.classList.toggle("is-invalid", !emailRegex.test(email));
    if (!emailRegex.test(email)) errors.push("Please enter a valid email address.");

    return errors;
  }

  async function handleRegisterStudent(e) {
    e.preventDefault();

    const payload = {
      studentId: dom.studentId.value.trim().toUpperCase(),
      name: dom.studentName.value.trim(),
      dept: dom.studentDept.value.trim(),
      eventId: dom.eventSelect.value.trim(),
      email: dom.studentEmail.value.trim().toLowerCase()
    };

    const validationErrors = validateFormInputs(payload);
    if (validationErrors.length > 0) {
      showAlert(`<strong>Validation Error:</strong> ${validationErrors[0]}`, "danger");
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/registrations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        showAlert(`<strong>Error:</strong> ${data.message}`, "danger");
        return;
      }

      dom.registrationForm.reset();
      await loadAllData();

      if (data.registration.status === "CONFIRMED") {
        showAlert(
          `<strong>Registration Confirmed!</strong> ${payload.name} (${payload.studentId} - ${payload.dept}) is confirmed for <strong>${data.eventName}</strong>.`,
          "success"
        );
      } else {
        showAlert(
          `<strong>Added to Waiting List (Position #${data.waitlistPosition}):</strong> ${data.reason}. ${payload.name} (${payload.studentId}) has been placed on the FIFO waiting list for <strong>${data.eventName}</strong>.`,
          "warning"
        );
      }
    } catch (err) {
      showAlert(`<strong>Network Error:</strong> ${err.message}`, "danger");
    }
  }

  async function handleCancelRegistration(studentId, eventId) {
    try {
      const res = await fetch(
        `${API_BASE}/registrations/${encodeURIComponent(studentId)}/${encodeURIComponent(eventId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();

      if (!res.ok) {
        showAlert(`<strong>Error:</strong> ${data.message}`, "danger");
        return;
      }

      await loadAllData();

      let msg = `Cancelled registration for <strong>${data.removed.name} (${data.removed.studentId})</strong> in <strong>${data.eventName}</strong>.`;
      if (data.promoted) {
        msg += ` <strong>FIFO Promotion:</strong> ${data.promoted.name} (${data.promoted.studentId} - ${data.promoted.dept}) was automatically promoted from the waiting list!`;
      }
      showAlert(msg, "info");
    } catch (err) {
      showAlert(`<strong>Network Error:</strong> ${err.message}`, "danger");
    }
  }

  async function handleUpdateDeptLimit() {
    const newLimit = parseInt(dom.deptLimitInput.value, 10);
    if (isNaN(newLimit) || newLimit < 1 || newLimit > 50) {
      showAlert("Department limit must be a valid number between 1 and 50.", "danger");
      dom.deptLimitInput.value = state.deptLimit;
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/settings/dept-limit`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deptLimit: newLimit })
      });
      const data = await res.json();
      if (!res.ok) {
        showAlert(`<strong>Error:</strong> ${data.message}`, "danger");
        return;
      }

      await loadAllData();
      showAlert(
        `<strong>Policy Updated:</strong> Maximum confirmed seats per department per event is now <strong>${data.deptLimit}</strong>.`,
        "success"
      );
    } catch (err) {
      showAlert(`<strong>Network Error:</strong> ${err.message}`, "danger");
    }
  }

  async function handleResetDemo() {
    try {
      const res = await fetch(`${API_BASE}/registrations/reset-demo`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        showAlert(`<strong>Error:</strong> ${data.message}`, "danger");
        return;
      }
      await loadAllData();
      showAlert(data.message, "info");
    } catch (err) {
      showAlert(`<strong>Network Error:</strong> ${err.message}`, "danger");
    }
  }

  function getEventName(eventId) {
    const ev = state.events.find((e) => e.id === eventId);
    return ev ? ev.name : "";
  }

  function renderEventDropdowns() {
    const currentFormSelection = dom.eventSelect.value;
    const currentFilterSelection = dom.filterEvent.value;

    dom.eventSelect.innerHTML =
      `<option value="">Choose Event...</option>` +
      state.events
        .map((ev) => {
          const tag = ev.availableSeats > 0 ? `${ev.availableSeats} seats left` : "FULL - Waitlist";
          return `<option value="${ev.id}">${ev.id} - ${ev.name} (${tag})</option>`;
        })
        .join("");

    dom.filterEvent.innerHTML =
      `<option value="ALL">All Events</option>` +
      state.events.map((ev) => `<option value="${ev.id}">${ev.id} - ${ev.name}</option>`).join("");

    if (currentFormSelection) dom.eventSelect.value = currentFormSelection;
    if (currentFilterSelection) dom.filterEvent.value = currentFilterSelection;
  }

  function renderEventCards() {
    dom.eventCardsContainer.innerHTML = state.events
      .map((ev) => {
        const pct = Math.min(100, Math.round((ev.confirmedCount / ev.maxSeats) * 100));
        const isFull = ev.availableSeats === 0;

        return `
          <div class="col-12 col-md-4">
            <div class="card event-card shadow-sm border-0 h-100 ${isFull ? "event-full" : ""}">
              <div class="card-body">
                <div class="d-flex justify-content-between align-items-start mb-2">
                  <div>
                    <span class="badge bg-secondary mb-1">${ev.id}</span>
                    <h5 class="card-title fw-bold mb-0">${ev.name}</h5>
                  </div>
                  <span class="badge ${isFull ? "bg-danger" : "bg-success"}">
                    ${isFull ? "Full (Waitlist Open)" : `${ev.availableSeats} Available`}
                  </span>
                </div>
                <div class="d-flex justify-content-between small text-body-secondary mt-3 mb-1">
                  <span>Confirmed: <strong>${ev.confirmedCount} / ${ev.maxSeats}</strong></span>
                  <span>Waitlist: <strong>${ev.waitlistCount}</strong></span>
                </div>
                <div class="progress">
                  <div class="progress-bar ${isFull ? "bg-danger" : "bg-primary"}"
                       role="progressbar" style="width: ${pct}%"
                       aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"></div>
                </div>
              </div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderStatsTable() {
    let totalConfirmed = 0;
    let totalWaitlist = 0;

    dom.statsTableBody.innerHTML = state.events
      .map((ev) => {
        totalConfirmed += ev.confirmedCount;
        totalWaitlist += ev.waitlistCount;

        const deptBadges =
          Object.entries(ev.deptCounts || {})
            .map(([dept, count]) => {
              const atLimit = count >= state.deptLimit;
              return `<span class="badge ${atLimit ? "bg-warning text-dark" : "bg-body-secondary text-body border"} me-1">${dept}: ${count}/${state.deptLimit}</span>`;
            })
            .join("") || `<span class="text-body-secondary small">None</span>`;

        return `
          <tr>
            <td class="fw-semibold">${ev.id}</td>
            <td>${ev.name}</td>
            <td class="text-center">${ev.maxSeats}</td>
            <td class="text-center fw-bold text-success">${ev.confirmedCount}</td>
            <td class="text-center fw-bold ${ev.availableSeats === 0 ? "text-danger" : "text-primary"}">${ev.availableSeats}</td>
            <td class="text-center fw-bold text-warning-emphasis">${ev.waitlistCount}</td>
            <td>${deptBadges}</td>
          </tr>
        `;
      })
      .join("");

    dom.overallSummaryBadge.textContent = `Confirmed: ${totalConfirmed} | Waitlisted: ${totalWaitlist}`;
  }

  function renderRegistrationsTable() {
    if (state.registrations.length === 0) {
      dom.registrationsTableBody.innerHTML = `
        <tr>
          <td colspan="8" class="text-center py-4 text-body-secondary">
            <i class="bi bi-inbox fs-4 d-block mb-1"></i>
            No matching student registrations found.
          </td>
        </tr>
      `;
      return;
    }

    dom.registrationsTableBody.innerHTML = state.registrations
      .map((reg, index) => {
        const statusBadge =
          reg.status === "CONFIRMED"
            ? `<span class="badge badge-status-confirmed"><i class="bi bi-check2-circle me-1"></i>Confirmed</span>`
            : `<span class="badge badge-status-waitlist"><i class="bi bi-hourglass-split me-1"></i>Waitlist #${reg.waitlistPosition}</span>`;

        return `
          <tr>
            <td>${index + 1}</td>
            <td class="fw-bold">${reg.studentId}</td>
            <td>${reg.name}</td>
            <td><span class="badge bg-secondary-subtle text-body border">${reg.dept}</span></td>
            <td class="small text-body-secondary">${reg.email}</td>
            <td><strong>${reg.eventId}</strong> - ${getEventName(reg.eventId)}</td>
            <td>${statusBadge}</td>
            <td class="text-end">
              <button class="btn btn-outline-danger btn-sm btn-cancel"
                      data-student-id="${reg.studentId}"
                      data-event-id="${reg.eventId}">
                <i class="bi bi-trash"></i> Cancel
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderAll() {
    dom.deptLimitInput.value = state.deptLimit;
    renderEventDropdowns();
    renderEventCards();
    renderStatsTable();
    renderRegistrationsTable();
  }

  function bindEvents() {
    dom.registrationForm.addEventListener("submit", handleRegisterStudent);

    dom.registrationsTableBody.addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-cancel");
      if (!btn) return;
      handleCancelRegistration(btn.dataset.studentId, btn.dataset.eventId);
    });

    dom.searchStudentId.addEventListener("input", loadAllData);
    dom.filterEvent.addEventListener("change", loadAllData);
    dom.filterDept.addEventListener("change", loadAllData);

    dom.btnClearFilters.addEventListener("click", () => {
      dom.searchStudentId.value = "";
      dom.filterEvent.value = "ALL";
      dom.filterDept.value = "ALL";
      loadAllData();
    });

    dom.btnSaveDeptLimit.addEventListener("click", handleUpdateDeptLimit);
    dom.btnResetDemo.addEventListener("click", handleResetDemo);

    dom.darkModeSwitch.addEventListener("change", (e) => {
      applyTheme(e.target.checked ? "dark" : "light");
    });
  }

  applyTheme(localStorage.getItem(THEME_KEY) || "light");
  bindEvents();
  loadAllData();
})();
