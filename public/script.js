(function () {
  const form = document.getElementById('chat-form');
  const input = document.getElementById('user-input');
  const chatBox = document.getElementById('chat-box');

  // Maintains the conversation sent to the backend
  const conversation = [];

  function createMessageElement(role, text, placeholderId) {
    const el = document.createElement('div');
    el.className = 'message ' + (role === 'user' ? 'user' : 'bot');
    if (placeholderId) el.dataset.placeholderId = placeholderId;

    const p = document.createElement('p');
    if (role !== 'user' && text === '__LOADING__') {
      const loader = document.createElement('span');
      loader.className = 'loader';
      p.appendChild(loader);
      const span = document.createElement('span');
      span.style.marginLeft = '10px';
      span.textContent = 'Thinking';
      p.appendChild(span);
    } else if (role !== 'user') {
      p.innerHTML = formatModelText(text);
    } else {
      p.textContent = text;
    }

    el.appendChild(p);
    return el;
  }

  function appendMessage(role, text, placeholderId) {
    const el = createMessageElement(role, text, placeholderId);
    chatBox.appendChild(el);
    chatBox.scrollTop = chatBox.scrollHeight;
    return el;
  }

  // Simple sanitizer and lightweight markdown-like formatting
  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function formatModelText(raw) {
    if (!raw) return '';
    // Escape HTML
    let s = escapeHtml(raw);

    // Convert bold **text**
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    // Convert italic *text* (not already bold)
    s = s.replace(/\*(?!\*)([^*]+?)\*/g, '<em>$1</em>');

    // Handle ordered lists: lines starting with '1. ', '2. '
    const lines = s.split(/\r?\n/);
    const out = [];
    let inOl = false;
    let inUl = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      const mOl = line.match(/^\d+\.\s+(.*)$/);
      const mUl = line.match(/^[-*]\s+(.*)$/);
      if (mOl) {
        if (!inOl) { out.push('<ol>'); inOl = true; }
        out.push('<li>' + mOl[1] + '</li>');
      } else if (mUl) {
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push('<li>' + mUl[1] + '</li>');
      } else {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (line === '') out.push('<br>'); else out.push('<span>' + line + '</span>');
      }
    }
    if (inOl) out.push('</ol>');
    if (inUl) out.push('</ul>');

    // Join and replace double <br> sequences
    return out.join('\n').replace(/<br>\n<br>/g, '<br>');
  }

  async function postConversation(signal) {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversation }),
      signal,
    });
    if (!res.ok) throw new Error('Server responded with status ' + res.status);
    return res.json();
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    // Update UI for user message
    input.value = '';
    input.disabled = true;
    appendMessage('user', text);
    conversation.push({ role: 'user', text });

    // Add a temporary loading placeholder (renders spinner)
    const placeholderId = 'ph-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    const placeholderEl = appendMessage('model', '__LOADING__', placeholderId);

    // Use AbortController to enforce a timeout
    const controller = new AbortController();
    const timeoutMs = 30000;
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const data = await postConversation(controller.signal);
      clearTimeout(timeout);

      const result = data && typeof data.result === 'string' ? data.result : null;
      if (!result) {
        placeholderEl.querySelector('p').textContent = 'Sorry, no response received.';
        return;
      }

      // Replace placeholder with the real model response
      const modelEl = createMessageElement('model', result);
      chatBox.replaceChild(modelEl, placeholderEl);
      conversation.push({ role: 'model', text: result });
      chatBox.scrollTop = chatBox.scrollHeight;
    } catch (err) {
      clearTimeout(timeout);
      console.error('Chat error:', err);
      const msg = err.name === 'AbortError' ? 'Request timed out.' : 'Failed to get response from server.';
      placeholderEl.querySelector('p').textContent = msg;
    } finally {
      clearTimeout(timeout);
      input.disabled = false;
      input.focus();
    }
  });

  // Optional: allow focusing input on load
  input.focus();
  // Theme toggle
  const themeToggle = document.getElementById('theme-toggle');
  function updateToggleIcon() {
    themeToggle.textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
  }
  themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    updateToggleIcon();
  });
  // initialize from prefers-color-scheme if available
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.body.classList.add('dark');
  }
  updateToggleIcon();
})();
