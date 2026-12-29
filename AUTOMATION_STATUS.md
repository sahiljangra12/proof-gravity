# Automation

The schedule in the brief is combined into two jobs, to save resources. All times UTC.

| When | What | File |
| --- | --- | --- |
| Every push | Types, references, unit tests, browser tests in Chromium, Firefox and WebKit, then deploy | `deploy.yml` |
| Daily 09:37 | Checks that every live page answers. Refreshes notices on cited works, and releases only if they changed and all tests pass | `maintenance.yml` |
| Sunday 10:23 | Recomputes the references, runs all tests, tests the live site, checks dependencies, saves a reading list | `maintenance.yml` |
| Monthly | Dependabot proposes updates | `dependabot.yml` |

A failure opens one issue labelled `maintenance`. Set the repository variable `AUTOMATION_PAUSED` to `true` to stop both jobs.

**Not automated on purpose:** research studies, reviews of papers, benchmark runs and quarterly recovery tests. They need a person.
