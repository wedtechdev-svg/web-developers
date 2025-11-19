// Extracted script from quiz2.html — initializes and runs the quiz
(async function() {
  // Load questions from external file with error handling
  let doc;
  try {
    const resp = await fetch('questions.html');
    if (!resp.ok) throw new Error('Failed to load questions: ' + resp.status);
    const raw = await resp.text();
    const parser = new DOMParser();
    doc = parser.parseFromString(raw, 'text/html');
  } catch (err) {
    const area = document.getElementById('quizArea');
    area.innerHTML = `<div style="color:#900;">Could not load questions. ${err.message}</div>`;
    console.error(err);
    return;
  }

  const qNodes = Array.from(doc.querySelectorAll('.question'));
  const letters = ["A","B","C","D","E","F"];

  // escape HTML so option text containing angle brackets doesn't break innerHTML
  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Map questions to a consistent internal shape: { text, options: [{text,value}], correct }
  const questions = qNodes.map(qn => {
    const text = qn.querySelector('.q-text')?.innerHTML || '';
    const inputs = Array.from(qn.querySelectorAll('.options input'));
    const options = inputs.map((input, i) => ({ text: input.parentElement.textContent.trim(), value: input.value || String(i) }));

    // Determine correct value: prefer mapping dataset.correct as an index into inputs when possible
    const rawCorrect = qn.querySelector('.answer')?.dataset.correct;
    let correct = '0';
    if (rawCorrect != null) {
      const idx = parseInt(rawCorrect, 10);
      if (!Number.isNaN(idx) && inputs[idx]) {
        correct = inputs[idx].value || String(idx);
      } else {
        // fallback: use rawCorrect as-is
        correct = String(rawCorrect);
      }
    }

    return { text, options, correct };
  });

  let current = 0;
  let lastAction = 'quiz'; // 'quiz' or 'review'
  let inResults = false;
  let finished = false; // true after pressing Finish
  const userAnswers = new Array(questions.length).fill(null);
  document.getElementById('total').innerText = questions.length;
  // answered count element(s)
  const answeredEl = document.getElementById('answered');
  const totalAnsweredEl = document.getElementById('totalAnswered');
  if (totalAnsweredEl) totalAnsweredEl.innerText = questions.length;
  // initialize answered count display
  updateAnsweredCount();

  function updateAnsweredCount() {
    const count = userAnswers.reduce((acc, v) => acc + (v != null ? 1 : 0), 0);
    if (answeredEl) answeredEl.innerText = count;
  }

  function updateButtons() {
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const finishBtn = document.getElementById('finishBtn');

    // Disable prev when at the first question
    if (prevBtn) prevBtn.disabled = current === 0;

    if (questions.length === 0) {
      if (prevBtn) prevBtn.style.display = 'none';
      if (nextBtn) nextBtn.style.display = 'none';
      if (finishBtn) finishBtn.style.display = 'none';
      return;
    }

    const reviewMode = lastAction === 'review';
    const readOnly = finished || inResults || reviewMode;

    // In read-only/review mode show Prev and Next for navigation (hide Finish)
    if (readOnly) {
      if (prevBtn) prevBtn.style.display = 'inline-block';
      if (nextBtn) nextBtn.style.display = current < questions.length - 1 ? 'inline-block' : 'none';
      if (finishBtn) finishBtn.style.display = 'none';
      return;
    }

    // Normal interactive mode
    if (current === questions.length - 1) {
      if (nextBtn) nextBtn.style.display = 'none';
      if (finishBtn) finishBtn.style.display = 'inline-block';
    } else {
      if (nextBtn) nextBtn.style.display = 'inline-block';
      if (finishBtn) finishBtn.style.display = 'none';
    }
  }

  function updateProgress() {
    const bar = document.getElementById('progressBar');
    if (questions.length === 0) {
      bar.style.width = '0%';
      return;
    }
    const pct = Math.round(((current + 1) / questions.length) * 100);
    bar.style.width = pct + '%';
  }

  function renderQuestion() {
    const area = document.getElementById('quizArea');
    if (questions.length === 0) {
      area.innerHTML = '<div>No questions found.</div>';
      updateButtons();
      updateProgress();
      return;
    }

    const q = questions[current];

    // Build options HTML with badges when in review/finished mode
    const userSel = userAnswers[current];
    const optsHtml = q.options.map((opt, i) => {
      const val = String(opt.value);
      let badge = '';
      // show badges when in review or after finishing
      if (lastAction === 'review' || finished) {
        if (val === String(q.correct)) {
          badge = `<span class="opt-badge correct-badge">Correct</span>`;
        } else if (String(userSel) === val && val !== String(q.correct)) {
          badge = `<span class="opt-badge wrong-badge">Your answer</span>`;
        }
      }
      return `
        <label class="option">
          <input type="radio" name="q${current}" value="${opt.value}">
          <span class="letter">${letters[i] || ''}.</span> ${escapeHTML(opt.text)} ${badge}
        </label>`;
    }).join('');

    area.innerHTML = `
      <div class="question-card">
        <div class="q-text">${q.text}</div>
        <div class="options">
          ${optsHtml}
        </div>
      </div>
    `;

    // wire up label clicks to add selected class
    area.querySelectorAll('.option').forEach(label => {
      const input = label.querySelector('input[type=radio]');
      // reflect initial checked state
      if (input.checked) label.classList.add('selected');
      label.addEventListener('click', () => {
        // if we're in review mode, ignore interactions so answers can't be changed
        if (lastAction === 'review') return;
        // clear others
        area.querySelectorAll('.option').forEach(l => l.classList.remove('selected'));
        label.classList.add('selected');
        input.checked = true;
        // store the answer immediately and update answered count
        userAnswers[current] = input.value;
        updateAnsweredCount();
      });
    });

    // If we're reviewing, mark correct/incorrect and disable inputs
      const readOnly = (lastAction === 'review') || finished;
      if (readOnly) {
      area.querySelectorAll('.option').forEach(label => {
        const input = label.querySelector('input[type=radio]');
        const val = String(input.value);
        label.classList.remove('selected','correct','incorrect');
        if (val === String(questions[current].correct)) {
          label.classList.add('correct');
        }
        if (String(userAnswers[current]) === val && val !== String(questions[current].correct)) {
          label.classList.add('incorrect');
        }
          // make options visually read-only and disable interaction
          label.classList.add('readonly');
          input.disabled = true;
          input.tabIndex = -1;
      });
    } else {
      // ensure inputs enabled during normal quiz
      area.querySelectorAll('input[type=radio]').forEach(i => {
        i.disabled = false;
        i.tabIndex = 0;
      });
      // remove readonly class if any
      area.querySelectorAll('.option.readonly').forEach(l => l.classList.remove('readonly'));
    }


    // Restore previous selection safely and add visual selected class
    if (userAnswers[current] != null) {
      const sel = area.querySelector(`input[name="q${current}"][value="${userAnswers[current]}"]`);
      if (sel) {
        sel.checked = true;
        const parentLabel = sel.closest('.option');
        if (parentLabel) parentLabel.classList.add('selected');
      }
    }

    updateButtons();
    updateProgress();
  }

  function showResultPage() {
    inResults = true;
    let correctCount = 0;
    questions.forEach((q, i) => {
      if (String(userAnswers[i]) === String(q.correct)) correctCount++;
    });
    const percent = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
    document.getElementById('score').innerText = correctCount;

    // Build per-question result list
    const items = questions.map((q, i) => {
      const userVal = userAnswers[i];
      const userOpt = q.options.find(o => String(o.value) === String(userVal));
      const userText = userOpt ? escapeHTML(userOpt.text) : '<em>No answer</em>';
      const correctOpt = q.options.find(o => String(o.value) === String(q.correct));
      const correctText = correctOpt ? escapeHTML(correctOpt.text) : escapeHTML(String(q.correct));
      const pass = String(userVal) === String(q.correct);
      const cls = pass ? 'result-pass' : 'result-fail';
      return `
        <li class="result-item ${cls}">
          <div class="q-text">${q.text}</div>
          <div class="result-meta">
            <span class="label">Your answer:</span> ${userText}
            <span class="label" style="margin-left:12px">Correct:</span> ${correctText}
            <span class="review-link" data-index="${i}">Review</span>
          </div>
        </li>`;
    }).join('');

    document.getElementById('quizArea').innerHTML = `
      <h2>Your Result</h2>
      <div style="font-size:22px;margin-bottom:10px;">
        <strong>${correctCount}</strong> correct out of <strong>${questions.length}</strong>
      </div>
      <div style="font-size:26px;margin-bottom:20px;">
        Score: <strong>${percent}%</strong>
      </div>
      <ul class="result-list">${items}</ul>
      <div style="margin-top:12px;">
        <button id="retakeBtn" class="btn">Retake Quiz</button>
      </div>
    `;

    // Attach review handlers
    document.querySelectorAll('.review-link').forEach(el => {
      el.addEventListener('click', () => {
        const idx = parseInt(el.dataset.index, 10);
        if (!Number.isNaN(idx)) {
          // leave results mode and open question in review state
          inResults = false;
          current = idx;
          lastAction = 'review';
          renderQuestion();
        }
      });
    });

    document.getElementById('retakeBtn').onclick = () => {
      userAnswers.fill(null);
      current = 0;
      lastAction = 'quiz';
      inResults = false;
      finished = false;
      document.getElementById('score').innerText = '0';
      updateAnsweredCount();
      renderQuestion();
    };
    // Let updateButtons handle button visibility when showing results
    updateButtons();
  }

  // Button handlers (scoped to quiz area when selecting answers)
  document.getElementById('nextBtn').onclick = () => {
    // If finished, in results, or in review mode, let Next simply move forward in review (no answer changes)
    if (finished || inResults || lastAction === 'review') {
      current = Math.min(questions.length - 1, current + 1);
      inResults = false;
      lastAction = 'review';
      renderQuestion();
      return;
    }

    lastAction = 'quiz';
    const area = document.getElementById('quizArea');
    const selected = area.querySelector('input[type=radio]:checked');
    if (!selected) return alert('Please select an answer.');
    userAnswers[current] = selected.value;
    updateAnsweredCount();
    current = Math.min(questions.length - 1, current + 1);
    renderQuestion();
  };

  document.getElementById('prevBtn').onclick = () => {
    const prevBtn = document.getElementById('prevBtn');
    // If we're viewing results or the quiz was finished, use Previous to open the previous question in review mode
    if (inResults || finished) {
      lastAction = 'review';
      // move to previous question (or stay at 0)
      current = Math.max(0, current - 1);
      inResults = false;
      // ensure the prev button isn't left disabled from results state
      if (prevBtn) prevBtn.disabled = false;
      renderQuestion();
      return;
    }

    lastAction = 'quiz';
    current = Math.max(0, current - 1);
    renderQuestion();
  };

  document.getElementById('finishBtn').onclick = () => {
    // Finalize the quiz: save answer for current, mark finished and show results
    lastAction = 'quiz';
    const area = document.getElementById('quizArea');
    const selected = area.querySelector('input[type=radio]:checked');
    if (!selected) return alert('Please select an answer.');
    userAnswers[current] = selected.value;
    updateAnsweredCount();
    finished = true;
    showResultPage();
  };

  document.getElementById('restart').onclick = () => {
    // Fully reset quiz state and return to interactive quiz mode
    userAnswers.fill(null);
    current = 0;
    lastAction = 'quiz';
    inResults = false;
    finished = false;
    document.getElementById('score').innerText = '0';
    updateAnsweredCount();
    renderQuestion();
  };

  // First render
  renderQuestion();
})();
