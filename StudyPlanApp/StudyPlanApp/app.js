document.addEventListener("DOMContentLoaded", () => {
  const PRO_STORAGE_KEY = "notetoplan_pro_key";

  function getProKey() {
    return localStorage.getItem(PRO_STORAGE_KEY) || "";
  }

  function isPro() {
    return Boolean(getProKey());
  }

  function updateProUI() {
    const pro = isPro();
    const badge = document.getElementById("planBadge");
    const openProBtn = document.getElementById("openProBtn");
    const notesProTag = document.getElementById("notesProTag");
    const notesLockedCard = document.getElementById("notesLockedCard");
    const notesUnlockedCard = document.getElementById("notesUnlockedCard");

    if (pro) {
      badge.textContent = "Pro Activ";
      badge.className = "badge badge-pro";
      openProBtn.classList.add("hidden");
      notesProTag.classList.add("hidden");
      notesLockedCard.classList.add("hidden");
      notesUnlockedCard.classList.remove("hidden");
    } else {
      badge.textContent = "Versiune Gratuită";
      badge.className = "badge badge-free";
      openProBtn.classList.remove("hidden");
      notesProTag.classList.remove("hidden");
      notesLockedCard.classList.remove("hidden");
      notesUnlockedCard.classList.add("hidden");
    }
  }

  // Tab-uri
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabContents = document.querySelectorAll(".tab-content");

  tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      tabBtns.forEach(b => b.classList.remove("active"));
      tabContents.forEach(c => c.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`tab-${target}`).classList.add("active");
    });
  });

  // Modal Pro
  const proModal = document.getElementById("proModal");
  const openProBtn = document.getElementById("openProBtn");
  const unlockFromNotesBtn = document.getElementById("unlockFromNotesBtn");
  const closeProModal = document.getElementById("closeProModal");
  const activateProBtn = document.getElementById("activateProBtn");
  const proCodeInput = document.getElementById("proCodeInput");
  const proStatusMsg = document.getElementById("proStatusMsg");

  function openModal() {
    proStatusMsg.textContent = "";
    proStatusMsg.className = "status-msg";
    proModal.classList.remove("hidden");
  }

  openProBtn.addEventListener("click", openModal);
  unlockFromNotesBtn.addEventListener("click", openModal);
  closeProModal.addEventListener("click", () => proModal.classList.add("hidden"));
  proModal.addEventListener("click", e => {
    if (e.target === proModal) proModal.classList.add("hidden");
  });

  activateProBtn.addEventListener("click", async () => {
    const code = proCodeInput.value.trim().toUpperCase();
    if (!code) {
      proStatusMsg.textContent = "Introdu un cod de activare.";
      proStatusMsg.className = "status-msg error";
      return;
    }

    activateProBtn.disabled = true;
    proStatusMsg.textContent = "Se verifică codul...";
    proStatusMsg.className = "status-msg";

    try {
      const res = await fetch("/api/verify-pro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code })
      });
      const data = await res.json();

      if (res.ok && data.valid) {
        localStorage.setItem(PRO_STORAGE_KEY, code);
        proStatusMsg.textContent = "Pro activat cu succes!";
        proStatusMsg.className = "status-msg success";
        updateProUI();
        setTimeout(() => proModal.classList.add("hidden"), 900);
      } else {
        proStatusMsg.textContent = data.error || "Cod invalid.";
        proStatusMsg.className = "status-msg error";
      }
    } catch (err) {
      proStatusMsg.textContent = "Eroare de conexiune. Încearcă din nou.";
      proStatusMsg.className = "status-msg error";
    } finally {
      activateProBtn.disabled = false;
    }
  });

  // Pomodoro Timer
  let timerSeconds = 25 * 60;
  let timerInterval = null;
  const timerText = document.getElementById("timerText");
  const startTimerBtn = document.getElementById("startTimerBtn");
  const resetTimerBtn = document.getElementById("resetTimerBtn");
  const breakTimerBtn = document.getElementById("breakTimerBtn");

  function renderTimer() {
    const mins = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
    const secs = String(timerSeconds % 60).padStart(2, "0");
    timerText.textContent = `${mins}:${secs}`;
  }

  startTimerBtn.addEventListener("click", () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
      startTimerBtn.textContent = "Start";
      return;
    }
    startTimerBtn.textContent = "Pauză";
    timerInterval = setInterval(() => {
      if (timerSeconds > 0) {
        timerSeconds--;
        renderTimer();
      } else {
        clearInterval(timerInterval);
        timerInterval = null;
        startTimerBtn.textContent = "Start";
      }
    }, 1000);
  });

  resetTimerBtn.addEventListener("click", () => {
    clearInterval(timerInterval);
    timerInterval = null;
    timerSeconds = 25 * 60;
    startTimerBtn.textContent = "Start";
    renderTimer();
  });

  breakTimerBtn.addEventListener("click", () => {
    clearInterval(timerInterval);
    timerInterval = null;
    timerSeconds = 5 * 60;
    startTimerBtn.textContent = "Start";
    renderTimer();
  });

  // Generează Plan de studiu
  const generatePlanBtn = document.getElementById("generatePlanBtn");
  const topicInput = document.getElementById("topicInput");
  const daysInput = document.getElementById("daysInput");
  const statusMsg = document.getElementById("statusMsg");
  const resultsSection = document.getElementById("resultsSection");

  generatePlanBtn.addEventListener("click", async () => {
    const topic = topicInput.value.trim();
    const days = parseInt(daysInput.value, 10) || 3;

    if (!topic) {
      statusMsg.textContent = "Scrie ce vrei să înveți mai întâi.";
      statusMsg.className = "status-msg error";
      return;
    }

    if (!isPro() && days > 3) {
      openModal();
      return;
    }

    generatePlanBtn.disabled = true;
    statusMsg.textContent = "AI-ul generează planul tău...";
    statusMsg.className = "status-msg";
    resultsSection.innerHTML = "";

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "plan", topic, days, proKey: getProKey() })
      });
      const data = await res.json();

      if (!res.ok) {
        statusMsg.textContent = data.error || "A apărut o eroare.";
        statusMsg.className = "status-msg error";
        return;
      }

      statusMsg.textContent = "";
      (data.plan || []).forEach(day => {
        const card = document.createElement("div");
        card.className = "result-card";
        const tasksHtml = (day.tasks || []).map(t => `<li>${t}</li>`).join("");
        card.innerHTML = `<h3>${day.title || `Ziua ${day.day}`}</h3><ul>${tasksHtml}</ul>`;
        resultsSection.appendChild(card);
      });
    } catch (err) {
      statusMsg.textContent = "Eroare de rețea. Încearcă din nou.";
      statusMsg.className = "status-msg error";
    } finally {
      generatePlanBtn.disabled = false;
    }
  });

  // Generează Quiz AI
  const generateQuizBtn = document.getElementById("generateQuizBtn");
  const quizTopicInput = document.getElementById("quizTopicInput");
  const quizCountInput = document.getElementById("quizCountInput");
  const quizStatusMsg = document.getElementById("quizStatusMsg");
  const quizResults = document.getElementById("quizResults");

  generateQuizBtn.addEventListener("click", async () => {
    const topic = quizTopicInput.value.trim();
    const count = parseInt(quizCountInput.value, 10) || 3;

    if (!topic) {
      quizStatusMsg.textContent = "Scrie materia sau subiectul pentru quiz.";
      quizStatusMsg.className = "status-msg error";
      return;
    }

    if (!isPro() && count > 3) {
      openModal();
      return;
    }

    generateQuizBtn.disabled = true;
    quizStatusMsg.textContent = "AI-ul generează întrebările...";
    quizStatusMsg.className = "status-msg";
    quizResults.innerHTML = "";

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "quiz", topic, count, proKey: getProKey() })
      });
      const data = await res.json();

      if (!res.ok) {
        quizStatusMsg.textContent = data.error || "A apărut o eroare.";
        quizStatusMsg.className = "status-msg error";
        return;
      }

      quizStatusMsg.textContent = "";
      (data.quiz || []).forEach((q, idx) => {
        const card = document.createElement("div");
        card.className = "result-card";
        const title = document.createElement("h3");
        title.textContent = `${idx + 1}. ${q.question}`;
        card.appendChild(title);

        (q.options || []).forEach((opt, optIdx) => {
          const btn = document.createElement("button");
          btn.className = "quiz-option";
          btn.textContent = opt;
          btn.addEventListener("click", () => {
            if (optIdx === q.correctIndex) {
              btn.classList.add("correct");
            } else {
              btn.classList.add("wrong");
            }
          });
          card.appendChild(btn);
        });

        quizResults.appendChild(card);
      });
    } catch (err) {
      quizStatusMsg.textContent = "Eroare de rețea. Încearcă din nou.";
      quizStatusMsg.className = "status-msg error";
    } finally {
      generateQuizBtn.disabled = false;
    }
  });

  // Generează Notițe & Rezumat
  const generateNotesBtn = document.getElementById("generateNotesBtn");
  const notesInput = document.getElementById("notesInput");
  const notesStatusMsg = document.getElementById("notesStatusMsg");
  const notesResults = document.getElementById("notesResults");

  generateNotesBtn.addEventListener("click", async () => {
    const topic = notesInput.value.trim();
    if (!topic) {
      notesStatusMsg.textContent = "Lipește textul pe care vrei să-l rezumi.";
      notesStatusMsg.className = "status-msg error";
      return;
    }

    generateNotesBtn.disabled = true;
    notesStatusMsg.textContent = "AI-ul structurează notițele...";
    notesStatusMsg.className = "status-msg";
    notesResults.innerHTML = "";

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "notes", topic, proKey: getProKey() })
      });
      const data = await res.json();

      if (!res.ok) {
        notesStatusMsg.textContent = data.error || "A apărut o eroare.";
        notesStatusMsg.className = "status-msg error";
        return;
      }

      notesStatusMsg.textContent = "";
      const notes = data.notes || {};
      const card = document.createElement("div");
      card.className = "result-card";
      let html = `<h3>${notes.title || "Notițe structurate"}</h3>`;
      (notes.sections || []).forEach(sec => {
        const bullets = (sec.bullets || []).map(b => `<li>${b}</li>`).join("");
        html += `<h4 style="margin-top:12px;color:#e2e8f0;">${sec.heading}</h4><ul>${bullets}</ul>`;
      });
      card.innerHTML = html;
      notesResults.appendChild(card);
    } catch (err) {
      notesStatusMsg.textContent = "Eroare de rețea. Încearcă din nou.";
      notesStatusMsg.className = "status-msg error";
    } finally {
      generateNotesBtn.disabled = false;
    }
  });

  updateProUI();
});
