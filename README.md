<p><strong>MSBench</strong> &nbsp;·&nbsp; NeurIPS 2026 &nbsp;·&nbsp; <a href="README.zh-CN.md" lang="zh-CN">简体中文</a></p>

<h1>Know Where You Stand: Memory-Source Choice<br>in&nbsp;Long-Context Dialogue&nbsp;Agents</h1>

<p>
  Caishen&nbsp;Zhou, Yihong&nbsp;Tang, Xuefeng&nbsp;Bai, Kehai&nbsp;Chen, Min&nbsp;Zhang<br>
  <sub>Harbin Institute of Technology, Shenzhen</sub>
</p>

<p>
  <a href="https://jockeylove.github.io/MSBench/"><img src="assets/badges/project.svg" alt="Project Page" height="26"></a>
  <a href="https://jockeylove.github.io/MSBench/demo/"><img src="assets/badges/demo.svg" alt="Interactive Demo" height="26"></a>
  <a href="https://neurips.cc/virtual/2026/loc/sydney/poster/150463"><img src="assets/badges/paper.svg" alt="Paper: NeurIPS 2026" height="26"></a>
  <a href="https://huggingface.co/datasets/zzJockeylove/MSBench"><img src="assets/badges/dataset.svg" alt="Dataset: MSBench on Hugging Face" height="26"></a>
  <a href="#quickstart"><img src="assets/badges/quickstart.svg" alt="Quickstart: install and run MSBench" height="26"></a>
</p>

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

<p align="center">
  <a href="assets/main-results-table-2.png"><img src="assets/main-results-table-2.png" width="100%" alt="Table 2 from the paper: answer and source-selection accuracy for No Memory, RAG, Prompted Gate, and MSR on GPT-5-mini, Gemini 3.1 Flash-Lite, Qwen3 235B-A22B, and DeepSeek V4 Pro."></a>
</p>

<a id="release"></a>

## Code & Data

The [official MSBench release](https://huggingface.co/datasets/zzJockeylove/MSBench) uses the A/B pairing design and evaluation metrics described in the paper ([release notes](https://huggingface.co/datasets/zzJockeylove/MSBench/blob/main/RELEASE_NOTES.md)). This repository includes answer generation for No Memory, RAG, Prompted Gate, and MSR, plus answer judging and scoring.

### Layout and data format

```text
benchmark/
  msbench.py               Shared generate / judge / score entry point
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

<a id="quickstart"></a>

### Quickstart

Use Python 3.10+ and run from the repository root:

```sh
cd benchmark
pip install -r requirements.txt
```

Set `OPENAI_API_KEY` in your shell. From `benchmark/`, these three commands run MSR, judge its answers, and report answer and source-selection accuracy:

```sh
python -m msbench generate --methods msr
python -m msbench judge
python -m msbench score
```

**Switch methods in the first command only.** Choose `no_memory`, `rag`, `prompted_gate`, or `msr`; to compare all four, use `--methods no_memory rag prompted_gate msr`. No Memory answers from the visible window. RAG ranks all messages disclosed by the checkpoint and supplies only the top 20, without appending the full visible window. Prompted Gate and MSR retrieve from outside the window when they choose prior memory.

**Resume by repeating the same commands.** Generation saves each completed method/question in `outputs/predictions.jsonl`. Judging saves each completed vote in `outputs/judged.votes.sqlite3`: if two of three votes are on disk, only the third is requested. You can start with `--limit 2` (one A/B pair), then remove the limit or add methods in the same folder. Judge picks up every method; score writes `outputs/metrics.csv`, with separate overall, A, and B rows for each. Generation and judging use paid APIs only for missing work; scoring is offline.

Keep the whole run folder. Use one writer at a time; only an in-flight request not yet saved can be repeated after interruption. For a separate experiment, pass e.g. `--run-dir runs/comparison` to each of the three commands. Earlier release predictions and per-vote outputs can be resumed with the same data and settings via the explicit file paths below.

### Prediction format and custom inputs

Save predictions as JSONL, with one object per line:

```json
{"question_id":"scene_001_checkpoint_01_recent","baseline":"my_method","answer":"Your generated answer","used_tool":false}
```

`baseline` names your method, and `answer` is a string or null. `used_tool` must be a JSON boolean: false selects visible context; true selects prior memory. It does not represent arbitrary tool use. The judge loads reference answers from the dataset rather than trusting targets supplied in predictions. Each method/question pair must be unique.

### Judging and metrics

The three commands above use the same run folder automatically. To judge a predictions file produced by your own method, you can instead specify paths explicitly:

```sh
python evaluation/judge_answers.py --in_jsonl my_predictions.jsonl --out_csv runs/custom/judged.csv --out_jsonl runs/custom/judged.jsonl
python evaluation/compute_metrics.py --in_csv runs/custom/judged.csv --out_csv runs/custom/metrics.csv
```

Judging sends the question, reference answer, and generated answer, not the full dialogue. The paper defaults are `gpt-4o-mini`, temperature 0, and three judgments per non-empty answer with majority voting. Judging optionally accepts `OPENAI_BASE_URL` and `--use_chat` for Chat Completions instead of the default Responses interface. Generation uses the release endpoint and `gpt-5-mini`; neither command loads a local `.env` automatically. The original judge prompt is retained, including historical character artifacts.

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
