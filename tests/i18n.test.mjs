import assert from "node:assert/strict";
import test from "node:test";
import { atlasTopics } from "../src/data/topics.ts";
import { curatedTranslationIds, localizedNodeCopy, localizedReadingTime, localizedTopicCopy } from "../src/i18n/curated-content.ts";

test("every curated topic and node has a Chinese presentation", () => {
  const topicIds = atlasTopics.map((topic) => topic.id).sort();
  const nodeIds = atlasTopics.flatMap((topic) => topic.nodes.map((node) => node.id)).sort();
  assert.deepEqual([...curatedTranslationIds.topics].sort(), topicIds);
  assert.deepEqual([...curatedTranslationIds.nodes].sort(), nodeIds);

  for (const topic of atlasTopics) {
    assert.notEqual(localizedTopicCopy(topic, "zh").title, topic.title);
    for (const node of topic.nodes) {
      assert.notEqual(localizedNodeCopy(node.id, node.data, "zh").title, node.data.title);
    }
  }
});

test("English, AI, and user-edited content retain their original wording", () => {
  const topic = atlasTopics[0];
  const node = topic.nodes[0];
  assert.equal(localizedTopicCopy(topic, "en").title, topic.title);
  assert.equal(localizedNodeCopy(node.id, node.data, "en").title, node.data.title);
  assert.equal(localizedTopicCopy({ ...topic, isResearch: true }, "zh").title, topic.title);
  assert.equal(localizedNodeCopy(node.id, { ...node.data, origin: "ai" }, "zh").title, node.data.title);
  assert.equal(localizedNodeCopy(node.id, { ...node.data, userEdited: true }, "zh").title, node.data.title);
});

test("reading time is localized without altering English", () => {
  assert.equal(localizedReadingTime("6 min", "zh"), "6 分钟");
  assert.equal(localizedReadingTime("6 min", "en"), "6 min");
});
