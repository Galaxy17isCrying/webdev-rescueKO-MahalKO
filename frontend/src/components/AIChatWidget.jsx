import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, RefreshCw, Send, Sparkles, X } from "lucide-react";
import api from "../services/api";
import { useLanguage } from "../i18n/LanguageContext";

export default function AIChatWidget() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const suggestedQuestions = [
    { label: t("Prepare for a typhoon"), prompt: t("How can I prepare for a typhoon?") },
    { label: t("Find an evacuation center"), prompt: t("Where can I find an evacuation center?") },
    { label: t("Get emergency help"), prompt: t("How do I get emergency assistance?") },
  ];

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [loading, messages, open]);

  async function requestReply(text, retryIndex = null) {
    if (retryIndex !== null) {
      setMessages((current) => current.filter((_, index) => index !== retryIndex));
    }
    setLoading(true);
    try {
      const response = await api.post("/ai-chat", { message: text });
      setMessages((current) => [...current, { role: "assistant", text: response.data.reply }]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: error.response?.data?.message || "ResQ AI is unavailable right now.",
          isError: true,
          retryText: text,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function askQuestion(text) {
    if (!text || loading) return;

    setMessages((current) => [...current, { role: "user", text }]);
    await requestReply(text);
  }

  async function sendMessage(event) {
    event.preventDefault();
    const text = message.trim();
    if (!text || loading) return;

    setMessage("");
    await askQuestion(text);
  }

  return (
    <div className="ai-chat-widget">
      {open && (
        <section className="ai-chat-panel" aria-label={t("ResQ AI chat")}>
          <div className="ai-chat-panel-header">
            <span className="ai-chat-avatar">
              <img src="/resq-ai-mascot.png" alt="" />
            </span>
            <span className="ai-chat-heading">
              <b>ResQ AI</b>
              <small>{t("Community safety assistant")}</small>
            </span>
            <button
              type="button"
              className="ai-chat-close"
              onClick={() => setOpen(false)}
              aria-label={t("Close chat")}
            >
              <X size={18} />
            </button>
          </div>
          <div
            className={`ai-chat-messages${messages.length ? " has-messages" : ""}`}
            aria-live="polite"
          >
            {messages.length === 0 ? (
              <div className="ai-chat-empty">
                <div className="ai-chat-welcome-mascot">
                  <img src="/resq-ai-mascot.png" alt="" />
                </div>
                <span className="ai-chat-eyebrow">
                  <Sparkles size={13} />
                  {t("HERE TO HELP YOU STAY SAFE")}
                </span>
                <b>{t("Hi, I'm ResQ AI")}</b>
                <span className="ai-chat-welcome-copy">
                  {t("Ask about safety, healthcare, evacuation, or using ResQ Ko.")}
                </span>
                <div className="ai-chat-suggestions" aria-label={t("Suggested questions")}>
                  {suggestedQuestions.map(({ label, prompt }) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => askQuestion(prompt)}
                      disabled={loading}
                    >
                      {label}
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((item, index) => (
                <div className={`ai-chat-message-row ${item.role}`} key={index}>
                  {item.role === "assistant" && (
                    <img className="ai-chat-message-avatar" src="/resq-ai-mascot.png" alt="" />
                  )}
                  <div className={`ai-chat-message ${item.role}${item.isError ? " error" : ""}`}>
                    {item.text}
                    {item.retryText && (
                      <button
                        type="button"
                        className="ai-chat-retry"
                        onClick={() => requestReply(item.retryText, index)}
                        disabled={loading}
                      >
                        <RefreshCw size={14} />
                        {t("Try again")}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
            {loading && (
              <div className="ai-chat-message-row assistant">
                <img className="ai-chat-message-avatar" src="/resq-ai-mascot.png" alt="" />
                <div
                  className="ai-chat-message assistant ai-chat-typing"
                  role="status"
                  aria-label={t("Thinking…")}
                >
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          <form className="ai-chat-form" onSubmit={sendMessage}>
            <input
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={t("Ask ResQ AI…")}
              maxLength={2000}
              aria-label={t("Message ResQ AI")}
            />
            <button
              type="submit"
              disabled={!message.trim() || loading}
              aria-label={t("Send message")}
            >
              <Send size={17} />
            </button>
          </form>
          <small className="ai-chat-disclaimer">
            {t(
              "Not a substitute for professional care. Call 911 for life-threatening emergencies.",
            )}
          </small>
        </section>
      )}
      <button
        type="button"
        className="ai-chat-launcher"
        onClick={() => setOpen((current) => !current)}
        aria-label={open ? t("Close ResQ AI chat") : t("Open ResQ AI chat")}
        aria-expanded={open}
        title={t("ResQ AI")}
      >
        {open ? <X size={22} /> : <img src="/resq-ai-mascot.png" alt="" />}
      </button>
    </div>
  );
}
