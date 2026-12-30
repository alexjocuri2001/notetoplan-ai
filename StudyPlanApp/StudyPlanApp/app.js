// --- STARE PRO ---
const planBadge = document.getElementById("planBadge");
const openProBtn = document.getElementById("openProBtn");
const proModal = document.getElementById("proModal");
const closeProModal = document.getElementById("closeProModal");
const proCodeInput = document.getElementById("proCodeInput");
const activateProBtn = document.getElementById("activateProBtn");
const proStatusText = document.getElementById("proStatusText");
const notesProTag = document.getElementById("notesProTag");
const notesLockedCard = document.getElementById("notesLockedCard");
const notesUnlockedArea = document.getElementById("notesUnlockedArea");
const unlockNotesBtn = document.getElementById("unlockNotesBtn");

let proKey = localStorage.getItem("notetoplan_pro_key") || "";
let isPro = Boolean(proKey);

function updateProUI() {
  if (isPro) {
    planBadge.textContent = "Pro Activ";
    planBadge.className = "badge pro";
    openProBtn.classList.add("hidden");
    notesProTag.classList.add("hidden");
    notesLockedCard.classList.add("hidden");
    notesUnlockedArea.classList.remove("hidden");
  } else {
    planBadge.textContent = "Versiune Gratuită";
    planBadge.className = "badge free";
    openProBtn.classList.remove("hidden");
    notesProTag.classList.remove("hidden");
    notesLockedCard.classList.remove("hidden");
    notesUnlockedArea.classList.add("hidden");
  }
}
updateProUI();

function openProModal() {
  proStatusText.textContent = "";
  proModal.classList.remove("hidden");
}

openProBtn.addEventListener("click", openProModal);
unlockNotesBtn.addEventListener("click", openProModal);
closeProModal.addEventListener("click", () => proModal.classList.add("hidden"));

activateProBtn.addEventListener("click", async () => {
  const code = proCodeInput.value.trim();
  if (!code) {
    proStatusText.textContent = "Introdu codul de activare.";
    return;
  }

  activateProBtn.disabled = true;
  proStatusText.textContent = "Se verifică codul...";

  try {
    const res = await fetch("/api/verify-pro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code })
    });
    const data = await res.json();

    if (res.ok && data.valid) {
      proKey = code;
      isPro = true;
      localStorage.setItem("notetoplan_pro_key", code);
      updateProUI();
      proStatusText.textContent = "Versiunea Pro a fost activată!";
      setTimeout(() => proModal.classList.add("hidden"), 900);
    } else {
      proStatusText.textContent = data.error || "Cod invalid.";
    }
  } catch {
    proStatusText.textContent = "Eroare de conexiune. Încearcă din nou.";
  } finally {
    activateProBtn.disabled = false;
  }
});

// --- NAVIGARE PE TAB-URI ---
const tabButtons = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");

tabButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    const targetId = btn.dataset.tab;
    tabButtons.forEach(b => b.classList.remove("active"));
    tabPanels.forEach(p => p.classList.add("hidden"));
    btn.classList.add("active");
    document.getElementById(targetId).classList.remove("hidden");
  });
});

// --- POMODORO ---
const pomoLabel = document.getElementById("pomoLabel");
const pomoTime = document.getElementById("pomoTime");
const pomoStartBtn = document.getElementById("pomoStartBtn");
const pomoResetBtn = document.getElementById("pomoResetBtn");
const pomoModeBtn = document.getElementById("pomoModeBtn");

let pomoSeconds = 25 * 60;
let pomoBreak = false;
let pomoInterval = null;

function renderPomo() {
  const mins = String(Math.floor(pomoSeconds / 60)).padStart(2, "0");
  const secs = String(pomoSeconds % 60).padStart(2, "0");
  pomoTime.textContent = `${mins}:${secs}`;
}

pomoStartBtn.addEventListener("click", () => {
  if (pomoInterval) {
    clearInterval(pomoInterval);
    pomoInterval = null;
    pomoStartBtn.textContent = "Start";
    return;
  }
  pomoStartBtn.textContent = "Pauză";
  pomoInterval = setInterval(() => {
    if (pomoSeconds > 0) {
      pomoSeconds--;
      renderPomo();
    } else {
      clearInterval(pomoInterval);
      pomoInterval = null;
      pomoStartBtn.textContent = "Start";
      alert(pomoBreak ? "Pauza s-a terminat! Hai înapoi la învățat." : "Sesiune completă! Ia o pauză de 5 minute.");
    }
  }, 1000);
});

pomoResetBtn.addEventListener("click", () => {
  clearInterval(pomoInterval);
  pomoInterval = null;
  pomoStartBtn.textContent = "Start";
  pomoSeconds = pomoBreak ? 5 * 60 : 25 * 60;
  renderPomo();
});

pomoModeBtn.addEventListener("click", () => {
  clearInterval(pomoInterval);
  pomoInterval = null;
  pomoStartBtn.textContent = "Start";
  pomoBreak = !pomoBreak;
  pomoSeconds = pomoBreak ? 5 * 60 : 25 * 60;
  pomoLabel.textContent = pomoBreak ? "Pauză scurtă" : "Sesiune de focus";
  pomoModeBtn.textContent = pomoBreak ? "Focus (25m)" : "Pauză (5m)";
  renderPomo();
});

// --- SECȚIUNEA 1: PLAN DE STUDIU ---
const notesInput = document.getElementById("notesInput");
const daysInput = document.getElementById("daysInput");
const generateBtn = document.getElementById("generateBtn");
const statusText = document.getElementById("statusText");
const outputSection = document.getElementById("outputSection");
const planContainer = document.getElementById("planContainer");
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");
const copyBtn = document.getElementById("copyBtn");
const resetBtn = document.getElementById("resetBtn");
const pdfBtn = document.getElementById("pdfBtn");

let currentPlan = [];

function updateProgress() {
  let total = 0;
  let completed = 0;
  currentPlan.forEach(dayObj => {
    dayObj.tasks.forEach(task => {
      total++;
      if (task.done) completed++;
    });
  });
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  progressBar.style.width = percent + "%";
  progressText.textContent = `${completed} din ${total} completate (${percent}%)`;
}

function renderPlan() {
  if (currentPlan.length === 0) {
    outputSection.classList.add("hidden");
    return;
  }

  outputSection.classList.remove("hidden");
  planContainer.innerHTML = "";

  currentPlan.forEach((dayObj, dayIdx) => {
    const block = document.createElement("div");
    block.className = "day-block";

    const title = document.createElement("h3");
    title.textContent = dayObj.title || `Ziua ${dayObj.day}`;
    block.appendChild(title);

    dayObj.tasks.forEach((task, taskIdx) => {
      const label = document.createElement("label");
      label.className = "task-item" + (task.done ? " done" : "");

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = task.done;
      checkbox.addEventListener("change", () => {
        currentPlan[dayIdx].tasks[taskIdx].done = checkbox.checked;
        label.classList.toggle("done", checkbox.checked);
        updateProgress();
      });

      const span = document.createElement("span");
      span.textContent = task.text;

      label.appendChild(checkbox);
      label.appendChild(span);
      block.appendChild(label);
    });

    planContainer.appendChild(block);
  });

  updateProgress();
}

generateBtn.addEventListener("click", async () => {
  const topic = notesInput.value.trim();
  let days = Math.min(Math.max(parseInt(daysInput.value, 10) || 1, 1), 30);

  if (!topic) {
    statusText.textContent = "Scrie ce vrei să înveți!";
    return;
  }

  if (!isPro && days > 3) {
    openProModal();
    proStatusText.textContent = "Planurile de peste 3 zile sunt disponibile în versiunea Pro.";
    return;
  }

  generateBtn.disabled = true;
  generateBtn.textContent = "Se generează...";
  statusText.textContent = "Se generează planul tău de studiu...";

  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "plan", topic, days, proKey })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Nu am putut genera planul.");

    currentPlan = data.plan.map((d, idx) => ({
      day: d.day || idx + 1,
      title: d.title || `Ziua ${idx + 1}`,
      tasks: (d.tasks || []).map(t => ({ text: String(t), done: false }))
    }));
    renderPlan();
    statusText.textContent = "Plan generat cu succes!";
  } catch (err) {
    statusText.textContent = err.message;
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = "Generează Planul cu AI";
  }
});

pdfBtn.addEventListener("click", () => {
  if (!isPro) {
    openProModal();
    proStatusText.textContent = "Exportul PDF este disponibil în versiunea Pro.";
    return;
  }
  window.print();
});

copyBtn.addEventListener("click", () => {
  let text = "";
  currentPlan.forEach(dayObj => {
    text += `${dayObj.title || "Ziua " + dayObj.day}:\n`;
    dayObj.tasks.forEach(t => {
      text += ` - [${t.done ? "x" : " "}] ${t.text}\n`;
    });
    text += "\n";
  });
  navigator.clipboard.writeText(text.trim());
  copyBtn.textContent = "Copiat!";
  setTimeout(() => (copyBtn.textContent = "Copiază"), 1500);
});

resetBtn.addEventListener("click", () => {
  currentPlan = [];
  statusText.textContent = "";
  notesInput.value = "";
  renderPlan();
});

// --- SECȚIUNEA 2: QUIZ AI ---
const quizTopicInput = document.getElementById("quizTopicInput");
const quizCountInput = document.getElementById("quizCountInput");
const generateQuizBtn = document.getElementById("generateQuizBtn");
const quizStatusText = document.getElementById("quizStatusText");
const quizOutputSection = document.getElementById("quizOutputSection");
const quizContainer = document.getElementById("quizContainer");
const quizScoreText = document.getElementById("quizScoreText");

generateQuizBtn.addEventListener("click", async () => {
  const topic = quizTopicInput.value.trim();
  const count = Math.min(Math.max(parseInt(quizCountInput.value, 10) || 3, 3), 10);

  if (!topic) {
    quizStatusText.textContent = "Scrie subiectul sau lipește lecția!";
    return;
  }

  if (!isPro && count > 3) {
    openProModal();
    proStatusText.textContent = "Quiz-urile cu peste 3 întrebări sunt disponibile în versiunea Pro.";
    return;
  }

  generateQuizBtn.disabled = true;
  generateQuizBtn.textContent = "Se generează...";
  quizStatusText.textContent = "Se pregătesc întrebările...";

  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "quiz", topic, count, proKey })
    });
    const data = await response.json();
    if (!response.ok || !data.quiz) throw new Error(data.error || "Nu am putut genera quiz-ul.");

    let score = 0;
    const total = data.quiz.length;
    quizScoreText.textContent = `Scor: 0 / ${total}`;
    quizContainer.innerHTML = "";
    quizOutputSection.classList.remove("hidden");

    data.quiz.forEach((q, idx) => {
      const qDiv = document.createElement("div");
      qDiv.className = "quiz-question";
      const p = document.createElement("p");
      p.textContent = `${idx + 1}. ${q.question}`;
      qDiv.appendChild(p);

      (q.options || []).forEach((opt, optIdx) => {
        const btn = document.createElement("button");
        btn.className = "quiz-opt";
        btn.textContent = opt;
        btn.addEventListener("click", () => {
          const allBtns = qDiv.querySelectorAll(".quiz-opt");
          allBtns.forEach(b => (b.disabled = true));
          if (optIdx === q.correctIndex) {
            btn.classList.add("correct");
            score++;
            quizScoreText.textContent = `Scor: ${score} / ${total}`;
          } else {
            btn.classList.add("wrong");
            if (allBtns[q.correctIndex]) allBtns[q.correctIndex].classList.add("correct");
          }
        });
        qDiv.appendChild(btn);
      });

      quizContainer.appendChild(qDiv);
    });

    quizStatusText.textContent = "Quiz generat!";
  } catch (err) {
    quizStatusText.textContent = err.message;
  } finally {
    generateQuizBtn.disabled = false;
    generateQuizBtn.textContent = "Generează Quiz";
  }
});

// --- SECȚIUNEA 3: NOTIȚE & REZUMAT ---
const summaryInput = document.getElementById("summaryInput");
const generateNotesBtn = document.getElementById("generateNotesBtn");
const notesStatusText = document.getElementById("notesStatusText");
const notesOutputSection = document.getElementById("notesOutputSection");
const notesOutputTitle = document.getElementById("notesOutputTitle");
const notesContainer = document.getElementById("notesContainer");
const copyNotesBtn = document.getElementById("copyNotesBtn");
const pdfNotesBtn = document.getElementById("pdfNotesBtn");

let currentNotes = [];

generateNotesBtn.addEventListener("click", async () => {
  const topic = summaryInput.value.trim();
  if (!topic) {
    notesStatusText.textContent = "Scrie subiectul sau lipește textul!";
    return;
  }

  generateNotesBtn.disabled = true;
  generateNotesBtn.textContent = "Se generează...";
  notesStatusText.textContent = "Se structurează notițele...";

  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "notes", topic, proKey })
    });
    const data = await response.json();
    if (!response.ok || !data.notes) throw new Error(data.error || "Nu am putut genera notițele.");

    notesOutputTitle.textContent = data.notes.title || "Notițe structurate";
    currentNotes = data.notes.sections || [];
    notesContainer.innerHTML = "";
    notesOutputSection.classList.remove("hidden");

    currentNotes.forEach(sec => {
      const div = document.createElement("div");
      div.className = "note-section";
      const h3 = document.createElement("h3");
      h3.textContent = sec.heading;
      div.appendChild(h3);

      const ul = document.createElement("ul");
      (sec.bullets || []).forEach(item => {
        const li = document.createElement("li");
        li.textContent = item;
        ul.appendChild(li);
      });
      div.appendChild(ul);
      notesContainer.appendChild(div);
    });

    notesStatusText.textContent = "Notițe generate!";
  } catch (err) {
    notesStatusText.textContent = err.message;
  } finally {
    generateNotesBtn.disabled = false;
    generateNotesBtn.textContent = "Generează Notițe";
  }
});

copyNotesBtn.addEventListener("click", () => {
  let text = `${notesOutputTitle.textContent}\n\n`;
  currentNotes.forEach(sec => {
    text += `${sec.heading}:\n`;
    (sec.bullets || []).forEach(b => (text += ` - ${b}\n`));
    text += "\n";
  });
  navigator.clipboard.writeText(text.trim());
  copyNotesBtn.textContent = "Copiat!";
  setTimeout(() => (copyNotesBtn.textContent = "Copiază"), 1500);
});

pdfNotesBtn.addEventListener("click", () => window.print());