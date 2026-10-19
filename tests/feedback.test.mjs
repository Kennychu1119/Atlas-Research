import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { encodeFeedbackSubmission, FEEDBACK_FORM_NAME, FeedbackSubmissionSchema } from "../src/lib/feedback.ts";

const valid = {
  feedbackType: "suggestion",
  message: "Please make node labels easier to scan.",
  email: "reader@example.com",
  page: "/atlas",
  honeypot: "",
};

test("feedback validation bounds messages, validates optional email, and accepts Chinese", () => {
  assert.equal(FeedbackSubmissionSchema.safeParse(valid).success, true);
  assert.equal(FeedbackSubmissionSchema.safeParse({ ...valid, message: "这个反馈内容已经超过十个字符。", email: "" }).success, true);
  assert.equal(FeedbackSubmissionSchema.safeParse({ ...valid, message: "short" }).success, false);
  assert.equal(FeedbackSubmissionSchema.safeParse({ ...valid, message: "x".repeat(2_001) }).success, false);
  assert.equal(FeedbackSubmissionSchema.safeParse({ ...valid, email: "not-an-email" }).success, false);
});

test("feedback encoding matches the Netlify form blueprint field names", () => {
  const params = new URLSearchParams(encodeFeedbackSubmission(valid));
  assert.equal(params.get("form-name"), FEEDBACK_FORM_NAME);
  assert.equal(params.get("feedback-type"), valid.feedbackType);
  assert.equal(params.get("message"), valid.message);
  assert.equal(params.get("email"), valid.email);
  assert.equal(params.get("page"), valid.page);
  assert.equal(params.get("bot-field"), "");
});

test("the static Netlify form blueprint declares every submitted field", () => {
  const blueprint = readFileSync(new URL("../public/__forms.html", import.meta.url), "utf8");
  assert.match(blueprint, /name="atlas-feedback"/);
  for (const field of ["form-name", "feedback-type", "message", "email", "page", "bot-field"]) {
    assert.match(blueprint, new RegExp(`name="${field}"`));
  }
  assert.match(blueprint, /data-netlify="true"/);
  assert.match(blueprint, /data-netlify-honeypot="bot-field"/);
});
