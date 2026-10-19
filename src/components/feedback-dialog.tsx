"use client";

import { AlertCircle, CheckCircle2, LoaderCircle, MessageSquareText, Send, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useLocale, type Locale } from "@/i18n/locale-provider";
import { encodeFeedbackSubmission, FEEDBACK_ENDPOINT, FEEDBACK_FORM_NAME, FeedbackSubmissionSchema, type FeedbackType } from "@/lib/feedback";

type FeedbackDialogProps = {
  isOpen: boolean;
  onClose: () => void;
};

const copy = {
  en: {
    eyebrow: "ATLAS RESEARCH",
    title: "Share feedback",
    intro: "PLS tell me what would make Atlas more useful, clearer, or more reliable, and I will certainly consider about it.",
    type: "Feedback type",
    types: { suggestion: "Suggestion", "bug-report": "Bug report", other: "Other" },
    message: "Message",
    messagePlaceholder: "What happened, what you want the Atlas achieve in the future or what would you like to see improved?",
    email: "Email",
    optional: "Optional",
    emailPlaceholder: "you@example.com",
    privacy: "Only this message, your optional email, and the current page path are submitted. Your research question and map and all of your privacy are not included.",
    submit: "Send feedback",
    sending: "Sending…",
    close: "Close feedback dialog",
    messageLength: "Please enter between 10 and 2,000 characters.",
    emailInvalid: "Enter a valid email address or leave this field blank.",
    duplicate: "This feedback was already sent. Please wait before submitting it again.",
    failed: "Feedback could not be sent. Check your connection and try again, or you can play the jumping dinosaur after refresh that page haha.",
    successTitle: "Thank you.",
    successBody: "Your feedback was received and will help me to shape Atlas Research.",
    done: "Done",
  },
  zh: {
    eyebrow: "ATLAS RESEARCH",
    title: "提交反馈",
    intro: "请告诉我，怎样能让 Atlas 更实用、更清晰或更可靠",
    type: "反馈类型",
    types: { suggestion: "建议", "bug-report": "BUG报告", other: "其他" },
    message: "反馈内容",
    messagePlaceholder: "发生了什么，或您希望我来改进什么，或您希望Atlas research在未来实现什么功能？",
    email: "邮箱",
    optional: "选填",
    emailPlaceholder: "you@example.com",
    privacy: "只会提交这段反馈、选填邮箱和当前页面路径。您的隐私和进行的任何研究不会被发送",
    submit: "发送反馈",
    sending: "正在发送…",
    close: "关闭窗口",
    messageLength: "请输入 10–2000 个字符。",
    emailInvalid: "请输入有效邮箱，或将邮箱留空",
    duplicate: "这条反馈刚刚已经发送，请稍后再试",
    failed: "反馈发送失败，请检查网络后重试，或者您去玩会儿小恐龙再回来试试吧",
    successTitle: "谢谢您的反馈",
    successBody: "Kenny已收到，您的反馈会帮助 Atlas Research 继续改进",
    done: "完成",
  },
} satisfies Record<Locale, Record<string, unknown>>;

const feedbackTypes: FeedbackType[] = ["suggestion", "bug-report", "other"];
const focusableSelector = "button:not([disabled]), input:not([disabled]):not([type='hidden']), textarea:not([disabled]), [href], [tabindex]:not([tabindex='-1'])";

export function FeedbackDialog({ isOpen, onClose }: FeedbackDialogProps) {
  const { locale } = useLocale();
  const text = copy[locale];
  const dialogRef = useRef<HTMLElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const successButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const submittingRef = useRef(false);
  const lastSubmissionRef = useRef<{ signature: string; time: number } | null>(null);
  const [feedbackType, setFeedbackType] = useState<FeedbackType>("suggestion");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [page] = useState(() => typeof window === "undefined" ? "/atlas" : window.location.pathname.slice(0, 500) || "/");
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [fieldErrors, setFieldErrors] = useState<{ message?: string; email?: string }>({});
  const [formError, setFormError] = useState("");

  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => { submittingRef.current = status === "submitting"; }, [status]);
  useEffect(() => {
    if (status !== "success") return;
    const focusFrame = requestAnimationFrame(() => successButtonRef.current?.focus());
    return () => cancelAnimationFrame(focusFrame);
  }, [status]);

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = requestAnimationFrame(() => firstFieldRef.current?.focus());

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (!submittingRef.current) onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>(focusableSelector)];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [isOpen]);

  const close = () => {
    if (submittingRef.current) return;
    setFeedbackType("suggestion");
    setMessage("");
    setEmail("");
    setHoneypot("");
    setStatus("idle");
    setFieldErrors({});
    setFormError("");
    onCloseRef.current();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "submitting" || status === "success") return;

    const result = FeedbackSubmissionSchema.safeParse({ feedbackType, message, email, page, honeypot });
    if (!result.success) {
      const flattened = result.error.flatten().fieldErrors;
      setFieldErrors({
        message: flattened.message ? text.messageLength : undefined,
        email: flattened.email ? text.emailInvalid : undefined,
      });
      setFormError("");
      return;
    }

    const signature = `${result.data.feedbackType}\n${result.data.message}\n${result.data.email}\n${result.data.page}`;
    if (lastSubmissionRef.current?.signature === signature && Date.now() - lastSubmissionRef.current.time < 60_000) {
      setFormError(text.duplicate as string);
      return;
    }

    setStatus("submitting");
    setFieldErrors({});
    setFormError("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(FEEDBACK_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: encodeFeedbackSubmission(result.data),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Feedback endpoint rejected the submission.");
      lastSubmissionRef.current = { signature, time: Date.now() };
      setStatus("success");
    } catch {
      setStatus("error");
      setFormError(text.failed as string);
    } finally {
      window.clearTimeout(timeout);
    }
  };

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div className="atlas-feedback-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <section aria-describedby="atlas-feedback-description" aria-labelledby="atlas-feedback-title" aria-modal="true" className="atlas-feedback-dialog" ref={dialogRef} role="dialog">
        <header className="atlas-feedback-header">
          <div>
            <p className="atlas-feedback-eyebrow">{text.eyebrow as string}</p>
            <h2 id="atlas-feedback-title">{text.title as string}</h2>
            <p id="atlas-feedback-description">{text.intro as string}</p>
          </div>
          <button aria-label={text.close as string} className="atlas-feedback-close" disabled={status === "submitting"} onClick={close} type="button"><X size={17} /></button>
        </header>

        {status === "success" ? (
          <div aria-live="polite" className="atlas-feedback-success">
            <span><CheckCircle2 size={24} /></span>
            <h3>{text.successTitle as string}</h3>
            <p>{text.successBody as string}</p>
            <button onClick={close} ref={successButtonRef} type="button">{text.done as string}</button>
          </div>
        ) : (
          <form data-netlify="true" data-netlify-honeypot="bot-field" method="POST" name={FEEDBACK_FORM_NAME} noValidate onSubmit={submit}>
            <input name="form-name" type="hidden" value={FEEDBACK_FORM_NAME} />
            <input name="page" type="hidden" value={page} />
            <p aria-hidden="true" className="atlas-feedback-honeypot">
              <label>Leave this field empty<input autoComplete="off" name="bot-field" onChange={(event) => setHoneypot(event.target.value)} tabIndex={-1} type="text" value={honeypot} /></label>
            </p>

            <fieldset className="atlas-feedback-types" disabled={status === "submitting"}>
              <legend>{text.type as string}</legend>
              <div>
                {feedbackTypes.map((type, index) => <label key={type}><input checked={feedbackType === type} name="feedback-type" onChange={() => setFeedbackType(type)} ref={index === 0 ? firstFieldRef : undefined} type="radio" value={type} /><span>{text.types[type]}</span></label>)}
              </div>
            </fieldset>

            <label className="atlas-feedback-field" htmlFor="atlas-feedback-message">
              <span>{text.message as string}<small>{message.length}/2000</small></span>
              <textarea aria-describedby={fieldErrors.message ? "atlas-feedback-message-error" : undefined} aria-invalid={Boolean(fieldErrors.message)} disabled={status === "submitting"} id="atlas-feedback-message" maxLength={2_000} minLength={10} name="message" onChange={(event) => setMessage(event.target.value)} placeholder={text.messagePlaceholder as string} required rows={6} value={message} />
              {fieldErrors.message && <small className="atlas-feedback-field-error" id="atlas-feedback-message-error">{fieldErrors.message}</small>}
            </label>

            <label className="atlas-feedback-field" htmlFor="atlas-feedback-email">
              <span>{text.email as string}<small>{text.optional as string}</small></span>
              <input aria-describedby={fieldErrors.email ? "atlas-feedback-email-error" : undefined} aria-invalid={Boolean(fieldErrors.email)} autoComplete="email" disabled={status === "submitting"} id="atlas-feedback-email" inputMode="email" maxLength={254} name="email" onChange={(event) => setEmail(event.target.value)} placeholder={text.emailPlaceholder as string} type="email" value={email} />
              {fieldErrors.email && <small className="atlas-feedback-field-error" id="atlas-feedback-email-error">{fieldErrors.email}</small>}
            </label>

            <div className="atlas-feedback-privacy"><MessageSquareText size={15} /><p>{text.privacy as string}</p></div>
            {formError && <div aria-live="assertive" className="atlas-feedback-error" role="alert"><AlertCircle size={15} /><span>{formError}</span></div>}
            <button className="atlas-feedback-submit" disabled={status === "submitting" || message.trim().length < 10} type="submit">
              {status === "submitting" ? <LoaderCircle className="animate-spin" size={16} /> : <Send size={16} />}
              {status === "submitting" ? text.sending as string : text.submit as string}
            </button>
          </form>
        )}
      </section>
    </div>,
    document.body,
  );
}
