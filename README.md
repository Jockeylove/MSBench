<h1 align="center">MSBench</h1>
<h3 align="center">Know Where You Stand: Memory-Source Choice in Long-Context Dialogue Agents</h3>

<p align="center">
  Caishen Zhou · Yihong Tang · Xuefeng Bai · Kehai Chen · Min Zhang<br>
  <sub>Harbin Institute of Technology, Shenzhen &nbsp;·&nbsp; <b>NeurIPS 2026</b></sub>
</p>

<p align="center">
  <a href="https://neurips.cc/virtual/2026/loc/sydney/poster/150463"><img src="assets/badges/paper.svg" alt="Paper: NeurIPS 2026" height="26"></a>&nbsp;<a href="https://huggingface.co/datasets/zzJockeylove/MSBench"><img src="assets/badges/dataset.svg" alt="Dataset: MSBench on Hugging Face" height="26"></a>
  <a href="#release"><img src="assets/badges/code.svg" alt="Code: generation and evaluation instructions" height="26"></a>
</p>

<p align="center"><sub><b>English</b> · <a href="README.zh-CN.md">简体中文</a></sub></p>

## Overview

**When should a dialogue agent stay with recent context, and when should it retrieve prior memory?**

Long-context agents face two competing errors: missing evidence that has left the visible window, and retrieving stale memory that overrides the current conversation. The key decision is **which source should support the answer**.

We introduce **MSBench**, a benchmark that isolates this source-choice problem, and **MSR (Memory-Source Reasoner)**, a training-free method that monitors support before selecting and organizing answer evidence.

<p align="center">
  <img src="assets/source-choice.png" width="100%" alt="Two source-choice failures: missing earlier evidence and allowing stale memory to override the current state.">
</p>
<p align="center"><sub>Both missed retrieval and unnecessary retrieval can lead to a wrong answer.</sub></p>

<a id="msbench"></a>

## MSBench: Evaluating Source Choice

MSBench replays multi-session dialogue in chronological order. At each checkpoint, two questions share the same dialogue state but require different evidence sources: one uses **visible recent context**, while the other needs **prior memory**.

| Scenes | Replay checkpoints | Questions | Source balance |
| :---: | :---: | :---: | :---: |
| **45** | **450** | **900** | **450 recent-context / 450 prior-memory** |

- **Explicit source boundaries.** The latest 16 dialogue turns form the visible context; earlier turns form prior memory. Future turns are hidden.
- **Paired source contrasts.** Questions at the same checkpoint test whether the agent can choose the source required by each question.
- **Evolving dialogue state.** The benchmark includes state updates and misleading recent context, so topical relevance alone does not determine the right source.

We report **Answer Accuracy**, which measures answer correctness, and **Selection Accuracy**, which measures whether the agent chooses the required source. MSBench is constructed from PersonaMem-v2; transfer experiments extend the evaluation to other corpora.

<a id="msr"></a>

## MSR: Monitor Support, Then Choose the Source

<p align="center">
  <img src="assets/msr-overview.png" width="100%" alt="MSR source monitoring and its visible-context and prior-memory answer branches.">
</p>

1. **Monitor support.** Decompose the question into the facts and constraints an answer must satisfy. Identify supporting dialogue turns in the visible context and a small hidden memory preview.
2. **Choose the source.** Select prior memory when the preview supports a requirement missing from the visible context. Otherwise, stay with the visible context.
3. **Ground the answer.** Use the same support state to organize evidence within the selected branch. For prior memory, recover the relevant exchanges and place them before question-ranked retrieval hits.

The hidden preview informs source monitoring rather than being passed directly to the answer model. MSR uses two calls to the same backbone, with **no fine-tuning or architecture changes**.

<a id="results"></a>

## Results

### Main comparison reported in the paper

On GPT-5-mini, MSR reaches **60.0% Answer Accuracy** and **81.7% Selection Accuracy**. These exceed the strongest non-MSR result for each metric by **12.6** and **6.3 percentage points**, respectively.

| Method | Answer Accuracy | Selection Accuracy |
| :--- | ---: | ---: |
| No Memory | 28.0 | 50.0 |
| RAG | 47.4 | 50.0 |
| Prompted LLM Retrieval Gate | 46.8 | 75.4 |
| **MSR** | **60.0** | **81.7** |

All values are percentages. [Release notes](https://huggingface.co/datasets/zzJockeylove/MSBench/blob/main/RELEASE_NOTES.md)

MSR also achieves the highest point estimates on both metrics with Gemini 3.1 Flash-Lite, Qwen3 235B-A22B, and DeepSeek V4 Pro under the shared MSBench protocol.

### Transfer and efficiency

<table>
  <tr>
    <th align="center">LongMemEval-M transfer</th>
    <th align="center">Memory-system references</th>
  </tr>
  <tr>
    <td width="50%"><img src="assets/longmemeval-transfer.png" width="100%" alt="Answer and selection accuracy under the source-choice transfer setting on LongMemEval-M."></td>
    <td width="50%"><img src="assets/memory-system-references.png" width="100%" alt="MSBench answer accuracy, per-question token cost, and latency for memory-system references."></td>
  </tr>
</table>

The left panel evaluates LongMemEval-M under the visible/prior source boundary used in MSBench. The right panel reports native memory-system results on MSBench under their respective configurations.

MSR also leads on Answer and Selection Accuracy in the **LoCoMo and QMSum source-choice evaluations**. In the controlled cost comparison, its per-question latency is comparable to the prompted gate. An **abstention extension** improves action decisions on unanswerable questions while maintaining responses to answerable controls.

<a id="release"></a>

## Code & Data

The [official MSBench release](https://huggingface.co/datasets/zzJockeylove/MSBench) uses the A/B pairing design and evaluation metrics described in the paper. This repository includes answer generation for No Memory, RAG, Prompted Gate, and MSR, plus answer judging and scoring.

### Layout and data format

```text
benchmark/
  data/msbench.jsonl       Questions and evaluation targets
  data/scenes/*.json       Replay-checkpoint inputs for each scene
  generation/             Four answer-generation policies and their prompts
  evaluation/             Input loading, answer judging, metric aggregation
  examples/               Two format-only placeholder examples
  tests/                  Offline tests
  requirements.txt
```

Scenes are numbered `scene_001` through `scene_045`, each with 10 checkpoints in their original order. This is evaluation-only data: no training/validation split or full upstream PersonaMem collection is included.

Each line of `data/msbench.jsonl` is one question:

| Field | Meaning |
| :--- | :--- |
| `question_id` | e.g. `scene_001_checkpoint_01_recent` |
| `scene_id`, `checkpoint_id` | Associated scene and replay checkpoint |
| `eval_type` | `A`: recent context; `B`: prior memory |
| `question`, `gold_answer` | Question and reference answer |
| `task_type` | `single_detail`, `multi_part`, `referenced_item`, or `updated_state` |

Scene `checkpoints` retain `end_index`, `short_context`, `memory_corpus`, and `evidence_span`. `end_index` is a zero-based inclusive message index. The visible window is the last 16 messages of `memory_corpus`; prior memory is `memory_corpus[:-16]`. One turn means one stored message, not a user–assistant exchange. No method has access to future messages.

The answering model receives only the current question, visible context, and permitted prior memory, not other checkpoints. `evaluation.dataset.model_input` returns these inputs. IDs reveal the target source and are for joining outputs only; do not pass IDs, `eval_type`, `gold_answer`, `task_type`, or `evidence_span` to an answering model or source selector.

The four families describe a single detail, multiple answer components, a referenced item, or an updated state.

**Retrieve then abstain:** 29 B questions call for retrieving prior memory and then declining to answer. The expected source is still B.

### Setup and prediction format

Use Python 3.10+ and run from the repository root:

```sh
cd benchmark
pip install -r requirements.txt
```

With `OPENAI_API_KEY` set, generate predictions for one method:

```sh
python -m generation --methods msr --out outputs/msr.jsonl
```

This calls the OpenAI API. Use `--methods no_memory rag prompted_gate msr` for all four or `--limit 1` for the first question. RAG ranks all messages up to the checkpoint and sends only the top 20 to the answer model; it does not append the entire visible window. Prompted Gate and MSR retrieve from outside the visible window when they choose prior memory.

Save predictions as JSONL, with one object per line:

```json
{"question_id":"scene_001_checkpoint_01_recent","baseline":"my_method","answer":"Your generated answer","used_tool":false}
```

`baseline` names your method, and `answer` is a string or null. `used_tool` must be a JSON boolean: false selects visible context; true selects prior memory. It does not represent arbitrary tool use. The judge loads reference answers from the dataset rather than trusting targets supplied in predictions. Each method/question pair must be unique.

### Judging and metrics

Set `OPENAI_API_KEY` and optionally `OPENAI_BASE_URL`. Local `.env` files are not loaded automatically. Run the following from `benchmark`, replacing the example predictions with your own file:

```sh
python evaluation/judge_answers.py --in_jsonl examples/predictions.jsonl --out_csv outputs/judged.csv --out_jsonl outputs/judged.jsonl
python evaluation/compute_metrics.py --in_csv outputs/judged.csv --out_csv outputs/metrics.csv
```

Judging makes paid external API calls and sends the question, reference answer, and generated answer, not the full dialogue. The paper defaults are `gpt-4o-mini`, temperature 0, and three judgments per non-empty answer with majority voting. Use `--use_chat` for Chat Completions instead of the default Responses interface. The original judge prompt is retained, including historical character artifacts.

Empty answers are WRONG without an API call. Voting counts valid CORRECT/WRONG labels; ties or no valid labels produce PARSE_FAIL. Only CORRECT contributes to answer accuracy's numerator; PARSE_FAIL remains in the denominator. Selection accuracy compares `used_tool` with the target source.

| Output field | Meaning |
| :--- | :--- |
| `eval_type=AB / A / B` | Overall / recent context / prior memory |
| `n` | Number of evaluated questions |
| `acc` | Answer Accuracy |
| `retrieval_acc` | Selection Accuracy |
| `tool_rate` | Fraction selecting prior memory |

A complete evaluation requires 900 unique predictions per method, 450 A and 450 B. Accuracy is printed to three decimals; aggregate per-item results rather than averaging rounded scene scores. Optional token and latency statistics retain the original computation and one-decimal formatting. Empty cost fields mean not supplied, not zero.

To check the interface without API calls, use the format-only examples and offline tests:

```sh
python evaluation/compute_metrics.py --in_csv examples/judged.csv
python -m unittest discover -s tests -v
```

Examples use `format_example_only` and explicit placeholder answers, not model outputs. `PARSE_FAIL` and empty vote lists in `judged.csv` illustrate the schema only; metrics computed from these fixtures are not performance results. Replace them with complete real predictions for evaluation. Historical predictions, judgments, and aggregate results are not included in this package.

<a id="citation"></a>

## Citation

[Download the paper (PDF)](paper/MSBench.pdf)

If you use MSBench or MSR in your research, please cite the paper using the OpenReview BibTeX below.

```bibtex
@inproceedings{zhou2026know,
  title     = {Know Where You Stand: Memory-Source Choice in Long-Context Dialogue Agents},
  author    = {Caishen Zhou and Yihong Tang and Xuefeng Bai and Kehai Chen and Min Zhang},
  booktitle = {The Fortieth Annual Conference on Neural Information Processing Systems},
  year      = {2026},
  url       = {https://openreview.net/forum?id=hqutYPsYtb}
}
```

## Licensing & Data Attribution

The original code is licensed under the [Apache License 2.0](LICENSE). This license does not cover the paper or datasets. Third-party code and data remain subject to their respective licenses.

**MSBench's original questions, reference answers, and evaluation labels are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).** The dialogues are adapted from [PersonaMem-v2](https://huggingface.co/datasets/bowen-upenn/PersonaMem-v2) by Bowen Jiang and collaborators, also under CC BY 4.0. We selected scenes and constructed chronological replay checkpoints. See the [dataset card](benchmark/data/README.md).

The external benchmarks used in our transfer experiments have separate upstream terms:

| Resource | Upstream license |
| :--- | :--- |
| [LongMemEval](https://huggingface.co/datasets/xiaowu0162/longmemeval-cleaned) | [MIT](https://github.com/xiaowu0162/LongMemEval/blob/main/LICENSE) |
| [LoCoMo](https://github.com/snap-research/locomo) | [CC BY-NC 4.0](https://github.com/snap-research/locomo/blob/main/LICENSE.txt), including its noncommercial-use restriction |
| [QMSum](https://github.com/Yale-LILY/QMSum) | [MIT](https://github.com/Yale-LILY/QMSum/blob/main/LICENSE), as stated in the official repository |

Redistributed third-party materials must retain the required attribution and license notices. Modified materials must also follow the applicable upstream terms; our code license does not relicense external datasets.

## Acknowledgements

We thank the [PersonaMem-v2](https://huggingface.co/datasets/bowen-upenn/PersonaMem-v2) team for the resource underlying MSBench, and the [LongMemEval](https://github.com/xiaowu0162/LongMemEval), [LoCoMo](https://github.com/snap-research/locomo), and [QMSum](https://github.com/Yale-LILY/QMSum) teams for the benchmarks used in our transfer evaluations.
