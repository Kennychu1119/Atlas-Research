import { z } from "zod";

export const FEEDBACK_FORM_NAME = "atlas-feedback";
export const FEEDBACK_ENDPOINT = "/__forms.html";

export const FeedbackTypeSchema = z.enum(["suggestion", "bug-report", "other"]);

export const FeedbackSubmissionSchema = z.object({
  feedbackType: FeedbackTypeSchema,
  message: z.string().trim().min(10).max(2_000),
  email: z.union([z.literal(""), z.string().trim().max(254).email()]),
  page: z.string().trim().min(1).max(500).regex(/^\/[^?#]*$/),
  honeypot: z.string().max(200),
}).strict();

export type FeedbackType = z.infer<typeof FeedbackTypeSchema>;
export type FeedbackSubmission = z.infer<typeof FeedbackSubmissionSchema>;

export function encodeFeedbackSubmission(submission: FeedbackSubmission) {
  return new URLSearchParams({
    "form-name": FEEDBACK_FORM_NAME,
    "feedback-type": submission.feedbackType,
    message: submission.message,
    email: submission.email,
    page: submission.page,
    "bot-field": submission.honeypot,
  }).toString();
}
