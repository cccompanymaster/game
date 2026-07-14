(() => {
  'use strict';

  /* ---------- Element references ---------- */
  const canvas = document.getElementById('wheelCanvas');
  const ctx = canvas.getContext('2d');
  const confettiCanvas = document.getElementById('confettiCanvas');
  const confettiCtx = confettiCanvas.getContext('2d');
  const namesInput = document.getElementById('namesInput');
  const participantList = document.getElementById('participantList');
  const participantCount = document.getElementById('participantCount');
  const participantCountTop = document.getElementById('participantCountTop');
  const imageInput = document.getElementById('imageInput');
  const dropZone = document.getElementById('dropZone');
  const resultCard = document.getElementById('resultCard');
  const toast = document.getElementById('toast');
  const spinButton = document.getElementById('spinButton');
  const sessionLabel = document.getElementById('sessionLabel');

  /* ---------- State ---------- */
  const palette = {
    classic: ['#f6b6a5', '#9ca9ff', '#d5ff58', '#f7da78', '#bba5e9', '#76d7c4', '#f19bc3', '#a4d7ed'],
    neon: ['#edff63', '#ff769e', '#7f8cff', '#ffbd68', '#6ee7dc', '#ca8bff', '#f6f7fb'],
    mono: ['#f2f3f6', '#bfc3cc', '#888d9b', '#666b79', '#d5d8e0', '#9da2b2'],
  };
  let style = 'classic';
  let rotation = 0;
  let participants = [];
  let history = [];
  let spinning = false;
  let winnerOrder = 'first';
  let toastTimer;
  let audioCtx = null;

  /* ---------- Helpers ---------- */
  const initials = (name) => name.trim().slice(0, 2).toUpperCase();
  const safeName = (name) => name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || '새 참가자';
  const colorFor = (index) => palette[style][index % palette[style].length];

  const showToast = (message) => {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
  };

  const parseNames = (value) =>
    value
      .split(/[\n,]+/)
      .map((v) => v.trim())
      .filter(Boolean)
      .flatMap((item) => {
        const match = item.match(/^(.*?)[*xX](\d+)$/);
        const name = (match ? match[1] : item).trim() || '이름 없음';
        const count = match ? Math.min(20, Math.max(1, Number(match[2]))) : 1;
        return Array.from({ length: count }, () => ({ name, image: null, imageUrl: null }));
      });

  const loadImage = (file) =>
    new Promise((resolve, reject) => {
      const image = new Image();
      const url = URL.createObjectURL(file);
      image.onload = () => resolve({ image, url });
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('이미지를 불러올 수 없습니다.'));
      };
      image.src = url;
    });

  // Release the object URL held by a participant so we don't leak memory.
  const releaseImage = (person) => {
    if (person && person.imageUrl && person.imageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(person.imageUrl);
    }
  };

  /* ---------- Wheel drawing ---------- */
  function drawWheel() {
    const size = canvas.width;
    const center = size / 2;
    const radius = size * 0.455;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(center, center);

    if (!participants.length) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#1d202a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.18)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
      return;
    }

    const slice = (Math.PI * 2) / participants.length;
    const showFaces = document.getElementById('showImages').checked;

    participants.forEach((person, i) => {
      const start = rotation + i * slice;
      const end = start + slice;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = colorFor(i);
      ctx.fill();
      ctx.strokeStyle = 'rgba(11,12,16,.82)';
      ctx.lineWidth = 3;
      ctx.stroke();

      const mid = start + slice / 2;
      const labelR = radius * 0.68;
      const x = Math.cos(mid) * labelR;
      const y = Math.sin(mid) * labelR;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(mid + Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = style === 'mono' && i % 2 === 0 ? '#101116' : '#0c0d11';
      ctx.font = `800 ${Math.max(12, Math.min(25, 270 / participants.length))}px Manrope, sans-serif`;
      const label = person.name.length > 8 ? person.name.slice(0, 8) + '…' : person.name;
      ctx.fillText(label, 0, 0);
      ctx.restore();

      if (showFaces && person.image) {
        const imgR = radius * 0.16;
        const ix = Math.cos(mid) * radius * 0.84;
        const iy = Math.sin(mid) * radius * 0.84;
        ctx.save();
        ctx.beginPath();
        ctx.arc(ix, iy, imgR, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(person.image, ix - imgR, iy - imgR, imgR * 2, imgR * 2);
        ctx.restore();
        ctx.beginPath();
        ctx.arc(ix, iy, imgR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    });

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- Participant list ---------- */
  function renderParticipants() {
    participantList.innerHTML = '';
    participants.forEach((person, index) => {
      const row = document.createElement('div');
      row.className = 'participant-row';

      const avatar = document.createElement('div');
      avatar.className = 'participant-avatar';
      if (person.imageUrl) {
        const img = document.createElement('img');
        img.src = person.imageUrl;
        img.alt = `${person.name} 얼굴 이미지`;
        avatar.appendChild(img);
      } else {
        avatar.textContent = initials(person.name);
      }

      const input = document.createElement('input');
      input.className = 'participant-name';
      input.value = person.name;
      input.setAttribute('aria-label', `${index + 1}번 참가자 이름`);
      input.addEventListener('input', (e) => {
        person.name = e.target.value || '이름 없음';
        drawWheel();
      });

      const label = document.createElement('label');
      label.className = 'mini-file';
      label.textContent = '사진';
      const file = document.createElement('input');
      file.type = 'file';
      file.accept = 'image/*';
      file.addEventListener('change', (e) => {
        if (e.target.files[0]) assignImage(index, e.target.files[0]);
      });
      label.appendChild(file);

      const remove = document.createElement('button');
      remove.className = 'remove-person';
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `${person.name} 삭제`);
      remove.addEventListener('click', () => {
        releaseImage(participants[index]);
        participants.splice(index, 1);
        renderParticipants();
        drawWheel();
      });

      row.append(avatar, input, label, remove);
      participantList.appendChild(row);
    });

    participantCount.textContent = participants.length;
    participantCountTop.textContent = `${participants.length} PEOPLE`;
    if (!participants.length) {
      participantList.innerHTML = '<div class="empty-history">참가자를 먼저 추가해주세요.</div>';
    }
  }

  /* ---------- Image handling ---------- */
  async function assignImage(index, file) {
    if (!file.type.startsWith('image/')) return showToast('이미지 파일만 추가할 수 있습니다.');
    if (file.size > 8 * 1024 * 1024) return showToast('8MB 이하의 이미지를 사용해주세요.');
    try {
      const { image, url } = await loadImage(file);
      releaseImage(participants[index]);
      participants[index].image = image;
      participants[index].imageUrl = url;
      renderParticipants();
      drawWheel();
      showToast('얼굴 이미지가 추가되었습니다.');
    } catch (err) {
      showToast(err.message);
    }
  }

  async function addFiles(files) {
    const valid = Array.from(files).filter((file) => file.type.startsWith('image/') && file.size <= 8 * 1024 * 1024);
    for (const file of valid) {
      try {
        const { image, url } = await loadImage(file);
        participants.push({ name: safeName(file.name), image, imageUrl: url });
      } catch (err) {
        /* skip unreadable files */
      }
    }
    renderParticipants();
    drawWheel();
    if (valid.length) showToast(`${valid.length}명의 이미지 참가자가 추가되었습니다.`);
    else if (files.length) showToast('이미지 파일만 추가할 수 있습니다.');
  }

  /* ---------- Names ---------- */
  function applyNames() {
    const next = parseNames(namesInput.value);

    // Preserve already-uploaded images for names that still exist, matched by name.
    const imagePool = new Map();
    participants.forEach((p) => {
      if (p.image || p.imageUrl) {
        if (!imagePool.has(p.name)) imagePool.set(p.name, []);
        imagePool.get(p.name).push({ image: p.image, imageUrl: p.imageUrl });
      }
    });

    const reused = new Set();
    participants = next.map((p) => {
      const bucket = imagePool.get(p.name);
      if (bucket && bucket.length) {
        const carried = bucket.shift();
        reused.add(carried.imageUrl);
        return { ...p, image: carried.image, imageUrl: carried.imageUrl };
      }
      return p;
    });

    // Free object URLs that were dropped (not carried into the new list).
    imagePool.forEach((bucket) => bucket.forEach((leftover) => {
      if (!reused.has(leftover.imageUrl)) releaseImage(leftover);
    }));

    history = [];
    renderParticipants();
    renderHistory();
    drawWheel();
    showToast(`${participants.length}명의 참가자를 적용했습니다.`);
  }

  /* ---------- History ---------- */
  function renderHistory() {
    const list = document.getElementById('historyList');
    if (!history.length) {
      list.innerHTML =
        '<div class="empty-history">아직 당첨자가 없습니다.<br /><span>START SPIN을 눌러 게임을 시작하세요.</span></div>';
      return;
    }
    const display = winnerOrder === 'last' ? [...history].reverse() : history;
    list.innerHTML = '';
    display.forEach((person, index) => {
      const chip = document.createElement('div');
      chip.className = 'history-chip';
      const photo = document.createElement('b');
      if (person.imageUrl) {
        const img = document.createElement('img');
        img.src = person.imageUrl;
        img.alt = '';
        photo.appendChild(img);
      } else {
        photo.textContent = initials(person.name);
      }
      const name = document.createElement('span');
      name.textContent = person.name;
      const rank = document.createElement('i');
      rank.textContent = `#${winnerOrder === 'first' ? index + 1 : display.length - index}`;
      chip.append(photo, name, rank);
      list.appendChild(chip);
    });
  }

  /* ---------- Audio ---------- */
  function getAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playTick() {
    if (!document.getElementById('soundEnabled').checked) return;
    const audio = getAudioCtx();
    if (!audio) return;
    try {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = 430;
      gain.gain.value = 0.035;
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + 0.05);
    } catch (e) {
      /* ignore */
    }
  }

  function playFanfare() {
    if (!document.getElementById('soundEnabled').checked) return;
    const audio = getAudioCtx();
    if (!audio) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      notes.forEach((freq, i) => {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const t = audio.currentTime + i * 0.12;
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        osc.connect(gain);
        gain.connect(audio.destination);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    } catch (e) {
      /* ignore */
    }
  }

  /* ---------- Confetti ---------- */
  let confettiPieces = [];
  let confettiRunning = false;

  function resizeConfetti() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }

  function launchConfetti() {
    if (!document.getElementById('confettiEnabled').checked) return;
    resizeConfetti();
    const colors = ['#d6ff46', '#94a8ff', '#ff7b72', '#f7da78', '#76d7c4', '#f19bc3', '#ffffff'];
    const count = 160;
    for (let i = 0; i < count; i++) {
      confettiPieces.push({
        x: confettiCanvas.width / 2 + (Math.random() - 0.5) * 220,
        y: confettiCanvas.height * 0.32 + (Math.random() - 0.5) * 60,
        vx: (Math.random() - 0.5) * 11,
        vy: Math.random() * -13 - 4,
        size: Math.random() * 8 + 4,
        color: colors[(Math.random() * colors.length) | 0],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        life: 0,
        ttl: 140 + Math.random() * 60,
      });
    }
    if (!confettiRunning) {
      confettiRunning = true;
      requestAnimationFrame(confettiFrame);
    }
  }

  function confettiFrame() {
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    const gravity = 0.32;
    confettiPieces = confettiPieces.filter((p) => p.life < p.ttl);
    confettiPieces.forEach((p) => {
      p.life++;
      p.vy += gravity;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      const alpha = Math.max(0, 1 - p.life / p.ttl);
      confettiCtx.save();
      confettiCtx.globalAlpha = alpha;
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rot);
      confettiCtx.fillStyle = p.color;
      confettiCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      confettiCtx.restore();
    });
    if (confettiPieces.length) {
      requestAnimationFrame(confettiFrame);
    } else {
      confettiRunning = false;
      confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }

  /* ---------- Spin ---------- */
  function spin() {
    if (spinning || participants.length < 2) {
      return showToast(participants.length < 2 ? '두 명 이상의 참가자가 필요합니다.' : '룰렛이 돌아가는 중입니다.');
    }
    getAudioCtx(); // unlock audio on user gesture
    spinning = true;
    resultCard.hidden = true;
    spinButton.disabled = true;
    sessionLabel.textContent = 'SPINNING…';

    const winnerIndex = Math.floor(Math.random() * participants.length);
    const slice = (Math.PI * 2) / participants.length;
    const desired = -Math.PI / 2 - (winnerIndex + 0.5) * slice;
    const delta = (((desired - rotation) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const start = rotation;
    const target = rotation + Math.PI * 2 * (5 + Math.floor(Math.random() * 3)) + delta;
    const duration = 4500;
    const startTime = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 4);

    const frame = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      rotation = start + (target - start) * ease(progress);
      drawWheel();
      if (progress < 1) {
        if (Math.floor(progress * 32) !== Math.floor((progress - 0.01) * 32)) playTick();
        requestAnimationFrame(frame);
      } else {
        rotation = target;
        spinning = false;
        spinButton.disabled = false;
        sessionLabel.textContent = 'WINNER SELECTED';
        const winner = participants[winnerIndex];
        history.push({ name: winner.name, imageUrl: winner.imageUrl });
        showWinner(winner);
        playFanfare();
        launchConfetti();
        if (document.getElementById('removeWinner').checked) {
          participants.splice(winnerIndex, 1);
        }
        renderParticipants();
        renderHistory();
        drawWheel();
      }
    };
    requestAnimationFrame(frame);
  }

  function showWinner(person) {
    const photo = document.getElementById('winnerPhoto');
    photo.innerHTML = '';
    if (person.imageUrl) {
      const img = document.createElement('img');
      img.src = person.imageUrl;
      img.alt = `${person.name} 얼굴 이미지`;
      photo.appendChild(img);
    } else {
      photo.textContent = initials(person.name);
    }
    document.getElementById('winnerName').textContent = person.name;
    document.getElementById('winnerMessage').textContent = '오늘의 행운 주인공입니다.';
    resultCard.hidden = false;
  }

  /* ---------- Misc actions ---------- */
  function shuffle() {
    for (let i = participants.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [participants[i], participants[j]] = [participants[j], participants[i]];
    }
    renderParticipants();
    drawWheel();
    showToast('참가자 순서를 섞었습니다.');
  }

  function resetGame() {
    participants.forEach(releaseImage);
    participants = [];
    history = [];
    namesInput.value = '';
    resultCard.hidden = true;
    renderParticipants();
    renderHistory();
    drawWheel();
    sessionLabel.textContent = 'READY TO SPIN';
    showToast('새 게임을 시작합니다.');
  }

  /* ---------- Event wiring ---------- */
  document.getElementById('applyNamesButton').addEventListener('click', applyNames);
  document.getElementById('shuffleButton').addEventListener('click', shuffle);
  spinButton.addEventListener('click', spin);
  document.getElementById('clearHistory').addEventListener('click', () => {
    history = [];
    renderHistory();
    showToast('당첨 기록을 지웠습니다.');
  });
  document.getElementById('closeResult').addEventListener('click', () => (resultCard.hidden = true));
  document.getElementById('respinButton').addEventListener('click', () => {
    resultCard.hidden = true;
    spin();
  });
  document.getElementById('resetButton').addEventListener('click', resetGame);
  document.getElementById('browseButton').addEventListener('click', () => imageInput.click());
  imageInput.addEventListener('change', (e) => {
    addFiles(e.target.files);
    e.target.value = '';
  });

  ['dragenter', 'dragover'].forEach((type) =>
    dropZone.addEventListener(type, (e) => {
      e.preventDefault();
      dropZone.classList.add('dragging');
    })
  );
  ['dragleave', 'drop'].forEach((type) =>
    dropZone.addEventListener(type, (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragging');
    })
  );
  dropZone.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));

  document.getElementById('showImages').addEventListener('change', drawWheel);
  document.getElementById('styleSelect').addEventListener('change', (e) => {
    style = e.target.value;
    drawWheel();
  });
  document.querySelectorAll('[data-order]').forEach((btn) =>
    btn.addEventListener('click', () => {
      winnerOrder = btn.dataset.order;
      document.querySelectorAll('[data-order]').forEach((b) => b.classList.toggle('active', b === btn));
      renderHistory();
    })
  );

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !['TEXTAREA', 'INPUT', 'SELECT', 'BUTTON'].includes(document.activeElement.tagName)) {
      e.preventDefault();
      spin();
    }
  });

  window.addEventListener('resize', () => {
    if (confettiRunning) resizeConfetti();
  });

  /* ---------- Boot ---------- */
  applyNames();
})();
