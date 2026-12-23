export function buildEmbeddableWidgetScript(baseUrl: string): string {
  const safeBase = JSON.stringify(baseUrl.replace(/\/$/, ''));
  return `(function () {
  var API_BASE = ${safeBase};
  var currentScript = document.currentScript || (function () {
    var scripts = document.getElementsByTagName('script');
    return scripts[scripts.length - 1];
  })();
  var hotelId = currentScript ? currentScript.getAttribute('data-hotel-id') : '';
  if (!hotelId) {
    console.warn('[Food Circle Widget] Missing data-hotel-id attribute.');
    return;
  }

  var host = document.createElement('div');
  host.id = 'food-circle-widget-host';
  document.body.appendChild(host);
  var shadow = host.attachShadow({ mode: 'open' });

  var style = document.createElement('style');
  style.textContent = [
    ':host { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; z-index: 2147483000; position: fixed; right: 20px; bottom: 20px; }',
    '.fc-btn { background: #123D2C; color: #fff; border: none; border-radius: 999px; padding: 12px 18px; font-size: 14px; font-weight: 600; cursor: pointer; box-shadow: 0 10px 28px rgba(18,61,44,0.28); display: flex; align-items: center; gap: 8px; }',
    '.fc-btn:hover { background: #16865B; }',
    '.fc-panel { width: 356px; max-width: calc(100vw - 32px); height: 500px; max-height: calc(100vh - 96px); background: #fff; border: 1px solid #E2E8E3; border-radius: 16px; box-shadow: 0 20px 50px rgba(18,61,44,0.2); display: none; flex-direction: column; overflow: hidden; margin-bottom: 12px; }',
    '.fc-panel.open { display: flex; }',
    '.fc-header { background: #123D2C; color: #fff; padding: 14px 16px; display: flex; justify-content: space-between; align-items: center; }',
    '.fc-title { font-size: 14px; font-weight: 700; margin: 0; }',
    '.fc-sub { font-size: 11px; color: #DDF4E7; margin: 2px 0 0; }',
    '.fc-close { background: transparent; color: #DDF4E7; border: none; font-size: 18px; cursor: pointer; padding: 2px 6px; }',
    '.fc-msgs { flex: 1; padding: 14px; overflow-y: auto; background: #F8FAF7; display: flex; flex-direction: column; gap: 10px; }',
    '.fc-msg { padding: 10px 12px; border-radius: 12px; font-size: 13px; line-height: 1.45; max-width: 86%; white-space: pre-wrap; }',
    '.fc-msg.bot { background: #fff; color: #202923; border: 1px solid #E2E8E3; align-self: flex-start; }',
    '.fc-msg.user { background: #123D2C; color: #fff; align-self: flex-end; }',
    '.fc-card { background: #EEF9F2; border: 1px solid #CBE7D5; border-radius: 12px; padding: 12px; font-size: 12px; color: #123D2C; }',
    '.fc-confirm { margin-top: 8px; width: 100%; background: #16865B; color: #fff; border: none; border-radius: 8px; padding: 8px 12px; font-size: 12px; font-weight: 600; cursor: pointer; }',
    '.fc-form { display: flex; gap: 8px; padding: 10px 12px; border-top: 1px solid #E2E8E3; background: #fff; }',
    '.fc-input { flex: 1; border: 1px solid #D1DBD4; border-radius: 8px; padding: 8px 10px; font-size: 13px; outline: none; }',
    '.fc-input:focus { border-color: #16865B; }',
    '.fc-send { background: #123D2C; color: #fff; border: none; border-radius: 8px; padding: 0 14px; font-size: 13px; font-weight: 600; cursor: pointer; }'
  ].join('\\n');
  shadow.appendChild(style);

  var panel = document.createElement('div');
  panel.className = 'fc-panel';

  var header = document.createElement('div');
  header.className = 'fc-header';
  var hInfo = document.createElement('div');
  var hTitle = document.createElement('p');
  hTitle.className = 'fc-title';
  hTitle.textContent = 'Food Circle';
  var hSub = document.createElement('p');
  hSub.className = 'fc-sub';
  hSub.textContent = 'Surplus Donation Coordinator';
  hInfo.appendChild(hTitle);
  hInfo.appendChild(hSub);
  var closeBtn = document.createElement('button');
  closeBtn.className = 'fc-close';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Close');
  header.appendChild(hInfo);
  header.appendChild(closeBtn);
  panel.appendChild(header);

  var msgs = document.createElement('div');
  msgs.className = 'fc-msgs';
  panel.appendChild(msgs);

  var form = document.createElement('form');
  form.className = 'fc-form';
  var input = document.createElement('input');
  input.className = 'fc-input';
  input.placeholder = 'Share surplus meal details...';
  var sendBtn = document.createElement('button');
  sendBtn.className = 'fc-send';
  sendBtn.type = 'submit';
  sendBtn.textContent = 'Send';
  form.appendChild(input);
  form.appendChild(sendBtn);
  panel.appendChild(form);

  var toggleBtn = document.createElement('button');
  toggleBtn.className = 'fc-btn';
  toggleBtn.textContent = 'Donate Surplus Food';

  shadow.appendChild(panel);
  shadow.appendChild(toggleBtn);

  var sessionKey = null;
  var initialized = false;

  function addMessage(text, role) {
    var div = document.createElement('div');
    div.className = 'fc-msg ' + role;
    div.textContent = text;
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
  }

  function addConfirmCard(draft) {
    var card = document.createElement('div');
    card.className = 'fc-card';
    var title = document.createElement('div');
    title.style.fontWeight = '700';
    title.textContent = 'Ready to Submit Donation';
    var details = document.createElement('div');
    details.style.marginTop = '4px';
    details.textContent = (draft.quantity || '') + ' ' + (draft.unit || 'meals') + ' · ' + (draft.foodName || 'Surplus Food') + ' · ' + (draft.pickupAddress || '');
    var btn = document.createElement('button');
    btn.className = 'fc-confirm';
    btn.type = 'button';
    btn.textContent = 'Confirm & Submit Donation';
    btn.addEventListener('click', function () {
      btn.disabled = true;
      btn.textContent = 'Submitting...';
      fetch(API_BASE + '/api/widget/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hotelId: hotelId, sessionKey: sessionKey })
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.error) {
            addMessage('Could not submit: ' + data.error, 'bot');
            btn.disabled = false;
            btn.textContent = 'Confirm & Submit Donation';
            return;
          }
          card.remove();
          addMessage('Submitted! Donation ID: ' + data.donation.donationCode + '. Nearby verified NGOs are now being matched. Human FSSAI inspection is required before pickup.', 'bot');
        })
        .catch(function () {
          addMessage('Network error submitting donation. Please try again.', 'bot');
          btn.disabled = false;
          btn.textContent = 'Confirm & Submit Donation';
        });
    });
    card.appendChild(title);
    card.appendChild(details);
    card.appendChild(btn);
    msgs.appendChild(card);
    msgs.scrollTop = msgs.scrollHeight;
  }

  function initWidget() {
    if (initialized) return;
    initialized = true;
    fetch(API_BASE + '/api/widget/config?hotelId=' + encodeURIComponent(hotelId))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.hotelName) hTitle.textContent = data.hotelName;
        addMessage('Welcome to Food Circle! Do you have surplus food available for donation today?', 'bot');
      })
      .catch(function () {
        addMessage('Welcome to Food Circle! Unable to verify hotel widget ID right now.', 'bot');
      });
  }

  toggleBtn.addEventListener('click', function () {
    panel.classList.toggle('open');
    if (panel.classList.contains('open')) initWidget();
  });
  closeBtn.addEventListener('click', function () {
    panel.classList.remove('open');
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    addMessage(text, 'user');
    sendBtn.disabled = true;
    fetch(API_BASE + '/api/widget/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hotelId: hotelId, sessionKey: sessionKey, message: text })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        sendBtn.disabled = false;
        if (data.sessionKey) sessionKey = data.sessionKey;
        if (data.error) {
          addMessage(data.error, 'bot');
          return;
        }
        addMessage(data.reply, 'bot');
        if (data.readyToConfirm && data.draft) {
          addConfirmCard(data.draft);
        }
      })
      .catch(function () {
        sendBtn.disabled = false;
        addMessage('Unable to reach Food Circle server. Please try again.', 'bot');
      });
  });
})();`;
}
