#!/usr/bin/env python3
"""
analyze_general_study_logs.py
=============================
Analysis for the general study: ONE task (default `taskA`), one questionnaire after
the task and one final comparison. Participants differ mainly in the document they got.

It builds on analyze_study_logs.py (keep both files in the same folder) and reuses its
log parser, its tables/LaTeX export and its three graphs, so the results stay comparable
with the beta study:

    scores_<task>      score development per generation (one line per participant)
    improvement        final - first score per participant
    manual_selection   manual sentence toggles per participant

New in this script:

    * graphs that compare the DOCUMENTS (score development, final scores, improvement,
      behaviour, questionnaire answers per document)
    * questionnaires: negatively worded items are reversed (1 <-> 5) and marked "(R)",
      question ids are replaced by the full question text
    * the A/B "created with AI" ratings are mapped to the generated / reference summary
    * attention check, device (mobile / desktop) and completion status per participant
    * retries ("Try again" on the finish page): every log entry has a `run` number
      (0 = first attempt, logs without it count as run 0). Sections 1-7 only use the
      first attempt, so all participants stay comparable (the questionnaires are only
      answered once). Section 8 shows how the scores change with every retry.

Usage
-----
    python analyze_general_study_logs.py LOG_DIR
    python analyze_general_study_logs.py LOG_DIR -o report.md --complete-only
    python analyze_general_study_logs.py LOG_DIR --task taskA --no-latex

Output: <output>.md, <output>_plots/*.png and <output>_latex/ (tables + PDF figures).
"""

import argparse
import math
import os
import statistics
import sys
import textwrap
from collections import defaultdict
from datetime import datetime
from typing import Any, Dict, List, Optional

from analyze_study_logs import (
    FIGURES, METRICS, TABLES, analyze_user, fmt_change, fmt_dur, fmt_num, is_num,
    load_events, make_colors, md_table, mean, plot_improvement, plot_scores,
    plot_selection, save_all, utc, write_latex,
)

LIKERT_POINTS = 5
ATTENTION_CHECKS = {"userReadsQuestion": 5}         # item id -> the answer it asks for

# Items worded negatively: agreeing is bad, so the answers are reversed (1 <-> 5).
NEGATIVE_ITEMS = {
    "unexpectedChanges", "mentalDemand", "waitingDisruption", "unsupportedInformation",
    "betterWriteMyself", "humanGeneration", "bothBad",
}

TASK_QUESTIONS = {
    "startSummaryQuality": "The summary shown at the start was already of good quality.",
    "easeOfSelection": "It was easy for me to identify relevant sentences in the original document.",
    "unexpectedChanges": "When I selected or deselected a sentence, the summary changed in ways I did not expect.",
    "enoughTime": "I had enough time to complete the task.",
    "mentalDemand": "The task was mentally demanding.",
    "userReadsQuestion": "For this question, please choose number 5.",
    "waitingDisruption": "Waiting for the summary to be generated disrupted my work.",
    "trust": "I trust the summaries this tool produces.",
    "unsupportedInformation": "I noticed information in the summary that was not in the original document.",
    "humanEfficiency": "Using this tool was faster than writing a summary from scratch would have been.",
    "betterWriteMyself": "It would have been easier for me to write a summary myself.",
    "humanGeneration": "In general, humans write better summaries than this tool.",
    "ownership": "I feel the final summary is my own work.",
    "summarySatisfaction": "I am satisfied with the quality of my final summary.",
    "futureUse": "I would use a tool like this for my own work.",
    "selectionStrategy": "How did you decide which sentences to select?",
    "difficulties": "What was especially difficult when improving the summary?",
    "comments": "Do you have any other comments about the task?",
}

COMPARISON_QUESTIONS = {
    "sureWhichIsBetter": "I could clearly tell which of the two summaries was of better quality.",
    # Summary A / B are random per participant, so they are mapped to generated / reference:
    "aiGenerated": "I suspect that the summary created in the task was created with the help of AI.",
    "aiReference": "I suspect that the reference summary was created with the help of AI.",
    "chooseMoreHuman": "In my decision, I paid special attention to how natural and human the summaries sound.",
    "chooseMoreComplete": "In my decision, I paid special attention to whether a summary covered the main points of the document.",
    "chooseMoreReadable": "In my decision, I paid special attention to how easy a summary was to read.",
    "differentContent": "The two summaries covered quite different information.",
    "recognizedOwn": "I recognized one of the summaries as the one I created in the task.",
    "ownWorkInfluence": "The fact that I worked on one of the summaries influenced my choice.",
    "bothBad": "I am not satisfied with the quality of either summary.",
    "reason": "What were the main reasons for your choice?",
    "aiReason": "What made you think that a summary was, or was not, created with the help of AI?",
    "comments": "Is there anything else you would like to say about your decision or the two summaries?",
}


# --------------------------------------------------------------------------- #
# Small helpers
# --------------------------------------------------------------------------- #
def sd(values: List[float]) -> Optional[float]:
    return statistics.stdev(values) if len(values) > 1 else None


def pct(part: int, total: int) -> str:
    return "–" if total == 0 else f"{100 * part / total:.0f}%"


def get_task(user, task_id):
    return user.tasks.get(task_id)


def document_of(user, task_id) -> str:
    td = get_task(user, task_id)
    return str(td.document_id) if td and td.document_id is not None else "unknown"


def document_of_task(td) -> str:
    return str(td.document_id) if td and td.document_id is not None else "unknown"


def first_score(td, key):
    return td.first.scores.get(key) if td and td.first else None


def final_score(td, key):
    return td.final_scores.get(key) if td else None


def improvement(td, key):
    first, final = first_score(td, key), final_score(td, key)
    return final - first if first is not None and final is not None else None


def device_of(events: List[dict]) -> str:
    """'mobile' / 'desktop' from the `mobile` flag the app writes into every log entry."""
    flags = [ev["mobile"] for ev in events if "mobile" in ev]
    if not flags:
        return "unknown"
    return "mobile" if any(flags) else "desktop"


def values_per_document(users, task_id, fn) -> Dict[str, List[float]]:
    """{document: [fn(task) for every participant with that document]} without missing values."""
    groups: Dict[str, List[float]] = defaultdict(list)
    for u in users:
        value = fn(get_task(u, task_id))
        if value is not None:
            groups[document_of(u, task_id)].append(value)
    return dict(groups)


# --------------------------------------------------------------------------- #
# Questionnaire helpers (reverse coding + full question text)
# --------------------------------------------------------------------------- #
def coded(item: str, value: Any) -> Any:
    """Reverses negatively worded items so that a higher number is always more positive."""
    if item in NEGATIVE_ITEMS and is_num(value):
        return LIKERT_POINTS + 1 - value
    return value


def item_label(item: str, questions: Dict[str, str]) -> str:
    text = questions.get(item, item)
    return text + " (R)" if item in NEGATIVE_ITEMS else text


def short_label(item: str, questions: Dict[str, str], width: int = 80) -> str:
    """Question text shortened for graph axes; the (R) mark is always kept."""
    text = textwrap.shorten(questions.get(item, item), width, placeholder="…")
    return text + " (R)" if item in NEGATIVE_ITEMS else text


def resolve_comparison_answers(data: dict) -> Dict[str, Any]:
    """Replaces the 'Summary A/B suspected AI' answers with ones for generated / reference."""
    answers = dict(data.get("answers") or {})
    by_position = {"A": answers.pop("summaryAWrittenByAi", None),
                   "B": answers.pop("summaryBWrittenByAi", None)}
    generated = data.get("generated_position")
    if generated in by_position:
        other = "B" if generated == "A" else "A"
        answers["aiGenerated"] = by_position[generated]
        answers["aiReference"] = by_position[other]
    return answers


def task_answers(users, task_id) -> Dict[str, Dict[str, Any]]:
    return {u.user: u.tasks[task_id].answers for u in users
            if task_id in u.tasks and u.tasks[task_id].answers}


def comparison_answers(users, task_id) -> Dict[str, Dict[str, Any]]:
    return {u.user: resolve_comparison_answers(u.comparisons[task_id].data) for u in users
            if task_id in u.comparisons and u.comparisons[task_id].data}


def likert_items(answers: Dict[str, Dict[str, Any]], questions: Dict[str, str]) -> List[str]:
    """Numeric items in questionnaire order (attention checks left out)."""
    found = {k for a in answers.values() for k, v in a.items() if is_num(v)}
    ordered = [k for k in questions if k in found] + sorted(found - set(questions))
    return [k for k in ordered if k not in ATTENTION_CHECKS]


def likert_table(name, caption, answers, questions, items) -> str:
    rows = []
    for number, item in enumerate(items, 1):
        vals = [coded(item, a[item]) for a in answers.values() if is_num(a.get(item))]
        high = sum(1 for v in vals if v >= LIKERT_POINTS - 1)
        rows.append([number, fmt_num(mean(vals), 2), fmt_num(sd(vals), 2),
                     fmt_num(statistics.median(vals) if vals else None, 1),
                     pct(high, len(vals)), len(vals), item_label(item, questions)])
    return md_table(["Item", "Mean", "SD", "Median", "Agree (%)", "n", "Statement"], rows,
                    name=name, caption=caption, text_col=True)


def likert_by_document(name, caption, answers, items, doc_of_user) -> str:
    docs = sorted({doc_of_user[user] for user in answers})
    size = {d: sum(1 for user in answers if doc_of_user[user] == d) for d in docs}
    rows = []
    for number, item in enumerate(items, 1):
        row = [number]
        for d in docs:
            vals = [coded(item, a[item]) for user, a in answers.items()
                    if doc_of_user[user] == d and is_num(a.get(item))]
            row.append(fmt_num(mean(vals), 2))
        rows.append(row)
    return md_table(["Item"] + [f"{d} (n={size[d]})" for d in docs], rows, name=name, caption=caption)


def free_text_table(name, caption, answers, questions, doc_of_user) -> str:
    items = [k for k in questions if any(isinstance(a.get(k), str) for a in answers.values())]
    rows = [[questions[k], doc_of_user[user], user, a[k]]
            for k in items for user, a in answers.items() if a.get(k) not in (None, "")]
    if not rows:
        return ""
    return "Free-text answers:\n\n" + md_table(
        ["Question", "Document", "User", "Answer"], rows, name=name, caption=caption, text_col=True)


# --------------------------------------------------------------------------- #
# Plots (comparison of documents)
# --------------------------------------------------------------------------- #
def document_labels(users, task_id) -> Dict[str, str]:
    count: Dict[str, int] = defaultdict(int)
    for u in users:
        count[document_of(u, task_id)] += 1
    return {d: f"{d}\n(n={n})" for d, n in sorted(count.items())}


def plot_document_score_development(users, task_id, paths) -> bool:
    """Per document: one thin line per participant, one bold line for the mean."""
    import matplotlib.pyplot as plt
    labels = document_labels(users, task_id)
    style = make_colors(list(labels))
    with_data = [u for u in users if get_task(u, task_id) and u.tasks[task_id].attempts]
    if not with_data:
        return False

    fig, axes = plt.subplots(2, 2, figsize=(12, 8), sharex=True)
    for ax, (key, label) in zip(axes.flat, METRICS):
        for doc in labels:
            color, _, marker = style[doc]
            curves = [[(a.n, a.scores[key]) for a in u.tasks[task_id].attempts if a.scores.get(key) is not None]
                      for u in with_data if document_of(u, task_id) == doc]
            per_generation: Dict[int, List[float]] = defaultdict(list)
            for curve in curves:
                for n, value in curve:
                    per_generation[n].append(value)
                if curve:
                    ax.plot(*zip(*curve), color=color, alpha=0.2, lw=1)
            if per_generation:
                xs = sorted(per_generation)
                ax.plot(xs, [mean(per_generation[x]) for x in xs], color=color, marker=marker,
                        lw=2.2, label=labels[doc].replace("\n", " "))
        ax.set_title(label)
        ax.set_ylabel("score (0–1)")
        ax.grid(alpha=0.3)
    for ax in axes[1]:
        ax.set_xlabel("generation # within task")
    handles, names = axes.flat[0].get_legend_handles_labels()
    fig.suptitle("Score development per document (bold = mean, thin = participants)")
    fig.tight_layout(rect=[0, 0.07, 1, 0.96])
    fig.legend(handles, names, loc="lower center", ncol=min(6, len(names)), frameon=False, title="document")
    save_all(fig, paths)
    plt.close(fig)
    return True


def plot_box_panels(panels, labels, title, paths, ncols=2, zero_line=False) -> bool:
    """panels: [(title, ylabel, {document: [values]})]; one box + points per document."""
    import matplotlib.pyplot as plt
    if not any(groups for _, _, groups in panels):
        return False
    nrows = math.ceil(len(panels) / ncols)
    width = max(6.0, 0.7 * len(labels) + 2.5)
    fig, axes = plt.subplots(nrows, ncols, figsize=(width * ncols, 4 * nrows), squeeze=False)
    for ax, (panel_title, ylabel, groups) in zip(axes.flat, panels):
        for i, doc in enumerate(labels):
            values = groups.get(doc)
            if not values:
                continue
            ax.boxplot([values], positions=[i], widths=0.5, showfliers=False)
            offsets = [(j - (len(values) - 1) / 2) * 0.06 for j in range(len(values))]
            ax.scatter([i + o for o in offsets], values, s=22, color="#0072B2", zorder=3)
        if zero_line:
            ax.axhline(0, color="black", lw=0.8)
        ax.set_xticks(range(len(labels)))
        ax.set_xticklabels(list(labels.values()), fontsize=8)
        ax.set_title(panel_title)
        ax.set_ylabel(ylabel)
        ax.grid(axis="y", alpha=0.3)
    for ax in list(axes.flat)[len(panels):]:
        ax.axis("off")
    fig.suptitle(title)
    fig.tight_layout(rect=[0, 0, 1, 0.95])
    save_all(fig, paths)
    plt.close(fig)
    return True


def plot_document_questionnaire(answers, items, doc_of_user, questions, paths) -> bool:
    """Heat map: mean answer (reversed items already flipped) per item and document."""
    import matplotlib.pyplot as plt
    import numpy as np
    docs = sorted({doc_of_user[user] for user in answers})
    if not items or not docs:
        return False
    grid = np.full((len(items), len(docs)), np.nan)
    for j, doc in enumerate(docs):
        for i, item in enumerate(items):
            vals = [coded(item, a[item]) for user, a in answers.items()
                    if doc_of_user[user] == doc and is_num(a.get(item))]
            if vals:
                grid[i, j] = mean(vals)

    fig, ax = plt.subplots(figsize=(max(7, 0.9 * len(docs) + 6), 0.45 * len(items) + 2))
    image = ax.imshow(np.ma.masked_invalid(grid), cmap="RdYlGn", vmin=1, vmax=LIKERT_POINTS, aspect="auto")
    for i in range(len(items)):
        for j in range(len(docs)):
            if not np.isnan(grid[i, j]):
                ax.text(j, i, f"{grid[i, j]:.1f}", ha="center", va="center", fontsize=8)
    ax.set_xticks(range(len(docs)))
    ax.set_xticklabels(docs, rotation=45, ha="right")
    ax.set_yticks(range(len(items)))
    ax.set_yticklabels([f"{n}. {short_label(item, questions)}" for n, item in enumerate(items, 1)], fontsize=8)
    ax.set_xlabel("document")
    ax.set_title("Mean questionnaire answer per document\n(1–5, reversed items flipped, green = positive)")
    fig.colorbar(image, ax=ax, fraction=0.03)
    fig.tight_layout()
    save_all(fig, paths)
    plt.close(fig)
    return True


# --------------------------------------------------------------------------- #
# Report sections
# --------------------------------------------------------------------------- #
def section_participants(users, task_id, devices, attempts_of) -> str:
    rows = []
    for u in users:
        answers = (get_task(u, task_id).answers if get_task(u, task_id) else {})
        passed = [answers.get(k) == want for k, want in ATTENTION_CHECKS.items() if k in answers]
        rows.append([u.user, len(attempts_of[u.user]), document_of(u, task_id), devices[u.user],
                     "yes" if u.comparisons.get(task_id) and u.comparisons[task_id].data else "no",
                     "–" if not passed else ("passed" if all(passed) else "failed"),
                     utc(u.first_ts), fmt_dur(((u.last_ts or 0) - (u.first_ts or 0)) / 1000)])
    return "## 1. Participants\n\n" + md_table(
        ["User", "Runs", "Document", "Device", "Finished", "Attention check", "Start (UTC)", "Total duration"],
        rows, name="participants", caption="Participants.")


def section_scores(users, task_id, plots) -> str:
    out = ["## 2. Scores: first vs. final\n"]
    rows = []
    for u in users:
        td = get_task(u, task_id)
        if not td or not td.attempts:
            continue
        final = td.final_attempt
        rows.append([u.user, document_of(u, task_id), len(td.attempts), len(td.restores),
                     f"{td.first.summary_length or '–'} → {final.summary_length if final and final.summary_length else '–'}"]
                    + [fmt_change(first_score(td, k), final_score(td, k)) for k, _ in METRICS])
    tasks = [get_task(u, task_id) for u in users if get_task(u, task_id) and u.tasks[task_id].attempts]
    if len(tasks) > 1:
        rows.append(["**mean**", "", "", "", ""] + [
            fmt_change(mean([first_score(t, k) for t in tasks if first_score(t, k) is not None]),
                       mean([final_score(t, k) for t in tasks if final_score(t, k) is not None]))
            for k, _ in METRICS])
    out.append(md_table(["User", "Document", "Generations", "History restores", "Summary length (chars)"]
                        + [m for _, m in METRICS], rows, name="scores",
                        caption="First $\\rightarrow$ final score per participant (difference in parentheses)."))
    if plots.get("scores"):
        out.append(f"![Score development]({plots['scores']})\n")

    rows = [[u.user, document_of(u, task_id)] + [
        f"{improvement(get_task(u, task_id), k):+.3f}" if improvement(get_task(u, task_id), k) is not None else "–"
        for k, _ in METRICS] for u in users if get_task(u, task_id) and u.tasks[task_id].attempts]
    out.append("### Improvement (final − first)\n")
    out.append(md_table(["User", "Document"] + [f"Δ {m}" for _, m in METRICS], rows, name="improvement",
                        caption="Improvement from first to final score (final $-$ first)."))
    if plots.get("improvement"):
        out.append(f"![Improvement]({plots['improvement']})\n")
    return "\n".join(out)


def section_time_and_selection(users, task_id, plots) -> str:
    out = ["## 3. Time and manual selection\n"]
    time_rows, action_rows = [], []
    for u in users:
        td = get_task(u, task_id)
        if not td:
            continue
        work = td.work_seconds
        instructions = (td.start - td.instr_start) / 1000 if td.start and td.instr_start else None
        questionnaire = (td.q_end - td.q_start) / 1000 if td.q_end and td.q_start else None
        cmp = u.comparisons.get(task_id)
        comparison = (cmp.end - cmp.start) / 1000 if cmp and cmp.start and cmp.end else None
        time_rows.append([u.user, document_of(u, task_id), fmt_dur(work), fmt_dur(td.limit_s),
                          f"{100 * work / td.limit_s:.0f}%" if work and td.limit_s else "–",
                          fmt_dur(instructions), fmt_dur(questionnaire), fmt_dur(comparison)])
        action_rows.append([u.user, document_of(u, task_id), td.toggles, td.toggles_on, td.toggles_off,
                            td.clears, td.random_clicks, td.generate_clicks, td.submit_opens])
    out.append(md_table(["User", "Document", "Working time", "Time limit", "% of limit",
                         "Reading instructions", "Questionnaire", "Comparison"], time_rows,
                        name="time", caption="Time spent per participant (working time = timer start until submission).",
                        tex_drop=("% of limit",)))
    out.append(md_table(["User", "Document", "Toggles", "Selected", "Deselected", "'Clear all'",
                         "'Select random'", "Generate clicks", "Submit dialog opened"], action_rows,
                        name="selection", caption="Interaction counts per participant."))
    if plots.get("selection"):
        out.append(f"![Manual selection]({plots['selection']})\n")
    return "\n".join(out)


def section_documents(users, task_id, plots) -> str:
    out = ["## 4. Differences between documents\n"]
    docs = sorted({document_of(u, task_id) for u in users})
    if len(docs) < 2:
        out.append("*Only one document in the data, nothing to compare.*\n")
        return "\n".join(out)

    rows = []
    for doc in docs:
        group = [u for u in users if document_of(u, task_id) == doc]
        tasks = [get_task(u, task_id) for u in group if get_task(u, task_id) and u.tasks[task_id].attempts]
        generated = [u for u in group if u.comparisons.get(task_id) and u.comparisons[task_id].data.get("selected_source") == "generated"]
        compared = [u for u in group if u.comparisons.get(task_id) and u.comparisons[task_id].data]
        rows.append([doc, len(group)]
                    + [fmt_change(mean([first_score(t, k) for t in tasks if first_score(t, k) is not None]),
                                  mean([final_score(t, k) for t in tasks if final_score(t, k) is not None]))
                       for k, _ in METRICS]
                    + [fmt_dur(mean([t.work_seconds for t in tasks if t.work_seconds is not None])),
                       fmt_num(mean([t.toggles for t in tasks]), 1),
                       fmt_num(mean([len(t.attempts) for t in tasks]), 1),
                       pct(len(generated), len(compared))])
    out.append(md_table(["Document", "n"] + [f"{m} (first → final)" for _, m in METRICS]
                        + ["Working time", "Toggles", "Generations", "Chose own summary"], rows,
                        name="documents", caption="Mean results per document."))
    for key, alt in (("doc_scores", "Score development per document"),
                     ("doc_final", "Final scores per document"),
                     ("doc_improvement", "Improvement per document"),
                     ("doc_behavior", "Behaviour per document")):
        if plots.get(key):
            out.append(f"![{alt}]({plots[key]})\n")
    return "\n".join(out)


def section_task_questionnaire(users, task_id, doc_of_user, plots) -> str:
    out = ["## 5. Questionnaire after the task\n",
           f"Items marked **(R)** are worded negatively; their answers are reversed "
           f"(1 ↔ {LIKERT_POINTS}), so a higher number is always more positive. "
           "`Agree (%)` is the share of answers of 4 or 5 after reversing.\n"]
    answers = task_answers(users, task_id)
    if not answers:
        return "\n".join(out + ["*No questionnaire answers found.*\n"])
    items = likert_items(answers, TASK_QUESTIONS)
    out.append(likert_table("questionnaire_task", "Task questionnaire (reversed items marked (R)).",
                            answers, TASK_QUESTIONS, items))
    if len(set(doc_of_user[user] for user in answers)) > 1:
        out.append("Mean per document (item numbers as in the table above):\n")
        out.append(likert_by_document("questionnaire_task_documents",
                                      "Task questionnaire: mean per document.", answers, items, doc_of_user))
        if plots.get("doc_questionnaire"):
            out.append(f"![Questionnaire per document]({plots['doc_questionnaire']})\n")
    out.append(free_text_table("freetext_task", "Task questionnaire: free-text answers.",
                               answers, TASK_QUESTIONS, doc_of_user))
    return "\n".join(out)


def section_comparison(users, task_id, doc_of_user) -> str:
    out = ["## 6. Final comparison (own summary vs. reference summary)\n"]
    answers = comparison_answers(users, task_id)
    if not answers:
        return "\n".join(out + ["*No comparison data found.*\n"])

    chosen = [u.comparisons[task_id].data.get("selected_source") for u in users if u.user in answers]
    rows = [[label, chosen.count(key), pct(chosen.count(key), len(chosen))]
            for key, label in (("generated", "Own (generated) summary"), ("reference", "Reference summary"))]
    out.append(md_table(["Chosen summary", "n", "%"], rows, name="comparison_choice",
                        caption="Which summary was chosen as the better one."))
    out.append("The \"created with AI\" ratings for Summary A/B are mapped to the generated "
               "and the reference summary.\n")
    items = likert_items(answers, COMPARISON_QUESTIONS)
    out.append(likert_table("questionnaire_comparison", "Comparison questionnaire (reversed items marked (R)).",
                            answers, COMPARISON_QUESTIONS, items))
    out.append(free_text_table("freetext_comparison", "Comparison questionnaire: free-text answers.",
                               answers, COMPARISON_QUESTIONS, doc_of_user))
    return "\n".join(out)


def section_devices(users, task_id, devices) -> str:
    rows = []
    for device in sorted(set(devices.values())):
        group = [u for u in users if devices[u.user] == device]
        tasks = [get_task(u, task_id) for u in group if get_task(u, task_id) and u.tasks[task_id].attempts]
        rows.append([device, len(group),
                     fmt_num(mean([final_score(t, "rougeL") for t in tasks if final_score(t, "rougeL") is not None])),
                     fmt_num(mean([improvement(t, "rougeL") for t in tasks if improvement(t, "rougeL") is not None])),
                     fmt_dur(mean([t.work_seconds for t in tasks if t.work_seconds is not None])),
                     fmt_num(mean([t.toggles for t in tasks]), 1),
                     fmt_num(mean([len(t.attempts) for t in tasks]), 1)])
    return "## 7. Mobile vs. desktop\n\n" + md_table(
        ["Device", "n", "Final ROUGE-L", "Δ ROUGE-L", "Working time", "Toggles", "Generations"],
        rows, name="devices", caption="Results by device (mobile layout = screen narrower than 900px).")


def section_retries(users, task_id, attempts_of) -> str:
    """How the final score changes when participants press "Try again"."""
    out = ["## 8. Retries (\"Try again\")\n"]
    retried = [u for u in users if len(attempts_of[u.user]) > 1]
    retries = sum(len(attempts_of[u.user]) - 1 for u in users)
    out.append(f"{len(retried)} of {len(users)} participants retried, {retries} retries in total. "
               "Each retry draws a random document again (it can be the same one) and only repeats the task.\n")
    if not retried:
        return "\n".join(out)

    rows, gains = [], []
    for u in retried:
        tasks = [get_task(a, task_id) for a in attempts_of[u.user]]
        finals = [final_score(t, "rougeL") for t in tasks]
        gain = finals[-1] - finals[0] if finals[0] is not None and finals[-1] is not None else None
        if gain is not None:
            gains.append(gain)
        rows.append([u.user, len(tasks),
                     " → ".join(document_of(a, task_id) for a in attempts_of[u.user]),
                     " → ".join(fmt_num(f) for f in finals),
                     f"{gain:+.3f}" if gain is not None else "–",
                     " → ".join(fmt_dur(t.work_seconds if t else None) for t in tasks)])
    out.append(md_table(["User", "Runs", "Documents", "Final ROUGE-L per run", "Δ last − first", "Working time per run"],
                        rows, name="retries", caption="Final ROUGE-L of every run of participants who retried.",
                        text_col=True))
    if gains:
        out.append(f"Mean change from the first to the last run: {mean(gains):+.3f} ROUGE-L "
                   f"({sum(1 for g in gains if g > 0)} of {len(gains)} improved).\n")
    out.append(retry_learning_table(retried, task_id, attempts_of))
    return "\n".join(out)


def retry_learning_table(retried, task_id, attempts_of) -> str:
    """Change in final ROUGE-L from one run to the next: same document (learning) vs. new document."""
    changes: Dict[str, List[float]] = {"same document": [], "different document": []}
    for u in retried:
        tasks = [get_task(a, task_id) for a in attempts_of[u.user]]
        for before, after in zip(tasks, tasks[1:]):
            old, new = final_score(before, "rougeL"), final_score(after, "rougeL")
            if old is None or new is None:
                continue
            same = document_of_task(before) == document_of_task(after)
            changes["same document" if same else "different document"].append(new - old)
    rows = [[kind, len(values), f"{mean(values):+.3f}" if values else "–"] for kind, values in changes.items()]
    return "Change in final ROUGE-L from one run to the next:\n\n" + md_table(
        ["Next run uses", "Run pairs", "Mean change"], rows, name="retry_learning",
        caption="Change of the final ROUGE-L between consecutive runs, depending on whether the document repeats.")


# --------------------------------------------------------------------------- #
def make_plots(users, task_id, plots_dir, latex_dir, out_path, answers, doc_of_user) -> Dict[str, str]:
    import matplotlib
    matplotlib.use("Agg")
    os.makedirs(plots_dir, exist_ok=True)
    if latex_dir:
        os.makedirs(os.path.join(latex_dir, "figures"), exist_ok=True)
    style = make_colors([u.user for u in users])
    labels = document_labels(users, task_id)
    plots: Dict[str, str] = {}

    def paths(stem):                                   # PNG for Markdown, PDF for LaTeX
        result = [os.path.join(plots_dir, stem + ".png")]
        if latex_dir:
            result.append(os.path.join(latex_dir, "figures", stem + ".pdf"))
        return result

    def add(key, stem, caption, draw):
        ps = paths(stem)
        if draw(ps):
            plots[key] = os.path.relpath(ps[0], os.path.dirname(out_path)).replace(os.sep, "/")
            FIGURES.append((stem, caption))

    final = [(label, f"{label} (final)", values_per_document(users, task_id, lambda t, k=k: final_score(t, k)))
             for k, label in METRICS]
    gain = [(label, f"{label}: final − first", values_per_document(users, task_id, lambda t, k=k: improvement(t, k)))
            for k, label in METRICS]
    behavior = [
        ("Working time", "minutes", values_per_document(users, task_id, lambda t: t.work_seconds / 60 if t and t.work_seconds else None)),
        ("Manual selection", "toggles", values_per_document(users, task_id, lambda t: t.toggles if t else None)),
        ("Generations", "number of summaries", values_per_document(users, task_id, lambda t: len(t.attempts) if t else None)),
    ]
    final_panels = [(f"{label}", "score (0–1)", groups) for _, label, groups in final]
    gain_panels = [(label, "score difference", groups) for _, label, groups in gain]

    # same graphs as in the beta study
    add("scores", f"scores_{task_id}", f"{task_id}: score development per generation "
        "(star = final score, diamond = entry restored via history).",
        lambda ps: plot_scores(task_id, users, style, ps))
    add("improvement", "improvement", "Improvement from first to final score.",
        lambda ps: plot_improvement(users, [task_id], style, ps))
    add("selection", "manual_selection", "Manual sentence toggles per participant.",
        lambda ps: plot_selection(users, [task_id], style, ps))

    # new: documents compared
    add("doc_scores", "documents_score_development", "Score development per document.",
        lambda ps: plot_document_score_development(users, task_id, ps))
    add("doc_final", "documents_final_scores", "Final scores per document.",
        lambda ps: plot_box_panels(final_panels, labels, "Final score per document", ps))
    add("doc_improvement", "documents_improvement", "Improvement (final − first) per document.",
        lambda ps: plot_box_panels(gain_panels, labels, "Improvement per document", ps, zero_line=True))
    add("doc_behavior", "documents_behavior", "Working time, manual selection and generations per document.",
        lambda ps: plot_box_panels(behavior, labels, "Behaviour per document", ps, ncols=3))
    items = likert_items(answers, TASK_QUESTIONS)
    add("doc_questionnaire", "documents_questionnaire", "Mean questionnaire answer per document.",
        lambda ps: plot_document_questionnaire(answers, items, doc_of_user, TASK_QUESTIONS, ps))
    return plots


def main() -> None:
    ap = argparse.ArgumentParser(description="Analyse the general study .jsonl logs (one task).")
    ap.add_argument("directory", help="directory containing the .jsonl log files")
    ap.add_argument("-o", "--output", default="general_study_report.md", help="Markdown file to write")
    ap.add_argument("--task", default="taskA", help="the study task to analyse (default: taskA)")
    ap.add_argument("--complete-only", action="store_true", help="only participants who finished the comparison")
    ap.add_argument("--plots-dir", help="directory for PNG graphs (default: <output>_plots)")
    ap.add_argument("--pattern", default="*.jsonl", help="file glob inside the directory")
    ap.add_argument("--no-plots", action="store_true", help="skip graph generation")
    ap.add_argument("--latex-dir", help="directory for LaTeX tables/figures (default: <output>_latex)")
    ap.add_argument("--no-latex", action="store_true", help="do not write LaTeX files")
    args = ap.parse_args()
    task_id = args.task

    raw = load_events(args.directory, args.pattern)
    devices = {name: device_of(events) for name, (events, _) in raw.items()}
    # every "Try again" is a new run; logs from before the retry feature count as run 0
    attempts_of: Dict[str, list] = {}
    for name, (events, files) in sorted(raw.items()):
        run_numbers = sorted({ev.get("run", 0) for ev in events})
        attempts_of[name] = [
            analyze_user(name, [ev for ev in events if ev.get("run", 0) == run], files)
            for run in run_numbers
        ]
    # sections 1-7 use the first attempt only
    users = [attempts[0] for attempts in attempts_of.values() if task_id in attempts[0].tasks]
    if args.complete_only:
        users = [u for u in users if u.comparisons.get(task_id) and u.comparisons[task_id].data]
    if not users:
        sys.exit(f"No participants with data for task {task_id!r}")
    doc_of_user = {u.user: document_of(u, task_id) for u in users}

    out_path = os.path.abspath(args.output)
    base = os.path.splitext(out_path)[0]
    plots_dir = os.path.abspath(args.plots_dir or base + "_plots")
    latex_dir = None if args.no_latex else os.path.abspath(args.latex_dir or base + "_latex")

    plots: Dict[str, str] = {}
    if not args.no_plots:
        try:
            plots = make_plots(users, task_id, plots_dir, latex_dir, out_path,
                               task_answers(users, task_id), doc_of_user)
        except ImportError:
            print("warning: matplotlib not installed - report written without graphs", file=sys.stderr)

    report = [
        "# General study report\n",
        f"*Generated {datetime.now():%Y-%m-%d %H:%M} from `{args.directory}` — {len(users)} participant(s), "
        f"task `{task_id}`, {len({d for d in doc_of_user.values()})} document(s).*\n",
        "Scores are the raw 0–1 values (the score shown in the app is ROUGE-L × 100). "
        "**First score** = automatic summary when the task opens, **final score** = the summary that was submitted. "
        "Sections 1–7 use each participant's first attempt only; retries are in section 8.\n",
        section_participants(users, task_id, devices, attempts_of),
        section_scores(users, task_id, plots),
        section_time_and_selection(users, task_id, plots),
        section_documents(users, task_id, plots),
        section_task_questionnaire(users, task_id, doc_of_user, plots),
        section_comparison(users, task_id, doc_of_user),
        section_devices(users, task_id, devices),
        section_retries(users, task_id, attempts_of),
    ]
    with open(out_path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(report) + "\n")
    if latex_dir:
        write_latex(latex_dir)
    print(f"Wrote {out_path} ({len(TABLES)} tables, {len(FIGURES)} figures)")


if __name__ == "__main__":
    main()
