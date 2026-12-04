<p><strong>MSBench</strong> &nbsp;·&nbsp; NeurIPS 2026 &nbsp;·&nbsp; <a href="README.md" lang="en">English</a></p>

<h1>Know Where You Stand: Memory-Source Choice<br>in&nbsp;Long-Context Dialogue&nbsp;Agents</h1>

<p>
  Caishen&nbsp;Zhou, Yihong&nbsp;Tang, Xuefeng&nbsp;Bai, Kehai&nbsp;Chen, Min&nbsp;Zhang<br>
  <sub>哈尔滨工业大学（深圳）</sub>
</p>

<p>
  <a href="https://jockeylove.github.io/MSBench/"><img src="assets/badges/project.svg" alt="论文项目主页" height="26"></a>
  <a href="https://jockeylove.github.io/MSBench/demo/"><img src="assets/badges/demo.svg" alt="交互演示" height="26"></a>
  <a href="https://neurips.cc/virtual/2026/loc/sydney/poster/150463"><img src="assets/badges/paper.svg" alt="论文：NeurIPS 2026 官方论文页" height="26"></a>
  <a href="https://huggingface.co/datasets/zzJockeylove/MSBench"><img src="assets/badges/dataset.svg" alt="数据：在 Hugging Face 查看 MSBench" height="26"></a>
  <a href="#quickstart"><img src="assets/badges/quickstart.svg" alt="快速开始：安装并运行 MSBench" height="26"></a>
</p>

## 核心问题

**对话智能体何时应依赖近期上下文，何时应检索既往记忆？**

长上下文智能体面临两类相反的错误：一类是遗漏已经移出可见窗口的证据，另一类是引入过时记忆，覆盖当前对话中的有效信息。关键在于判断：**应该依据哪个来源回答当前问题？**

我们提出了专门评测来源选择的基准 **MSBench**，以及无需训练的 **MSR（Memory-Source Reasoner）**。MSR 先判断不同来源是否支持回答所需的信息，再选择来源并组织回答证据。

<p align="center">
  <img src="assets/source-choice.png" width="100%" alt="两类来源选择错误：遗漏既往证据，以及过时记忆覆盖当前状态。">
</p>
<p align="center"><sub>该检索时未检索，以及不需要时引入记忆，都可能导致错误回答。</sub></p>

<a id="msbench"></a>

## MSBench：评测来源选择

MSBench 按时间顺序回放多会话对话。在每个检查点，两道问题共享相同的对话状态，但分别需要不同来源的证据：一道依赖**可见的近期上下文**，另一道需要**既往记忆**。

| 场景 | 回放检查点 | 问题 | 来源分布 |
| :---: | :---: | :---: | :---: |
| **45** | **450** | **900** | **近期上下文与既往记忆各 450 道** |

- **明确来源边界。** 最近 16 轮对话构成可见上下文，更早的轮次构成既往记忆，未来轮次不可见。
- **同状态配对比较。** 在同一检查点，通过需要不同来源的问题检验智能体能否按需选择证据。
- **动态对话状态。** 基准包含状态更新和具有误导性的近期上下文，仅凭主题相关性无法确定正确来源。

我们报告两项指标：**回答准确率**衡量答案是否正确，**选择准确率**衡量是否选中所需的证据来源。MSBench 基于 PersonaMem-v2 构建，迁移实验进一步在其他语料上检验方法。

<a id="msr"></a>

## MSR：先判断证据支持，再选择来源

<p align="center">
  <img src="assets/msr-overview.png" width="100%" alt="MSR 的来源监控，以及可见上下文与既往记忆两条回答分支。">
</p>

1. **监控证据支持。** 将问题拆解为正确回答需要满足的事实与约束，在可见上下文和小规模隐藏记忆预览中定位对应的支持轮次。
2. **选择证据来源。** 当预览提供了可见上下文缺失的支持时，选择既往记忆；否则保留可见上下文。
3. **组织回答证据。** 根据同一支持状态组织所选来源中的证据。在既往记忆分支，恢复相关的局部对话，并将其置于按问题相关性检索的结果之前。

隐藏预览用于来源判断，不直接传给回答模型。MSR 使用同一个骨干模型完成两次调用，**无需微调，也不改变模型架构**。

<a id="results"></a>

## 实验结果

<p align="center">
  <a href="assets/main-results-table-2.png"><img src="assets/main-results-table-2.png" width="100%" alt="论文表 2 原图：No Memory、RAG、Prompted Gate 与 MSR 在 GPT-5-mini、Gemini 3.1 Flash-Lite、Qwen3 235B-A22B 和 DeepSeek V4 Pro 上的回答准确率及选源准确率。"></a>
</p>

<a id="release"></a>

## 代码与数据

[MSBench 正式版](https://huggingface.co/datasets/zzJockeylove/MSBench)采用与论文一致的 A/B 配对设计和评测指标（[发布说明](https://huggingface.co/datasets/zzJockeylove/MSBench/blob/main/RELEASE_NOTES.md)）。仓库提供 No Memory、RAG、Prompted Gate、MSR 四种方法的回答生成、判分和计分代码。

### 目录与数据格式

```text
benchmark/
  msbench.py               生成、判分与汇总的统一入口
  data/msbench.jsonl       问题与评测标注
  data/scenes/*.json       各场景的回放节点输入
  generation/             四种方法的回答生成代码和提示词
  evaluation/             数据读取、答案判分、指标汇总
  examples/               两条格式占位示例，不含实验结果
  tests/                  离线测试
  requirements.txt
```

场景编号为 `scene_001` 至 `scene_045`，每个场景按原顺序保存 10 个回放节点。数据仅用于评测，不划分训练集和验证集，也不附带 PersonaMem 原始库。

`data/msbench.jsonl` 每行对应一道题：

| 字段 | 含义 |
| :--- | :--- |
| `question_id` | 问题编号，例如 `scene_001_checkpoint_01_recent` |
| `scene_id`、`checkpoint_id` | 对应的场景与回放节点 |
| `eval_type` | `A`：近期上下文；`B`：既往记忆 |
| `question`、`gold_answer` | 问题与标准答案 |
| `task_type` | `single_detail`、`multi_part`、`referenced_item` 或 `updated_state` |

场景文件的 `checkpoints` 保存 `end_index`、`short_context`、`memory_corpus` 和 `evidence_span`。`end_index` 从 0 开始，包含当前消息。可见窗口为 `memory_corpus` 的最后 16 条消息，既往记忆为 `memory_corpus[:-16]`。这里一轮指一条消息，不是一组问答；任何方法都不能读取检查点之后的消息。

回答模型只应获得当前问题、可见上下文和允许检索的既往记忆，不应读取其他回放节点。`evaluation.dataset.model_input` 提供这三部分输入。问题编号含来源提示，仅用于关联输出；不要把编号、`eval_type`、`gold_answer`、`task_type` 或 `evidence_span` 传给回答模型或来源选择模块。

四类题型分别考察单一细节、多个要点、指代对象和更新后的状态。

**先检索，再拒答：**29 道 B 题要求先查找既往记忆，再拒答；预期来源仍是 B。

<a id="quickstart"></a>

### 快速开始

使用 Python 3.10 或更高版本，在仓库根目录执行：

```sh
cd benchmark
pip install -r requirements.txt
```

在终端设置环境变量 `OPENAI_API_KEY` 后，直接在 `benchmark/` 目录依次运行以下三条命令，即可用 MSR 生成回答、判分并汇总答案准确率与选源准确率：

```sh
python -m msbench generate --methods msr
python -m msbench judge
python -m msbench score
```

**换方法只改第一条命令。** 可选 `no_memory`（无记忆）、`rag`、`prompted_gate`（提示词门控）或 `msr`；要比较四种方法，就写 `--methods no_memory rag prompted_gate msr`。无记忆方法只看可见窗口。RAG 从截至检查点已披露的消息中检索，仅将排名前 20 的消息送入作答模型，不另拼完整窗口。Prompted Gate 和 MSR 选择既往记忆时，从窗口外检索。

**中断后，原样重跑即可。** 每完成一个「方法＋题目」，回答就写入 `outputs/predictions.jsonl`；判分则每完成一票就存入 `outputs/judged.votes.sqlite3`。例如三票已存两票，续跑只补第三票。可以先加 `--limit 2` 跑一对 A/B 题，再去掉限制或在同一目录追加方法。后两条命令自动处理目录中的所有方法，`outputs/metrics.csv` 分别列出每种方法的总体、A 类和 B 类结果。只有缺失的生成或判分工作需要付费调用，汇总完全离线。

请保留整个运行目录，同一时间只运行一个写入命令。中断时已经发出、但尚未保存的请求可能重试。如需独立运行另一组实验，在三条命令末尾都加上例如 `--run-dir runs/comparison`。旧版已保存的回答和逐票判分也可继续使用，前提是数据和配置一致，并指向原来的文件。

### 预测格式与自定义输入

将自己的预测保存为 JSONL，每行包含：

```json
{"question_id":"scene_001_checkpoint_01_recent","baseline":"my_method","answer":"模型生成的答案","used_tool":false}
```

`baseline` 是方法名称，`answer` 为字符串或 null。`used_tool` 必须是 JSON 布尔值：`false` 表示选择可见上下文，`true` 表示选择既往记忆，并非是否调用过任意工具。判分脚本按编号从数据集读取标准答案，不采信预测文件自行提供的标准答案；同一方法不可重复提交同一道题。

### 判分与指标汇总

上面的三条命令会自动使用同一个运行目录。如果要评测自己方法生成的预测文件，也可以显式指定路径：

```sh
python evaluation/judge_answers.py --in_jsonl my_predictions.jsonl --out_csv runs/custom/judged.csv --out_jsonl runs/custom/judged.jsonl
python evaluation/compute_metrics.py --in_csv runs/custom/judged.csv --out_csv runs/custom/metrics.csv
```

判分只发送问题、标准答案和生成答案，不发送完整对话。默认按论文协议使用 `gpt-4o-mini`、温度 0，每个非空答案判三票，取多数。判分可通过 `OPENAI_BASE_URL` 指定服务地址，也可用 `--use_chat` 从默认的 Responses 切换到 Chat Completions。生成阶段使用发布配置中的官方地址和 `gpt-5-mini`；两个阶段都不会自动读取本地 `.env`。判分提示词沿用原实现，包括已有的历史异常字符。

空答案直接记为 WRONG。投票只统计 CORRECT／WRONG 有效标签，平票或无有效标签时记为 PARSE_FAIL；答案准确率只将 CORRECT 计入分子，PARSE_FAIL 不从分母中排除。选择准确率比较 `used_tool` 与目标来源是否一致。

| 输出字段 | 含义 |
| :--- | :--- |
| `eval_type=AB / A / B` | 总体／近期上下文／既往记忆 |
| `n` | 已评测题数 |
| `acc` | 回答准确率 |
| `retrieval_acc` | 选择准确率 |
| `tool_rate` | 选择既往记忆的比例 |

完整评测中，每种方法应包含 900 条不重复预测，A、B 各 450 条。准确率保留三位小数，应汇总逐题结果，不对已舍入的逐场景分数再求平均。可选的词元用量和延迟统计保留原计算方式与一位小数；字段为空表示未提供，而不是零成本。

仅检查接口、无需 API 时，可以使用格式示例和离线测试：

```sh
python evaluation/compute_metrics.py --in_csv examples/judged.csv
python -m unittest discover -s tests -v
```

示例使用 `format_example_only` 和明确的占位答案，不含真实模型输出。`judged.csv` 中的 `PARSE_FAIL` 与空投票列表仅展示字段格式；由示例计算的输出不是性能结果。实际评测应替换为完整的真实预测。历史预测、判分和汇总不随此数据包发布。

<a id="citation"></a>

## 引用

[下载论文 PDF](paper/MSBench.pdf)

如在研究中使用 MSBench 或 MSR，请使用下方的 OpenReview BibTeX 引用论文。

```bibtex
@inproceedings{zhou2026know,
  title     = {Know Where You Stand: Memory-Source Choice in Long-Context Dialogue Agents},
  author    = {Caishen Zhou and Yihong Tang and Xuefeng Bai and Kehai Chen and Min Zhang},
  booktitle = {The Fortieth Annual Conference on Neural Information Processing Systems},
  year      = {2026},
  url       = {https://openreview.net/forum?id=hqutYPsYtb}
}
```

## 许可与数据来源

原创代码采用 [Apache License 2.0](LICENSE)。该许可不覆盖论文或数据集；第三方代码和数据仍适用各自的许可证。

**MSBench 的原创题目、参考答案和标注采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。** 对话改编自 Bowen Jiang 及其合作者在同一许可下发布的 [PersonaMem-v2](https://huggingface.co/datasets/bowen-upenn/PersonaMem-v2)。我们筛选对话场景并构建了按时间回放的检查点。详见[数据卡](benchmark/data/README.md)。

迁移实验使用的外部基准分别适用以下上游许可：

| 资源 | 上游许可 |
| :--- | :--- |
| [LongMemEval](https://huggingface.co/datasets/xiaowu0162/longmemeval-cleaned) | [MIT](https://github.com/xiaowu0162/LongMemEval/blob/main/LICENSE) |
| [LoCoMo](https://github.com/snap-research/locomo) | [CC BY-NC 4.0](https://github.com/snap-research/locomo/blob/main/LICENSE.txt)，包含非商业用途限制 |
| [QMSum](https://github.com/Yale-LILY/QMSum) | 官方仓库标注为 [MIT](https://github.com/Yale-LILY/QMSum/blob/main/LICENSE) |

再分发第三方材料时，须保留其要求的署名与许可声明；修改后的材料也须遵守相应上游条款。我们的代码许可证不改变外部数据集的许可。

## 致谢

感谢 [PersonaMem-v2](https://huggingface.co/datasets/bowen-upenn/PersonaMem-v2) 团队提供 MSBench 的基础资源，以及 [LongMemEval](https://github.com/xiaowu0162/LongMemEval)、[LoCoMo](https://github.com/snap-research/locomo) 和 [QMSum](https://github.com/Yale-LILY/QMSum) 团队提供迁移评测所用的基准。
