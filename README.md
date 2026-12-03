# HITLAIS

Web app for a user study on human-in-the-loop summarization. Participants read a document, select sentences, generate summaries, see how they score, and answer questionnaires. Everything they do is logged.

Live at: https://hitlais.snf.dodis.ai/study

Built with Next.js, React and MUI. Summaries and scores come from an external summary API. The UI is in English and works on desktop and on phones (screens under 900px wide).

## Run locally

```bash
npm install
npm run dev
```

The app is then available at http://localhost:3000.

## Environment variables

Set these in `.env` (or in the server setup).

| Variable | What it does |
| --- | --- |
| `API_URL` | Base URL of the summary API (required to generate summaries) |
| `NEXT_PUBLIC_DATASET` | Document set to use: `dodis` (default) or `gov_report` |
| `NEXT_PUBLIC_ADMIN_PASSWORD` | Admin panel password (build time, for testing only) |
| `LOG_EXPORT_TOKEN_SHA256` | SHA-256 hash of the token that protects the log export |

`NEXT_PUBLIC_` variables are set at build time. Restart or rebuild after changing them.

## Configure the study

All settings are in `src/config/`.

| File | What it controls |
| --- | --- |
| `studyFlow.ts` | Order of tasks, their questionnaires and the final comparison steps (`STUDY_BLOCKS`, `COMPARISONS`) |
| `studyTasks.ts` | Task instructions and time limits |
| `questionnaires.ts` | Questionnaire questions and the rating scale labels |
| `documents.ts` | Datasets, the document ids a participant can be assigned, and fixed documents per task |
| `sentenceSelection.ts` | Token limit for the selection |
| `auth.ts` | Manual user id entry, admin panel on/off and password |
| `app.ts` | App name |

**Documents:** each document is a JSON file in `data/<folder>/<id>.json`, created by `preprocess/prepare-documents.mjs`.

**Instruction images:** write `{{image:name.png}}` in an instruction text and put the file in `public/instructions/`.

## Admin panel

For testing only. Click the user ID in the app bar, enter the password, then jump between study steps. Use **Lock** in the same dialog to turn it off again.

To remove the panel completely for the real study, set `ENABLE_ADMIN = false` in `src/config/auth.ts`.

## Logs

Events are written to `logs/<date>_<userId>.jsonl` in the app's working directory. In production this folder is mounted as a volume by the compose setup. Each generated summary is logged with its scores and the model that produced it (`model_used`).

Every entry has a `run` number: `0` is the first attempt and it counts up each time the participant presses **Try again** on the finish page. A retry uses the same user id (so the same log file, appended) and the document is drawn at random again (it can be the same one). It only repeats the task, without instructions, questionnaire or comparison.

Export with the log token (the token whose SHA-256 is set in `LOG_EXPORT_TOKEN_SHA256`):

```bash
curl -H "Authorization: Bearer $TOKEN" https://hitlais.snf.dodis.ai/api/logs                  # list files
curl -H "Authorization: Bearer $TOKEN" "https://hitlais.snf.dodis.ai/api/logs?file=<name>"    # download one
```

Analyze the downloaded files:

```bash
python analyze_study_logs.py LOG_DIR
```

For the general study (one task, retries, documents compared) use `python analyze_general_study_logs.py LOG_DIR` instead. It needs `analyze_study_logs.py` in the same folder.

## Deploy

Every push builds the Docker image in GitHub Actions and publishes it to `ghcr.io/afriendlyraptor/hitlais-server:latest`.

The server runs it from a separate Docker setup (`compose.yaml`) outside this repo. To update, run in that folder:

```bash
docker compose pull
docker compose up -d
docker image prune -f
```
