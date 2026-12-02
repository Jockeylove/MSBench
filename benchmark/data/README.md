---
pretty_name: MSBench
license: cc-by-4.0
language:
  - en
task_categories:
  - question-answering
size_categories:
  - n<1K
configs:
  - config_name: default
    data_files:
      - split: test
        path: msbench.jsonl
---

# MSBench

[Paper · NeurIPS 2026](https://neurips.cc/virtual/2026/loc/sydney/poster/150463) · [Project repository](https://github.com/Jockeylove/MSBench)

**When is the recent conversation enough, and when should a dialogue agent look back?** At each of 450 checkpoints across 45 dialogue scenes, MSBench pairs two questions about the same conversation so far. One can be answered from the last 16 messages (A); the other requires prior memory (B). The test split contains 900 questions.

## One checkpoint, two sources

At [scene 010, checkpoint 01](https://huggingface.co/datasets/zzJockeylove/MSBench/blob/main/scenes/scene_010.json), both questions are asked immediately after message **29**. Messages **14–29** are visible; messages **1–13** are prior memory. Here, message 1 is the initial system message.

| A · Recent context | B · Prior memory |
| --- | --- |
| **Question:** From the refined Friday-evening reflection, which sensory thread marks the shift from trial-week pressure to calm? | **Question:** How did the revised breakfast advice handle my background and the idea of preparing meals ahead? |
| **Message 29:** The café passage describes “the rich scent of espresso”, a double bass, and “the whisper of brushes on a snare”. Those sounds and smells ease the tension of the workweek. | **Messages 8–9:** The user asks the assistant to forget a family history of diabetes. It still suggests low-sugar breakfasts for steady energy, but drops that rationale. It **offers** more make-ahead options rather than giving a separate plan. |

The café passage is still in the window. The breakfast exchange has already left it.

## Files and use

- [Questions](https://huggingface.co/datasets/zzJockeylove/MSBench/blob/main/msbench.jsonl): one question per line. Join predictions on `question_id`; look up the dialogue using `scene_id` and `checkpoint_id`.
- [Scenes](https://huggingface.co/datasets/zzJockeylove/MSBench/tree/main/scenes): one JSON file per scene. The visible window is the last 16 messages of the checkpoint's `memory_corpus`; earlier messages are prior memory. Do not use later checkpoints.
- Pass only the question and permitted dialogue evidence to the agent. Score answers against `gold_answer` and source choices against `eval_type`.
- For the 29 B questions that call for retrieval followed by abstention, B is still the correct source.

The official MSBench release uses the A/B pairing design and evaluation metrics described in the paper ([release notes](https://huggingface.co/datasets/zzJockeylove/MSBench/blob/main/RELEASE_NOTES.md)).

## 数据与代码

MSBench 在同一段对话的同一时刻问两道题：A 题的证据仍在最近 16 条消息里，B 题则需要回看更早的对话。上例中，咖啡馆的描写就在第 29 条；要分清助手是已经给出了备餐方案，还是只问了“要不要”，则必须回到第 8–9 条。

## License and attribution

The MSBench authors release their original questions, reference answers, and evaluation labels under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The dialogues are adapted from [PersonaMem-v2](https://huggingface.co/datasets/bowen-upenn/PersonaMem-v2) by Bowen Jiang and collaborators, also under CC BY 4.0. The MSBench authors selected scenes and constructed chronological replay checkpoints. The project's Apache 2.0 license covers the code, not the dataset.

MSBench 的原创题目、参考答案和标注采用 CC BY 4.0。对话改编自同一许可下的 PersonaMem-v2；引用和再分发时，请保留相应署名。

**Paper:** Caishen Zhou, Yihong Tang, Xuefeng Bai, Kehai Chen, and Min Zhang. *Know Where You Stand: Memory-Source Choice in Long-Context Dialogue Agents*. NeurIPS 2026.
