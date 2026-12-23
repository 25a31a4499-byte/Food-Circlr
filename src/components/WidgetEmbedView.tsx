import { useState } from 'react';
import { Copy, Check, Globe, Send } from 'lucide-react';
import type { UserProfile } from '../lib/types.ts';

export function WidgetEmbedView({
  user,
  onToast,
}: {
  user: UserProfile | null;
  onToast: (title: string, message?: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const hotelId = user?.hotelPublicId || 'godavari-palace-rjy';
  const domain = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.in';
  const snippet = `<script src="${domain}/widget.js"\n  data-hotel-id="${hotelId}"\n  defer></script>`;

  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [messages, setMessages] = useState<Array<{ role: 'bot' | 'user'; text: string }>>([
    {
      role: 'bot',
      text: 'Welcome to Food Circle! Do you have surplus food available for donation today?',
    },
  ]);
  const [sessionKey, setSessionKey] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [readyDraft, setReadyDraft] = useState<{ foodName?: string; quantity?: number; unit?: string; pickupAddress?: string } | null>(null);

  const handleCopy = () => {
    navigator.clipboard?.writeText(snippet);
    setCopied(true);
    onToast('Snippet Copied', 'Paste before </body> on your hotel website.', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const sendWidgetTurn = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setSending(true);
    try {
      const res = await fetch('/api/widget/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hotelId, sessionKey, message: text }),
      });
      const data = await res.json();
      if (data.sessionKey) setSessionKey(data.sessionKey);
      if (data.error) {
        setMessages((prev) => [...prev, { role: 'bot', text: data.error }]);
      } else {
        setMessages((prev) => [...prev, { role: 'bot', text: data.reply }]);
        if (data.readyToConfirm && data.draft) {
          setReadyDraft(data.draft);
        }
      }
    } catch {
      setMessages((prev) => [...prev, { role: 'bot', text: 'Unable to reach widget endpoint.' }]);
    } finally {
      setSending(false);
    }
  };

  const confirmWidget = async () => {
    if (!sessionKey) return;
    const res = await fetch('/api/widget/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hotelId, sessionKey }),
    });
    const data = await res.json();
    if (data.error) {
      onToast('Widget Error', data.error, 'error');
      return;
    }
    setReadyDraft(null);
    setMessages((prev) => [
      ...prev,
      {
        role: 'bot',
        text: `Submitted! Donation ID: ${data.donation.donationCode}. Nearby verified NGOs are being matched.`,
      },
    ]);
    onToast('Widget Donation Submitted', data.donation.donationCode, 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#123D2C]">Embeddable Hotel Website Chatbot Widget</h2>
        <p className="text-sm text-[#55635A] mt-1">
          Add a simple donation chat button to your hotel website so your kitchen team can share extra food quickly.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#E2E8E3] rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#123D2C]">Installation Snippet</h3>
            <p className="text-xs text-[#55635A] leading-relaxed">
              The server validates your unique <code className="font-mono text-[#123D2C]">data-hotel-id</code> and request origin on every call. All Gemini AI reasoning stays securely server-side.
            </p>
            <div className="relative">
              <pre className="bg-[#123D2C] text-[#DDF4E7] rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                {snippet}
              </pre>
              <button
                type="button"
                onClick={handleCopy}
                className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-white rounded-lg"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <dl className="pt-3 border-t border-[#E2E8E3] space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#55635A]">Hotel Public Widget ID</dt>
                <dd className="font-mono font-semibold text-[#123D2C]">{hotelId}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#55635A]">Widget Script Endpoint</dt>
                <dd className="font-mono text-[#16865B]">/widget.js</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#55635A]">Isolation Mode</dt>
                <dd className="font-medium text-[#123D2C]">Shadow DOM (zero CSS leaks)</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Live Simulated External Hotel Website Preview */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8E3] rounded-2xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[#F1F5F2] border-b border-[#E2E8E3] flex items-center gap-2 text-xs text-[#55635A]">
            <Globe className="w-3.5 h-3.5" />
            <span className="font-mono">https://hotelgodavaripalace.in/banquets (External Host Preview)</span>
          </div>
          <div className="relative bg-[#FAFCFA] p-6 min-h-[460px] flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-[#16865B]">Hotel Godavari Palace · Staff Portal</p>
              <h4 className="text-xl font-bold text-[#123D2C] mt-1">Banquet Operations Dashboard</h4>
              <p className="text-sm text-[#55635A] mt-2 max-w-md leading-relaxed">
                This frame simulates an external hotel website embedding <code className="font-mono text-xs">/widget.js</code>. Test the real backend widget conversation right here.
              </p>
            </div>

            {previewOpen && (
              <div className="ml-auto w-full max-w-[360px] bg-white border border-[#E2E8E3] rounded-2xl shadow-[0_18px_40px_rgba(18,61,44,0.16)] overflow-hidden mt-6">
                <div className="px-4 py-3 bg-[#123D2C] text-white flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">Hotel Godavari Palace</p>
                    <p className="text-[11px] text-[#DDF4E7]">Food Circle Donation Coordinator</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(false)}
                    className="text-[#DDF4E7] hover:text-white text-sm"
                  >
                    Hide
                  </button>
                </div>
                <div className="h-[240px] overflow-y-auto p-3.5 bg-[#F8FAF7] space-y-2.5">
                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={`text-xs leading-relaxed px-3 py-2 rounded-xl max-w-[85%] ${
                        m.role === 'user'
                          ? 'bg-[#123D2C] text-white ml-auto'
                          : 'bg-white border border-[#E2E8E3] text-[#202923]'
                      }`}
                    >
                      {m.text}
                    </div>
                  ))}
                  {readyDraft && (
                    <div className="bg-[#EEF9F2] border border-[#16865B]/30 rounded-xl p-3 text-xs text-[#123D2C]">
                      <p className="font-semibold">Ready to Submit</p>
                      <p className="mt-1">
                        {readyDraft.quantity} {readyDraft.unit || 'meals'} · {readyDraft.foodName}
                      </p>
                      <button
                        type="button"
                        onClick={confirmWidget}
                        className="mt-2 w-full py-1.5 bg-[#16865B] text-white font-semibold rounded-lg"
                      >
                        Confirm & Submit Donation
                      </button>
                    </div>
                  )}
                </div>
                <form onSubmit={sendWidgetTurn} className="p-2.5 border-t border-[#E2E8E3] flex gap-2 bg-white">
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Type surplus meal details..."
                    className="flex-1 text-xs px-3 py-2 border border-[#DCE6DF] rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="px-3 py-2 bg-[#123D2C] text-white rounded-lg"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}

            {!previewOpen && (
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="self-end px-4 py-2.5 bg-[#123D2C] text-white text-xs font-semibold rounded-full shadow-lg"
              >
                Donate Surplus Food
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
